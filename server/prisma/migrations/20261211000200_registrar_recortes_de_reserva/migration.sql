-- Registra cada recorte de últimos turnos en recepción, sus devoluciones, su crédito y su historial.

-- AlterEnum
ALTER TYPE "motivo_de_devolucion_en_linea" ADD VALUE 'recorte';

-- DropIndex
DROP INDEX "devolucion_en_linea_intento_de_pago_id_motivo_key";

-- AlterTable
ALTER TABLE "devolucion_en_linea" ADD COLUMN "recorte_id" INTEGER;

-- CreateTable
CREATE TABLE "recorte_de_reserva" (
    "id" SERIAL NOT NULL,
    "reserva_id" INTEGER NOT NULL,
    "recortada_por_id" INTEGER NOT NULL,
    "recortada_en" TIMESTAMPTZ(3) NOT NULL,
    "fin_anterior" TIMESTAMPTZ(3) NOT NULL,
    "fin_nuevo" TIMESTAMPTZ(3) NOT NULL,
    "precio_anterior" DECIMAL(10,2) NOT NULL,
    "precio_nuevo" DECIMAL(10,2) NOT NULL,
    "adelanto_anterior" DECIMAL(10,2) NOT NULL,
    "adelanto_nuevo" DECIMAL(10,2) NOT NULL,
    "pagado_antes" DECIMAL(14,2) NOT NULL,
    "retenido" DECIMAL(14,2) NOT NULL,
    "devolucion_en_dinero" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "devolucion_en_credito" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "devolucion_por_la_pasarela" DECIMAL(14,2) NOT NULL DEFAULT 0,

    CONSTRAINT "recorte_de_reserva_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "turno_recortado" (
    "id" SERIAL NOT NULL,
    "recorte_id" INTEGER NOT NULL,
    "inicio" TIMESTAMPTZ(3) NOT NULL,
    "fin" TIMESTAMPTZ(3) NOT NULL,
    "precio" DECIMAL(10,2) NOT NULL,
    "adelanto" DECIMAL(10,2) NOT NULL,
    "minutos_de_anticipacion" INTEGER NOT NULL,
    "desde_horas" SMALLINT NOT NULL,
    "porcentaje" SMALLINT NOT NULL,
    "anticipo" DECIMAL(14,2) NOT NULL,
    "devuelto" DECIMAL(14,2) NOT NULL,
    "retenido" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "turno_recortado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "devolucion_de_recorte" (
    "id" SERIAL NOT NULL,
    "recorte_id" INTEGER NOT NULL,
    "monto" DECIMAL(14,2) NOT NULL,
    "redondeo" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "metodo" "metodo_de_pago" NOT NULL,
    "numero_operacion" TEXT,
    "entregada_por_id" INTEGER NOT NULL,
    "entregada_en" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "devolucion_de_recorte_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "devolucion_de_recorte_en_cierre_de_caja" (
    "devolucion_id" INTEGER NOT NULL,
    "cierre_id" INTEGER NOT NULL,

    CONSTRAINT "devolucion_de_recorte_en_cierre_de_caja_pkey" PRIMARY KEY ("devolucion_id")
);

-- CreateTable
CREATE TABLE "credito_de_recorte" (
    "recorte_id" INTEGER NOT NULL,
    "titular_id" INTEGER NOT NULL,
    "monto" DECIMAL(14,2) NOT NULL,
    "habilitado_por_id" INTEGER NOT NULL,
    "habilitado_en" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "credito_de_recorte_pkey" PRIMARY KEY ("recorte_id")
);

-- CreateIndex
CREATE INDEX "recorte_de_reserva_reserva_id_recortada_en_idx" ON "recorte_de_reserva"("reserva_id", "recortada_en");

-- CreateIndex
CREATE UNIQUE INDEX "turno_recortado_recorte_id_inicio_key" ON "turno_recortado"("recorte_id", "inicio");

-- CreateIndex
CREATE UNIQUE INDEX "devolucion_de_recorte_numero_operacion_key" ON "devolucion_de_recorte"("numero_operacion");

-- CreateIndex
CREATE INDEX "devolucion_de_recorte_recorte_id_idx" ON "devolucion_de_recorte"("recorte_id");

-- CreateIndex
CREATE INDEX "devolucion_de_recorte_entregada_por_id_entregada_en_idx" ON "devolucion_de_recorte"("entregada_por_id", "entregada_en");

