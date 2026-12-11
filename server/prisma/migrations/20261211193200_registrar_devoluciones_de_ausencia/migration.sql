-- AlterEnum
ALTER TYPE "motivo_de_devolucion_en_linea" ADD VALUE 'ausencia';

-- AlterTable
ALTER TABLE "ausencia_de_reserva"
  ADD COLUMN "devolucion_al_credito" DECIMAL(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN "devolucion_en_dinero" DECIMAL(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN "retenido" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "comprobante" ADD COLUMN "devolucion_de_ausencia_id" INTEGER;

-- AlterTable
ALTER TABLE "devolucion_en_linea" ADD COLUMN "ausencia_id" INTEGER;

-- CreateTable
CREATE TABLE "devolucion_de_ausencia" (
    "id" SERIAL NOT NULL,
    "ausencia_id" INTEGER NOT NULL,
    "monto" DECIMAL(14,2) NOT NULL,
    "redondeo" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "metodo" "metodo_de_pago" NOT NULL,
    "numero_operacion" TEXT,
    "entregada_por_id" INTEGER NOT NULL,
    "entregada_en" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "devolucion_de_ausencia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "devolucion_de_ausencia_en_cierre_de_caja" (
    "devolucion_id" INTEGER NOT NULL,
    "cierre_id" INTEGER NOT NULL,

    CONSTRAINT "devolucion_de_ausencia_en_cierre_de_caja_pkey" PRIMARY KEY ("devolucion_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "devolucion_de_ausencia_numero_operacion_key" ON "devolucion_de_ausencia"("numero_operacion");

-- CreateIndex
CREATE INDEX "devolucion_de_ausencia_ausencia_id_idx" ON "devolucion_de_ausencia"("ausencia_id");

-- CreateIndex
CREATE INDEX "devolucion_de_ausencia_entregada_por_id_entregada_en_idx" ON "devolucion_de_ausencia"("entregada_por_id", "entregada_en");

-- CreateIndex
CREATE INDEX "devolucion_de_ausencia_en_cierre_de_caja_cierre_id_idx" ON "devolucion_de_ausencia_en_cierre_de_caja"("cierre_id");

-- CreateIndex
CREATE UNIQUE INDEX "comprobante_ausencia_referencia_key" ON "comprobante"("devolucion_de_ausencia_id", "referencia_id");

-- CreateIndex
CREATE INDEX "devolucion_en_linea_ausencia_id_idx" ON "devolucion_en_linea"("ausencia_id");

-- Para vencimiento y cancelación sigue habiendo a lo sumo una devolución por intento y motivo;
-- para ausencias, una por intento, motivo y ausencia.
DROP INDEX "devolucion_en_linea_sin_recorte_unico_idx";
CREATE UNIQUE INDEX "devolucion_en_linea_sin_recorte_unico_idx"
  ON "devolucion_en_linea"("intento_de_pago_id", "motivo")
  WHERE "recorte_id" IS NULL AND "ausencia_id" IS NULL;

CREATE UNIQUE INDEX "devolucion_en_linea_ausencia_unico_idx"
  ON "devolucion_en_linea"("intento_de_pago_id", "motivo", "ausencia_id")
  WHERE "ausencia_id" IS NOT NULL;

-- AddForeignKey
ALTER TABLE "devolucion_en_linea" ADD CONSTRAINT "devolucion_en_linea_ausencia_id_fkey" FOREIGN KEY ("ausencia_id") REFERENCES "ausencia_de_reserva"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "devolucion_de_ausencia" ADD CONSTRAINT "devolucion_de_ausencia_ausencia_id_fkey" FOREIGN KEY ("ausencia_id") REFERENCES "ausencia_de_reserva"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "devolucion_de_ausencia" ADD CONSTRAINT "devolucion_de_ausencia_entregada_por_id_fkey" FOREIGN KEY ("entregada_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "devolucion_de_ausencia_en_cierre_de_caja" ADD CONSTRAINT "devolucion_de_ausencia_en_cierre_de_caja_devolucion_id_fkey" FOREIGN KEY ("devolucion_id") REFERENCES "devolucion_de_ausencia"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "devolucion_de_ausencia_en_cierre_de_caja" ADD CONSTRAINT "devolucion_de_ausencia_en_cierre_de_caja_cierre_id_fkey" FOREIGN KEY ("cierre_id") REFERENCES "cierre_de_caja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comprobante" ADD CONSTRAINT "comprobante_devolucion_de_ausencia_id_fkey" FOREIGN KEY ("devolucion_de_ausencia_id") REFERENCES "devolucion_de_ausencia"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Restricciones de negocio en la base.
ALTER TABLE "ausencia_de_reserva" ADD CONSTRAINT "ausencia_de_reserva_valores_check"
  CHECK (
    "retenido" >= 0
    AND "devolucion_en_dinero" >= 0
    AND "devolucion_al_credito" >= 0
  );

ALTER TABLE "devolucion_en_linea" ADD CONSTRAINT "devolucion_en_linea_ausencia_motivo_check"
  CHECK (
    ("motivo"::text = 'ausencia' AND "ausencia_id" IS NOT NULL)
    OR ("motivo"::text <> 'ausencia' AND "ausencia_id" IS NULL)
  );

ALTER TABLE "devolucion_de_ausencia" ADD CONSTRAINT "devolucion_de_ausencia_montos_check"
  CHECK (
    "monto" > 0
    AND "redondeo" >= 0 AND "redondeo" < 0.10
    AND ("redondeo" = 0 OR ("metodo" = 'efectivo' AND MOD(ROUND(("monto" + "redondeo") * 100), 10) = 0))
    AND ("metodo" IN ('efectivo', 'yape', 'plin'))
    AND ("metodo" = 'efectivo' OR ("numero_operacion" IS NOT NULL AND length(btrim("numero_operacion")) > 0))
  );

-- Las devoluciones presenciales de ausencia solo se agregan: nunca se editan ni borran.
CREATE FUNCTION impedir_cambio_en_devolucion_de_ausencia() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Las devoluciones de ausencia no se pueden modificar ni eliminar.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER devolucion_de_ausencia_solo_se_agrega
  BEFORE UPDATE OR DELETE ON "devolucion_de_ausencia"
  FOR EACH ROW EXECUTE FUNCTION impedir_cambio_en_devolucion_de_ausencia();

-- Las devoluciones entregadas por una ausencia vigente nunca superan lo previsto en dinero.
CREATE FUNCTION exigir_tope_de_devolucion_de_ausencia() RETURNS trigger AS $$
DECLARE
  permitido DECIMAL(14,2);
  corregida TIMESTAMPTZ(3);
  entregado DECIMAL(14,2);
BEGIN
  SELECT "devolucion_en_dinero", "corregida_en"
    INTO permitido, corregida
    FROM "ausencia_de_reserva"
    WHERE "id" = NEW."ausencia_id";
  IF corregida IS NOT NULL THEN
    RAISE EXCEPTION 'No se puede devolver dinero de una ausencia corregida (%).', NEW."ausencia_id";
  END IF;
  SELECT COALESCE(SUM("monto"), 0)
    INTO entregado
    FROM "devolucion_de_ausencia"
    WHERE "ausencia_id" = NEW."ausencia_id";
  IF entregado + NEW."monto" > permitido THEN
    RAISE EXCEPTION 'Las devoluciones de la ausencia % superan lo pendiente en dinero.', NEW."ausencia_id";
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER devolucion_de_ausencia_no_pasa_pendiente
  BEFORE INSERT ON "devolucion_de_ausencia"
  FOR EACH ROW EXECUTE FUNCTION exigir_tope_de_devolucion_de_ausencia();

-- Comprobante electrónico: acepta notas de crédito de devoluciones presenciales de ausencia.
ALTER TABLE "comprobante" DROP CONSTRAINT "comprobante_origen_check";
ALTER TABLE "comprobante" ADD CONSTRAINT "comprobante_origen_check" CHECK (
  (
    "tipo" <> 'nota_de_credito'
    AND num_nonnulls("intento_de_pago_id", "pago_id") = 1
    AND "devolucion_en_linea_id" IS NULL
    AND "devolucion_entregada_id" IS NULL
    AND "devolucion_de_recorte_id" IS NULL
    AND "devolucion_de_ausencia_id" IS NULL
    AND "referencia_id" IS NULL
    AND "motivo_de_la_nota" IS NULL
  )
  OR (
    "tipo" = 'nota_de_credito'
    AND "intento_de_pago_id" IS NULL
    AND "pago_id" IS NULL
    AND num_nonnulls(
      "devolucion_en_linea_id",
      "devolucion_entregada_id",
      "devolucion_de_recorte_id",
      "devolucion_de_ausencia_id"
    ) = 1
    AND "referencia_id" IS NOT NULL
    AND "motivo_de_la_nota" IN ('01', '09')
  )
);

-- Extiende el historial con las devoluciones presenciales de ausencia sin alterar fuentes previas.
DO $$
DECLARE
  definicion_actual TEXT;
BEGIN
  SELECT pg_get_viewdef('historial_de_cambios'::regclass, false) INTO definicion_actual;
  definicion_actual := rtrim(definicion_actual, E'; \n\t');
  EXECUTE 'CREATE OR REPLACE VIEW historial_de_cambios AS ' || definicion_actual || $sql$
  UNION ALL
  SELECT 'devolucion-ausencia-' || d.id, d.entregada_en, d.entregada_por_id, 'RESERVAS',
    'DEVOLUCION_ENTREGADA', 'Reserva ' || r.codigo, NULL,
    jsonb_build_object('monto', d.monto::text, 'metodo', d.metodo::text),
    true
  FROM "devolucion_de_ausencia" d
  JOIN "ausencia_de_reserva" a ON a.id = d.ausencia_id
  JOIN "reserva" r ON r.id = a.reserva_id
  $sql$;
END $$;
