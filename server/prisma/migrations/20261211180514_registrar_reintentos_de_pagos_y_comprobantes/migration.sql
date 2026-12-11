-- CreateTable
CREATE TABLE "reintento_de_incidencia" (
    "id" SERIAL NOT NULL,
    "devolucion_en_linea_id" INTEGER,
    "comprobante_id" INTEGER,
    "ejecutado_por_id" INTEGER NOT NULL,
    "ocurrido_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reintento_de_incidencia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "reintento_de_incidencia_devolucion_en_linea_id_idx" ON "reintento_de_incidencia"("devolucion_en_linea_id");

-- CreateIndex
CREATE INDEX "reintento_de_incidencia_comprobante_id_idx" ON "reintento_de_incidencia"("comprobante_id");

-- CreateIndex
CREATE INDEX "reintento_de_incidencia_ocurrido_en_idx" ON "reintento_de_incidencia"("ocurrido_en");

-- AddForeignKey
ALTER TABLE "reintento_de_incidencia" ADD CONSTRAINT "reintento_de_incidencia_devolucion_en_linea_id_fkey" FOREIGN KEY ("devolucion_en_linea_id") REFERENCES "devolucion_en_linea"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reintento_de_incidencia" ADD CONSTRAINT "reintento_de_incidencia_comprobante_id_fkey" FOREIGN KEY ("comprobante_id") REFERENCES "comprobante"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reintento_de_incidencia" ADD CONSTRAINT "reintento_de_incidencia_ejecutado_por_id_fkey" FOREIGN KEY ("ejecutado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Cada reintento corresponde exactamente a una devolución en línea o a un comprobante.
ALTER TABLE "reintento_de_incidencia"
  ADD CONSTRAINT "reintento_de_incidencia_objetivo_check" CHECK (
    ("devolucion_en_linea_id" IS NOT NULL) <> ("comprobante_id" IS NOT NULL)
  );

-- Los reintentos son de solo escritura: nunca se editan ni se borran.
CREATE FUNCTION proteger_reintento_de_incidencia() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Los reintentos de incidencias solo se agregan.';
END;
$$;

CREATE TRIGGER reintento_de_incidencia_solo_se_agrega
  BEFORE UPDATE OR DELETE ON "reintento_de_incidencia"
  FOR EACH ROW EXECUTE FUNCTION proteger_reintento_de_incidencia();

-- Permite reintentar una devolución fallida volviéndola a pendiente; una devuelta nunca cambia ni se borra.
CREATE OR REPLACE FUNCTION impedir_cambiar_devolucion_resuelta() RETURNS trigger AS $$
DECLARE
  cobrado DECIMAL(14, 2);
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Una devolución resuelta no se edita ni se borra.';
  END IF;
  IF (to_jsonb(NEW) - ARRAY['estado', 'intentos', 'ultimo_intento_en', 'mensaje', 'codigo_de_devolucion', 'resuelta_en'])
     IS DISTINCT FROM
     (to_jsonb(OLD) - ARRAY['estado', 'intentos', 'ultimo_intento_en', 'mensaje', 'codigo_de_devolucion', 'resuelta_en']) THEN
    RAISE EXCEPTION 'Una devolución resuelta no se edita ni se borra.';
  END IF;
  IF OLD."estado" = 'devuelta' THEN
    RAISE EXCEPTION 'Una devolución resuelta no se edita ni se borra.';
  END IF;
  IF OLD."estado" = 'fallida' THEN
    IF NEW."estado" <> 'pendiente' OR NEW."resuelta_en" IS NOT NULL OR NEW."codigo_de_devolucion" IS NOT NULL THEN
      RAISE EXCEPTION 'Una devolución resuelta no se edita ni se borra.';
    END IF;
    SELECT monto INTO cobrado FROM "intento_de_pago"
      WHERE id = NEW."intento_de_pago_id" AND estado = 'aprobado';
    IF cobrado IS NULL OR NEW."monto" + COALESCE((
      SELECT SUM(monto) FROM "devolucion_en_linea"
      WHERE "intento_de_pago_id" = NEW."intento_de_pago_id" AND id <> OLD.id AND estado <> 'fallida'
    ), 0) > cobrado THEN
      RAISE EXCEPTION 'La devolución pasa de lo cobrado.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Permite reenviar un comprobante rechazado por SUNAT volviéndolo a por_enviar; lo firmado y lo aceptado nunca cambian.
CREATE OR REPLACE FUNCTION impedir_cambiar_comprobante_firmado() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE'
    OR (to_jsonb(NEW) - ARRAY['estado', 'codigo_de_respuesta', 'mensaje_de_respuesta', 'cdr_cifrado',
      'intentos', 'ultimo_intento_en'])
      IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['estado', 'codigo_de_respuesta', 'mensaje_de_respuesta',
      'cdr_cifrado', 'intentos', 'ultimo_intento_en']) THEN
    RAISE EXCEPTION 'Un comprobante firmado no se edita ni se borra.';
  END IF;
  IF OLD."estado" = 'aceptado' THEN
    RAISE EXCEPTION 'Un comprobante firmado no se edita ni se borra.';
  END IF;
  IF OLD."estado" = 'rechazado' AND (NEW."estado" <> 'por_enviar' OR NEW."codigo_de_respuesta" IS NOT NULL OR NEW."cdr_cifrado" IS NOT NULL) THEN
    RAISE EXCEPTION 'Un comprobante firmado no se edita ni se borra.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Suma al historial las devoluciones en línea resueltas (devueltas o fallidas) y los reintentos manuales.
DO $$
BEGIN
  EXECUTE format($vista$
    CREATE OR REPLACE VIEW historial_de_cambios AS
    SELECT * FROM (%s) historial_anterior
    UNION ALL
    SELECT 'devolucion-en-linea-' || d.id, d.resuelta_en, NULL::int, 'CAJA',
      'DEVOLUCION_EN_LINEA', 'Reserva ' || r.codigo, NULL,
      jsonb_build_object(
        'monto', d.monto::text,
        'motivo', upper(d.motivo::text),
        'estado', upper(d.estado::text),
        'mensaje', d.mensaje
      ),
      true
    FROM "devolucion_en_linea" d
    JOIN "intento_de_pago" i ON i.id = d.intento_de_pago_id
    JOIN "reserva" r ON r.id = i.reserva_id
    WHERE d.resuelta_en IS NOT NULL AND d.estado IN ('devuelta', 'fallida')
    UNION ALL
    SELECT 'reintento-devolucion-' || ri.id, ri.ocurrido_en, ri.ejecutado_por_id, 'CAJA',
      'REINTENTO_DE_DEVOLUCION', 'Reserva ' || r.codigo, NULL,
      jsonb_build_object('monto', d.monto::text, 'motivo', upper(d.motivo::text)),
      true
    FROM "reintento_de_incidencia" ri
    JOIN "devolucion_en_linea" d ON d.id = ri.devolucion_en_linea_id
    JOIN "intento_de_pago" i ON i.id = d.intento_de_pago_id
    JOIN "reserva" r ON r.id = i.reserva_id
    UNION ALL
    SELECT 'reintento-comprobante-' || ri.id, ri.ocurrido_en, ri.ejecutado_por_id, 'CAJA',
      'REINTENTO_DE_COMPROBANTE', c.serie || '-' || lpad(c.numero::text, 8, '0'), NULL,
      jsonb_build_object('tipo', upper(c.tipo::text), 'reserva', r.codigo, 'total', c.total::text),
      true
    FROM "reintento_de_incidencia" ri
    JOIN "comprobante" c ON c.id = ri.comprobante_id
    JOIN "reserva" r ON r.id = c.reserva_id
  $vista$, rtrim(pg_get_viewdef('historial_de_cambios'::regclass), E';\n '));
END;
$$;