-- CreateIndex
CREATE INDEX "devolucion_de_recorte_en_cierre_de_caja_cierre_id_idx" ON "devolucion_de_recorte_en_cierre_de_caja"("cierre_id");

-- CreateIndex
CREATE INDEX "credito_de_recorte_titular_id_idx" ON "credito_de_recorte"("titular_id");

-- CreateIndex
CREATE INDEX "devolucion_en_linea_recorte_id_idx" ON "devolucion_en_linea"("recorte_id");

-- CreateIndex
CREATE UNIQUE INDEX "devolucion_en_linea_intento_de_pago_id_motivo_recorte_id_key" ON "devolucion_en_linea"("intento_de_pago_id", "motivo", "recorte_id");

-- Para vencimiento y cancelación sigue habiendo a lo sumo una devolución por intento y motivo.
CREATE UNIQUE INDEX "devolucion_en_linea_sin_recorte_unico_idx"
  ON "devolucion_en_linea"("intento_de_pago_id", "motivo")
  WHERE "recorte_id" IS NULL;

-- AddForeignKey
ALTER TABLE "devolucion_en_linea" ADD CONSTRAINT "devolucion_en_linea_recorte_id_fkey" FOREIGN KEY ("recorte_id") REFERENCES "recorte_de_reserva"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recorte_de_reserva" ADD CONSTRAINT "recorte_de_reserva_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "reserva"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recorte_de_reserva" ADD CONSTRAINT "recorte_de_reserva_recortada_por_id_fkey" FOREIGN KEY ("recortada_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "turno_recortado" ADD CONSTRAINT "turno_recortado_recorte_id_fkey" FOREIGN KEY ("recorte_id") REFERENCES "recorte_de_reserva"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "devolucion_de_recorte" ADD CONSTRAINT "devolucion_de_recorte_recorte_id_fkey" FOREIGN KEY ("recorte_id") REFERENCES "recorte_de_reserva"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "devolucion_de_recorte" ADD CONSTRAINT "devolucion_de_recorte_entregada_por_id_fkey" FOREIGN KEY ("entregada_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "devolucion_de_recorte_en_cierre_de_caja" ADD CONSTRAINT "devolucion_de_recorte_en_cierre_de_caja_devolucion_id_fkey" FOREIGN KEY ("devolucion_id") REFERENCES "devolucion_de_recorte"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "devolucion_de_recorte_en_cierre_de_caja" ADD CONSTRAINT "devolucion_de_recorte_en_cierre_de_caja_cierre_id_fkey" FOREIGN KEY ("cierre_id") REFERENCES "cierre_de_caja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credito_de_recorte" ADD CONSTRAINT "credito_de_recorte_recorte_id_fkey" FOREIGN KEY ("recorte_id") REFERENCES "recorte_de_reserva"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credito_de_recorte" ADD CONSTRAINT "credito_de_recorte_titular_id_fkey" FOREIGN KEY ("titular_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credito_de_recorte" ADD CONSTRAINT "credito_de_recorte_habilitado_por_id_fkey" FOREIGN KEY ("habilitado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Restricciones de negocio en la base.
ALTER TABLE "devolucion_en_linea" ADD CONSTRAINT "devolucion_en_linea_recorte_motivo_check"
  CHECK (
    ("motivo"::text = 'recorte' AND "recorte_id" IS NOT NULL)
    OR ("motivo"::text <> 'recorte' AND "recorte_id" IS NULL)
  );

ALTER TABLE "recorte_de_reserva" ADD CONSTRAINT "recorte_de_reserva_valores_check"
  CHECK (
    "fin_nuevo" < "fin_anterior"
    AND "precio_nuevo" > 0 AND "precio_nuevo" < "precio_anterior"
    AND "adelanto_nuevo" >= 0 AND "adelanto_nuevo" <= "adelanto_anterior"
    AND "pagado_antes" >= 0
    AND "retenido" >= 0
    AND "devolucion_en_dinero" >= 0
    AND "devolucion_en_credito" >= 0
    AND "devolucion_por_la_pasarela" >= 0
    AND NOT ("devolucion_en_dinero" > 0 AND "devolucion_en_credito" > 0)
  );

ALTER TABLE "turno_recortado" ADD CONSTRAINT "turno_recortado_valores_check"
  CHECK (
    "fin" > "inicio"
    AND "precio" > 0 AND "adelanto" >= 0 AND "adelanto" <= "precio"
    AND "minutos_de_anticipacion" >= 0
    AND "desde_horas" >= 0 AND "porcentaje" BETWEEN 0 AND 100
    AND "anticipo" >= 0 AND "devuelto" >= 0 AND "retenido" >= 0
    AND "devuelto" + "retenido" = "anticipo"
  );

ALTER TABLE "devolucion_de_recorte" ADD CONSTRAINT "devolucion_de_recorte_montos_check"
  CHECK (
    "monto" > 0
    AND "redondeo" >= 0 AND "redondeo" < 0.10
    AND ("redondeo" = 0 OR ("metodo" = 'efectivo' AND MOD(ROUND(("monto" + "redondeo") * 100), 10) = 0))
    AND ("metodo" IN ('efectivo', 'yape', 'plin'))
    AND ("metodo" = 'efectivo' OR ("numero_operacion" IS NOT NULL AND length(btrim("numero_operacion")) > 0))
  );

ALTER TABLE "credito_de_recorte" ADD CONSTRAINT "credito_de_recorte_monto_check"
  CHECK ("monto" > 0);

-- Los recortes, sus turnos, devoluciones y créditos solo se agregan: nunca se editan ni borran.
CREATE FUNCTION impedir_cambio_en_recortes() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Los registros de recortes de reserva no se pueden modificar ni eliminar.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER recorte_de_reserva_solo_se_agrega
  BEFORE UPDATE OR DELETE ON "recorte_de_reserva"
  FOR EACH ROW EXECUTE FUNCTION impedir_cambio_en_recortes();

CREATE TRIGGER turno_recortado_solo_se_agrega
  BEFORE UPDATE OR DELETE ON "turno_recortado"
  FOR EACH ROW EXECUTE FUNCTION impedir_cambio_en_recortes();

CREATE TRIGGER devolucion_de_recorte_solo_se_agrega
  BEFORE UPDATE OR DELETE ON "devolucion_de_recorte"
  FOR EACH ROW EXECUTE FUNCTION impedir_cambio_en_recortes();

CREATE TRIGGER credito_de_recorte_solo_se_agrega
  BEFORE UPDATE OR DELETE ON "credito_de_recorte"
  FOR EACH ROW EXECUTE FUNCTION impedir_cambio_en_recortes();

-- Las devoluciones entregadas por un recorte nunca superan lo previsto en dinero.
CREATE FUNCTION exigir_tope_de_devolucion_de_recorte() RETURNS trigger AS $$
DECLARE
  permitido DECIMAL(14,2);
  entregado DECIMAL(14,2);
BEGIN
  SELECT "devolucion_en_dinero" INTO permitido FROM "recorte_de_reserva" WHERE "id" = NEW."recorte_id";
  SELECT COALESCE(SUM("monto"), 0) INTO entregado FROM "devolucion_de_recorte" WHERE "recorte_id" = NEW."recorte_id";
  IF entregado + NEW."monto" > permitido THEN
    RAISE EXCEPTION 'Las devoluciones del recorte % superan lo pendiente en dinero.', NEW."recorte_id";
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER devolucion_de_recorte_no_pasa_pendiente
  BEFORE INSERT ON "devolucion_de_recorte"
  FOR EACH ROW EXECUTE FUNCTION exigir_tope_de_devolucion_de_recorte();

-- El crédito de un recorte coincide exactamente con lo acordado en crédito y pertenece al titular.
CREATE FUNCTION exigir_credito_de_recorte() RETURNS trigger AS $$
DECLARE
  esperado RECORD;
BEGIN
  SELECT rec."devolucion_en_credito" AS monto, res."titular_id"
    INTO esperado
    FROM "recorte_de_reserva" rec
    JOIN "reserva" res ON res."id" = rec."reserva_id"
    WHERE rec."id" = NEW."recorte_id";
  IF esperado.monto <> NEW."monto" OR esperado."titular_id" <> NEW."titular_id" THEN
    RAISE EXCEPTION 'El crédito del recorte % no coincide con el titular o el importe.', NEW."recorte_id";
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER credito_de_recorte_cuadra
  BEFORE INSERT ON "credito_de_recorte"
  FOR EACH ROW EXECUTE FUNCTION exigir_credito_de_recorte();

-- Suma recortes de turnos, sus devoluciones entregadas y sus créditos al historial de cambios.
-- Parte de la vista de 20261210234901_registrar_turnos_liberados_al_finalizar.
CREATE OR REPLACE VIEW "historial_de_cambios" AS
WITH tarifas AS (
  SELECT t.id, t.guardada_en, t.guardada_por_id, t.tipo_de_cancha,
    jsonb_build_object(
      'precioDia', t.precio_dia::text,
      'precioNoche', t.precio_noche::text,
      'duracion', t.duracion_del_turno_horas,
      'turnoCorto', t.ofrece_turno_corto
    ) AS version
  FROM "tarifa_de_cancha" t
),
horarios AS (
  SELECT h.id, h.guardado_en, h.guardado_por_id, h.reservas_fuera_de_horario AS fuera,
    jsonb_build_object(
      'noche', h.minuto_de_inicio_de_la_noche,
      'dias', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'dia', upper(d.dia::text),
          'apertura', d.minuto_de_apertura,
          'cierre', d.minuto_de_cierre,
          'noche', d.minuto_de_inicio_de_la_noche
        ) ORDER BY d.dia)
        FROM "horario_del_dia" d WHERE d.horario_id = h.id
      ), '[]'::jsonb)
    ) AS version
  FROM "horario_de_atencion" h
),
reglas AS (
  SELECT r.id, r.guardada_en, r.guardada_por_id,
    COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'desdeHoras', x.desde_horas,
        'porcentaje', x.porcentaje,
        'ofreceCredito', x.ofrece_credito
      ) ORDER BY x.desde_horas)
      FROM "rango_de_cancelacion" x WHERE x.regla_id = r.id
    ), '[]'::jsonb) AS version
  FROM "regla_de_cancelacion" r
),
adelantos AS (
  SELECT a.id, a.guardado_en, a.guardado_por_id,
    jsonb_build_object('porcentaje', a.porcentaje) AS version
  FROM "adelanto_minimo" a
),
plazos AS (
  SELECT p.id, p.guardado_en, p.guardado_por_id,
    jsonb_build_object('minutos', p.minutos) AS version
  FROM "plazo_de_pago" p
),
topes AS (
  SELECT t.id, t.guardado_en, t.guardado_por_id,
    jsonb_build_object('turnos', t.turnos) AS version
  FROM "tope_de_turnos" t
)
SELECT 'cuenta-' || ra.id AS id, ra.ocurrido_en, ra.ejecutado_por_id,
  'CUENTAS'::text AS categoria, upper(ra.accion::text) AS accion,
  NULL::text AS sujeto, ra.usuario_afectado_id AS sujeto_usuario_id, NULL::jsonb AS detalle,
  ra.accion IN (
    'desactivacion', 'restablecimiento_de_contrasena',
    'cambio_de_contrasena', 'cambio_de_correo', 'cambio_de_documento'
  ) AS importante
FROM "registro_auditoria" ra
JOIN "usuario" afectado ON afectado.id = ra.usuario_afectado_id
WHERE afectado.rol <> 'jugador'
UNION ALL
SELECT 'tarifa-' || id, guardada_en, guardada_por_id, 'TARIFAS',
  CASE WHEN anterior IS NULL THEN 'ALTA' ELSE 'EDICION' END,
  upper(tipo_de_cancha::text), NULL, jsonb_build_object('antes', anterior, 'despues', version), true
FROM (
  SELECT *, LAG(version) OVER (PARTITION BY tipo_de_cancha ORDER BY id) AS anterior
  FROM tarifas
) t
UNION ALL
SELECT 'horario-' || id, guardado_en, guardado_por_id, 'HORARIO',
  CASE WHEN anterior IS NULL THEN 'ALTA' ELSE 'EDICION' END,
  NULL, NULL,
  jsonb_build_object(
    'antes', anterior,
    'despues', version,
    'reservasFueraDeHorario', to_jsonb(COALESCE(fuera, '{}'))
  ),
  COALESCE(cardinality(fuera), 0) > 0
FROM (SELECT *, LAG(version) OVER (ORDER BY id) AS anterior FROM horarios) h
UNION ALL
SELECT 'regla-' || id, guardada_en, guardada_por_id, 'CANCELACION',
  CASE WHEN anterior IS NULL THEN 'ALTA' ELSE 'EDICION' END,
  NULL, NULL, jsonb_build_object('antes', anterior, 'despues', version), true
FROM (SELECT *, LAG(version) OVER (ORDER BY id) AS anterior FROM reglas) r
UNION ALL
SELECT 'adelanto-' || id, guardado_en, guardado_por_id, 'ADELANTO',
  CASE WHEN anterior IS NULL THEN 'ALTA' ELSE 'EDICION' END,
  NULL, NULL, jsonb_build_object('antes', anterior, 'despues', version), true
FROM (SELECT *, LAG(version) OVER (ORDER BY id) AS anterior FROM adelantos) a
UNION ALL
SELECT 'plazo-' || id, guardado_en, guardado_por_id, 'PLAZO_DE_PAGO',
  CASE WHEN anterior IS NULL THEN 'ALTA' ELSE 'EDICION' END,
  NULL, NULL, jsonb_build_object('antes', anterior, 'despues', version), false
FROM (SELECT *, LAG(version) OVER (ORDER BY id) AS anterior FROM plazos) p
UNION ALL
SELECT 'tope-' || id, guardado_en, guardado_por_id, 'TOPE_DE_TURNOS',
  CASE WHEN anterior IS NULL THEN 'ALTA' ELSE 'EDICION' END,
  NULL, NULL, jsonb_build_object('antes', anterior, 'despues', version), false
FROM (SELECT *, LAG(version) OVER (ORDER BY id) AS anterior FROM topes) t
UNION ALL
SELECT 'cancha-' || c.id, c.ocurrido_en, c.ejecutado_por_id,
  CASE WHEN c.accion IN ('bloqueo', 'liberacion_de_bloqueo', 'retiro_de_bloqueo')
    THEN 'MANTENIMIENTO' ELSE 'CANCHAS' END,
  upper(c.accion::text), c.nombre_de_la_cancha, NULL, c.detalle,
  c.accion IN ('desactivacion', 'eliminacion')
    OR (c.accion = 'bloqueo' AND c.detalle ->> 'tipo' = 'EMERGENCIA')
FROM "cambio_de_cancha" c
UNION ALL
SELECT 'adicional-' || a.id, a.ocurrido_en, a.ejecutado_por_id, 'ADICIONALES',
  upper(a.accion::text), a.nombre_del_adicional, NULL, a.detalle,
  a.accion IN ('desactivacion', 'eliminacion') OR (a.accion = 'edicion' AND a.detalle ? 'precio')
FROM "cambio_de_adicional" a
UNION ALL
SELECT 'acceso-' || ac.id, ac.ocurrido_en, ac.usuario_id, 'ACCESOS',
  'INICIO_DE_SESION', NULL, NULL, NULL, false
FROM "registro_acceso" ac
JOIN "usuario" u ON u.id = ac.usuario_id
WHERE u.rol <> 'jugador'
UNION ALL
SELECT 'hoja-' || ch.id, ch.ocurrido_en, ch.ejecutado_por_id, 'RECLAMOS',
  upper(ch.accion::text),
  'Hoja ' || lpad(h.correlativo::text, 6, '0') || '-' || h.anio, NULL, ch.detalle,
  ch.accion = 'respuesta'
FROM "cambio_de_hoja" ch
JOIN "hoja_de_reclamacion" h ON h.id = ch.hoja_id
UNION ALL
SELECT 'reserva-' || r.id, r.creado_en, r.creada_por_id, 'RESERVAS',
  'SEPARACION', 'Reserva ' || r.codigo, NULL,
  jsonb_build_object(
    'cancha', nombre_de_la_cancha_en(r.id, r.creado_en, c.nombre),
    'inicio', r.inicio,
    'fin', r.fin,
    'precio', r.precio::text,
    'adelanto', CASE WHEN r.canal = 'recepcion' THEN COALESCE((
      SELECT SUM(p.monto)::text FROM pago p WHERE p.reserva_id = r.id AND p.concepto = 'adelanto'
    ), '0.00') ELSE r.adelanto::text END,
    'canal', r.canal::text
  ),
  true
FROM "reserva" r
JOIN "cancha" c ON c.id = r.cancha_id
UNION ALL
SELECT 'vencimiento-' || r.id, r.expirada_en, NULL::int, 'RESERVAS',
  'EXPIRACION', 'Reserva ' || r.codigo, NULL,
  jsonb_build_object(
    'cancha', nombre_de_la_cancha_en(r.id, r.expirada_en, c.nombre),
    'inicio', r.inicio,
    'fin', r.fin
  ),
  false
FROM "reserva" r
JOIN "cancha" c ON c.id = r.cancha_id
WHERE r.expirada_en IS NOT NULL
UNION ALL
SELECT 'ventana-de-llegada-' || id, guardado_en, guardado_por_id, 'VENTANA_DE_LLEGADA',
  CASE WHEN anterior IS NULL THEN 'ALTA' ELSE 'EDICION' END,
  NULL, NULL, jsonb_build_object('antes', anterior, 'despues', version), false
FROM (
  SELECT *, LAG(version) OVER (ORDER BY id) AS anterior
  FROM (
    SELECT v.id, v.guardado_en, v.guardado_por_id,
      jsonb_build_object('minutosAntes', v.minutos_antes, 'minutosDespues', v.minutos_despues) AS version
    FROM "ventana_de_llegada" v
  ) versiones
) v
UNION ALL
SELECT 'check-in-' || r.id, r.check_in_en, r.check_in_por_id, 'RESERVAS',
  'CHECK_IN', 'Reserva ' || r.codigo, NULL,
  jsonb_build_object(
    'cancha', nombre_de_la_cancha_en(r.id, r.check_in_en, c.nombre),
    'monto', p.monto::text,
    'metodo', p.metodo::text
  ), true
FROM "reserva" r
JOIN "cancha" c ON c.id = r.cancha_id
LEFT JOIN "pago" p ON p.reserva_id = r.id AND p.concepto = 'saldo'
  AND p.intento_de_pago_id IS NULL
WHERE r.check_in_en IS NOT NULL
UNION ALL
SELECT 'entrega-material-' || cm.id, cm.ocurrido_en, cm.ejecutado_por_id, 'RESERVAS',
  CASE cm.accion
    WHEN 'alta' THEN 'ENTREGA_DE_MATERIAL'
    WHEN 'edicion' THEN 'CORRECCION_DE_MATERIAL'
    WHEN 'retiro' THEN 'RETIRO_DE_MATERIAL'
  END,
  'Reserva ' || r.codigo, NULL,
  jsonb_build_object(
    'adicional', cm.nombre_del_adicional,
    'cantidadAnterior', cm.cantidad_anterior,
    'cantidadNueva', cm.cantidad_nueva
  ),
  false
FROM "cambio_de_material_entregado" cm
JOIN "reserva" r ON r.id = cm.reserva_id
UNION ALL
SELECT 'devolucion-material-' || dm.reserva_id, dm.registrada_en, dm.registrada_por_id, 'RESERVAS',
  'DEVOLUCION_DE_MATERIAL', 'Reserva ' || r.codigo, NULL,
  jsonb_build_object(
    'total', dm.total::text,
    'estadoDelCargo', CASE WHEN dm.total = 0 THEN 'SIN_CARGO' ELSE 'PENDIENTE' END,
    'decisionDelCargo', upper(dm.decision_del_cargo::text)
  ),
  false
FROM "devolucion_de_material" dm
JOIN "reserva" r ON r.id = dm.reserva_id
UNION ALL
SELECT 'cobro-material-' || p.id, p.registrado_en, p.registrado_por_id, 'RESERVAS',
  'COBRO_DE_MATERIAL', 'Reserva ' || r.codigo, NULL,
  jsonb_build_object('monto', p.monto::text, 'metodo', p.metodo::text), true
FROM "pago" p
JOIN "reserva" r ON r.id = p.reserva_id
WHERE p.concepto = 'material'
UNION ALL
SELECT 'ausencia-' || a.id, a.marcada_en, a.marcada_por_id, 'RESERVAS',
  'AUSENCIA', 'Reserva ' || r.codigo, NULL,
  jsonb_build_object(
    'cancha', nombre_de_la_cancha_en(r.id, a.marcada_en, c.nombre),
    'inicio', r.inicio,
    'fin', r.fin
  ), true
FROM "ausencia_de_reserva" a
JOIN "reserva" r ON r.id = a.reserva_id
JOIN "cancha" c ON c.id = r.cancha_id
UNION ALL
SELECT 'correccion-de-ausencia-' || a.id, a.corregida_en, a.corregida_por_id, 'RESERVAS',
  'CORRECCION_DE_AUSENCIA', 'Reserva ' || r.codigo, NULL,
  jsonb_build_object('motivo', a.motivo_de_correccion), true
FROM "ausencia_de_reserva" a
JOIN "reserva" r ON r.id = a.reserva_id
WHERE a.corregida_en IS NOT NULL
UNION ALL
SELECT 'datos-del-local-' || d.id, d.guardado_en, d.guardado_por_id, 'DATOS_DEL_LOCAL',
  CASE WHEN row_number() OVER (ORDER BY d.id) = 1 THEN 'ALTA' ELSE 'EDICION' END,
  NULL, NULL, jsonb_build_object('campos', to_jsonb(d.campos_cambiados)), true
FROM "datos_del_local" d
UNION ALL
SELECT 'cancelacion-' || x.reserva_id, x.cancelada_en, x.cancelada_por_id, 'RESERVAS',
  'CANCELACION', 'Reserva ' || r.codigo, NULL,
  jsonb_build_object(
    'cancha', nombre_de_la_cancha_en(r.id, x.cancelada_en, c.nombre),
    'inicio', r.inicio,
    'fin', r.fin,
    'regla', r.regla_de_cancelacion_id,
    'desdeHoras', x.desde_horas,
    'porcentaje', x.porcentaje,
    'pagado', x.pagado::text,
    'devueltoEnDinero', x.devolucion_en_dinero::text,
    'acreditado', x.devolucion_en_credito::text,
    'retenido', x.retenido::text,
    'motivo', upper(x.motivo::text),
    'descripcion', x.descripcion,
    'porTurno', (
      SELECT jsonb_agg(
        jsonb_build_object('inicio', t.inicio, 'desdeHoras', ct.desde_horas, 'porcentaje', ct.porcentaje)
        ORDER BY t.inicio
      )
      FROM "cancelacion_de_turno" ct
      JOIN "turno_de_reserva" t ON t.id = ct.turno_de_reserva_id
      WHERE ct.reserva_id = x.reserva_id
    )
  ),
  true
FROM "cancelacion_de_reserva" x
JOIN "reserva" r ON r.id = x.reserva_id
JOIN "cancha" c ON c.id = r.cancha_id
UNION ALL
-- Quitar los últimos turnos mueve horarios y dinero: es importante.
SELECT 'recorte-' || x.id, x.recortada_en, x.recortada_por_id, 'RESERVAS',
  'RECORTE_DE_TURNOS', 'Reserva ' || r.codigo, NULL,
  jsonb_build_object(
    'cancha', nombre_de_la_cancha_en(r.id, x.recortada_en, c.nombre),
    'inicio', r.inicio,
    'finAnterior', x.fin_anterior,
    'finNuevo', x.fin_nuevo,
    'precioAnterior', x.precio_anterior::text,
    'precioNuevo', x.precio_nuevo::text,
    'retenido', x.retenido::text,
    'devueltoEnDinero', x.devolucion_en_dinero::text,
    'acreditado', x.devolucion_en_credito::text,
    'devueltoPorLaPasarela', x.devolucion_por_la_pasarela::text,
    'porTurno', (
      SELECT jsonb_agg(
        jsonb_build_object(
          'inicio', tr.inicio, 'fin', tr.fin,
          'desdeHoras', tr.desde_horas, 'porcentaje', tr.porcentaje,
          'retenido', tr.retenido::text
        )
        ORDER BY tr.inicio
      )
      FROM "turno_recortado" tr
      WHERE tr.recorte_id = x.id
    )
  ),
  true
FROM "recorte_de_reserva" x
JOIN "reserva" r ON r.id = x.reserva_id
JOIN "cancha" c ON c.id = r.cancha_id
UNION ALL
SELECT 'devolucion-entregada-' || d.id, d.entregada_en, d.entregada_por_id, 'RESERVAS',
  'DEVOLUCION_ENTREGADA', 'Reserva ' || r.codigo, NULL,
  jsonb_build_object('monto', d.monto::text, 'metodo', d.metodo::text),
  true
FROM "devolucion_entregada" d
JOIN "reserva" r ON r.id = d.reserva_id
UNION ALL
SELECT 'devolucion-recorte-' || d.id, d.entregada_en, d.entregada_por_id, 'RESERVAS',
  'DEVOLUCION_ENTREGADA', 'Reserva ' || r.codigo, NULL,
  jsonb_build_object('monto', d.monto::text, 'metodo', d.metodo::text),
  true
FROM "devolucion_de_recorte" d
JOIN "recorte_de_reserva" x ON x.id = d.recorte_id
JOIN "reserva" r ON r.id = x.reserva_id
UNION ALL
SELECT 'credito-habilitado-' || h.reserva_id, h.habilitado_en, h.habilitado_por_id, 'RESERVAS',
  'CREDITO_HABILITADO', 'Reserva ' || r.codigo, NULL,
  jsonb_build_object('monto', h.monto::text),
  true
FROM "credito_habilitado" h
JOIN "reserva" r ON r.id = h.reserva_id
UNION ALL
SELECT 'credito-recorte-' || h.recorte_id, h.habilitado_en, h.habilitado_por_id, 'RESERVAS',
  'CREDITO_HABILITADO', 'Reserva ' || r.codigo, NULL,
  jsonb_build_object('monto', h.monto::text),
  true
FROM "credito_de_recorte" h
JOIN "recorte_de_reserva" x ON x.id = h.recorte_id
JOIN "reserva" r ON r.id = x.reserva_id
UNION ALL
SELECT 'finalizacion-' || r.id, r.finalizada_en, r.finalizada_por_id, 'RESERVAS',
  'FINALIZACION', 'Reserva ' || r.codigo, NULL,
  (
    SELECT CASE WHEN count(*) > 0 THEN jsonb_build_object(
      'turnosLiberados', jsonb_agg(
        jsonb_build_object('inicio', t.inicio, 'fin', t.fin) ORDER BY t.inicio
      )
    ) END
    FROM "turno_de_reserva" t
    WHERE t.reserva_id = r.id AND t.liberado_en IS NOT NULL
  ),
  EXISTS (
    SELECT 1 FROM "turno_de_reserva" t
    WHERE t.reserva_id = r.id AND t.liberado_en IS NOT NULL
  )
FROM "reserva" r
WHERE r.finalizada_en IS NOT NULL
UNION ALL
SELECT 'cierre-de-caja-' || c.id, c.cerrado_en, c.titular_id, 'CAJA',
  'CIERRE_DE_CAJA', 'Cierre de caja #' || c.id, NULL,
  jsonb_build_object('efectivoContado', c.efectivo_contado::text,
    'efectivoEsperado', c.efectivo_esperado::text, 'observacion', c.observacion), true
FROM "cierre_de_caja" c
UNION ALL
SELECT 'reapertura-de-caja-' || a.id, a.reabierto_en, a.administrador_id, 'CAJA',
  'REAPERTURA_DE_CAJA', 'Cierre de caja #' || a.cierre_id, NULL,
  jsonb_build_object('motivo', a.motivo), true
FROM "reapertura_de_caja" a
UNION ALL
SELECT 'correccion-de-caja-' || x.reapertura_id, x.corregido_en, c.titular_id, 'CAJA',
  'CORRECCION_DE_CAJA', 'Cierre de caja #' || c.id, NULL,
  jsonb_build_object('efectivoContado', x.efectivo_contado::text,
    'efectivoEsperado', c.efectivo_esperado::text, 'observacion', x.observacion,
    'motivo', a.motivo), true
FROM "correccion_de_caja" x
JOIN "reapertura_de_caja" a ON a.id = x.reapertura_id
JOIN "cierre_de_caja" c ON c.id = a.cierre_id
UNION ALL
SELECT 'reubicacion-' || x.id, x.reubicada_en, x.reubicada_por_id, 'RESERVAS',
  'REUBICACION', 'Reserva ' || r.codigo, NULL,
  jsonb_build_object(
    'canchaAnterior', x.cancha_anterior,
    'canchaNueva', x.cancha_nueva,
    'inicio', r.inicio,
    'fin', r.fin,
    'motivo', x.motivo
  ),
  false
FROM "reubicacion_de_reserva" x
JOIN "reserva" r ON r.id = x.reserva_id
UNION ALL
SELECT 'validacion-de-identidad-' || u.id, u.identidad_validada_en, u.identidad_validada_por_id,
  'CUENTAS', 'VALIDACION_DE_IDENTIDAD', NULL, u.id, NULL::jsonb, false
FROM "usuario" u
WHERE u.identidad_validada_en IS NOT NULL;
