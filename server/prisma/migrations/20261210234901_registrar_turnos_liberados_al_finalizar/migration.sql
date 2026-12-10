-- Registra qué turnos sin empezar se liberaron al cerrar antes sin devolución y los suma al historial.
ALTER TABLE "turno_de_reserva" ADD COLUMN "liberado_en" TIMESTAMPTZ(3);

-- Un turno solo se puede liberar antes de que empiece.
ALTER TABLE "turno_de_reserva" ADD CONSTRAINT "turno_de_reserva_liberado_antes_del_inicio_check"
  CHECK ("liberado_en" IS NULL OR "liberado_en" < "inicio");

-- Liberar turnos sin empezar no se deshace: si vuelven, reservan de nuevo.
CREATE FUNCTION impedir_deshacer_liberacion_de_turno() RETURNS trigger AS $$
BEGIN
  IF OLD."liberado_en" IS NOT NULL AND NEW."liberado_en" IS DISTINCT FROM OLD."liberado_en" THEN
    RAISE EXCEPTION 'La liberación de un turno no se puede deshacer.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER turno_de_reserva_liberacion_inmutable
  BEFORE UPDATE ON "turno_de_reserva"
  FOR EACH ROW EXECUTE FUNCTION impedir_deshacer_liberacion_de_turno();

-- Además de cubrir la reserva sin huecos y sumar su precio y adelanto, solo una reserva
-- finalizada puede tener turnos liberados, y siempre son los últimos contiguos.
CREATE OR REPLACE FUNCTION exigir_turnos_que_cuadran() RETURNS trigger AS $$
DECLARE
  id_de_la_reserva INTEGER;
  la_reserva RECORD;
  turnos RECORD;
  hay_hueco_liberado BOOLEAN;
BEGIN
  IF TG_TABLE_NAME = 'reserva' THEN
    id_de_la_reserva := NEW."id";
  ELSIF TG_OP = 'DELETE' THEN
    id_de_la_reserva := OLD."reserva_id";
  ELSE
    id_de_la_reserva := NEW."reserva_id";
  END IF;
  SELECT "inicio", "fin", "precio", "adelanto", "estado"
    INTO la_reserva FROM "reserva" WHERE "id" = id_de_la_reserva;
  -- La reserva se borró (solo en las pruebas): sus turnos se van con ella.
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT count(*) AS cantidad, min("inicio") AS desde, max("fin") AS hasta,
         sum(EXTRACT(EPOCH FROM "fin" - "inicio")) AS segundos,
         sum("precio") AS precio, sum("adelanto") AS adelanto,
         count("liberado_en") AS liberados
    INTO turnos FROM "turno_de_reserva" WHERE "reserva_id" = id_de_la_reserva;
  IF turnos.cantidad = 0
     OR turnos.desde <> la_reserva."inicio" OR turnos.hasta <> la_reserva."fin"
     OR turnos.segundos <> EXTRACT(EPOCH FROM la_reserva."fin" - la_reserva."inicio")
     OR turnos.precio <> la_reserva."precio" OR turnos.adelanto <> la_reserva."adelanto" THEN
    RAISE EXCEPTION 'Los turnos de la reserva % no cuadran con su horario o sus montos.', id_de_la_reserva;
  END IF;
  IF turnos.liberados > 0 THEN
    IF la_reserva."estado" <> 'finalizada' THEN
      RAISE EXCEPTION 'Solo una reserva finalizada puede tener turnos liberados (reserva %).', id_de_la_reserva;
    END IF;
    SELECT EXISTS (
      SELECT 1
      FROM "turno_de_reserva" t1
      JOIN "turno_de_reserva" t2 ON t1."reserva_id" = t2."reserva_id"
      WHERE t1."reserva_id" = id_de_la_reserva
        AND t1."liberado_en" IS NOT NULL
        AND t2."liberado_en" IS NULL
        AND t2."inicio" > t1."inicio"
    ) INTO hay_hueco_liberado;
    IF hay_hueco_liberado THEN
      RAISE EXCEPTION 'Solo se pueden liberar los últimos turnos contiguos de la reserva %.', id_de_la_reserva;
    END IF;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- La finalización con horas liberadas queda marcada como importante con el detalle de cada hora.
-- Parte de la vista de 20261210220000_sumar_cada_hora_cancelada_al_historial.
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
-- Los cambios que un jugador hace en su propia cuenta no son cambios del local.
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
-- El adelanto toca dinero: cada versión es importante. Rige la última agregada, así que la
-- anterior se busca por el orden de guardado (id).
SELECT 'adelanto-' || id, guardado_en, guardado_por_id, 'ADELANTO',
  CASE WHEN anterior IS NULL THEN 'ALTA' ELSE 'EDICION' END,
  NULL, NULL, jsonb_build_object('antes', anterior, 'despues', version), true
FROM (SELECT *, LAG(version) OVER (ORDER BY id) AS anterior FROM adelantos) a
UNION ALL
-- El plazo no mueve dinero: sus versiones no son importantes. Rige la última agregada (id).
SELECT 'plazo-' || id, guardado_en, guardado_por_id, 'PLAZO_DE_PAGO',
  CASE WHEN anterior IS NULL THEN 'ALTA' ELSE 'EDICION' END,
  NULL, NULL, jsonb_build_object('antes', anterior, 'despues', version), false
FROM (SELECT *, LAG(version) OVER (ORDER BY id) AS anterior FROM plazos) p
UNION ALL
-- El tope de turnos no mueve dinero: sus versiones no son importantes. Rige la última
-- agregada, así que la anterior se busca por el orden de guardado (id).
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
-- Solo los inicios de sesión del personal: los de jugadores no son cambios del local.
SELECT 'acceso-' || ac.id, ac.ocurrido_en, ac.usuario_id, 'ACCESOS',
  'INICIO_DE_SESION', NULL, NULL, NULL, false
FROM "registro_acceso" ac
JOIN "usuario" u ON u.id = ac.usuario_id
WHERE u.rol <> 'jugador'
UNION ALL
-- La respuesta a una hoja tiene plazo legal: es importante. El sujeto es su número.
SELECT 'hoja-' || ch.id, ch.ocurrido_en, ch.ejecutado_por_id, 'RECLAMOS',
  upper(ch.accion::text),
  'Hoja ' || lpad(h.correlativo::text, 6, '0') || '-' || h.anio, NULL, ch.detalle,
  ch.accion = 'respuesta'
FROM "cambio_de_hoja" ch
JOIN "hoja_de_reclamacion" h ON h.id = ch.hoja_id
UNION ALL
-- Separar una reserva compromete un turno y un adelanto: es importante. El sujeto es su código.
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
-- Una reserva vence sola, sin que nadie la toque: el autor es el sistema.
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
-- La ventana rige por la última agregada (id), como el plazo y el adelanto.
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
-- Corregir una ausencia vuelve a confirmar la reserva: es importante y guarda el motivo.
SELECT 'correccion-de-ausencia-' || a.id, a.corregida_en, a.corregida_por_id, 'RESERVAS',
  'CORRECCION_DE_AUSENCIA', 'Reserva ' || r.codigo, NULL,
  jsonb_build_object('motivo', a.motivo_de_correccion), true
FROM "ausencia_de_reserva" a
JOIN "reserva" r ON r.id = a.reserva_id
WHERE a.corregida_en IS NOT NULL
UNION ALL
-- Es la identidad legal del local: importante. Sin valores, porque un RUC 10 contiene un DNI.
SELECT 'datos-del-local-' || d.id, d.guardado_en, d.guardado_por_id, 'DATOS_DEL_LOCAL',
  CASE WHEN row_number() OVER (ORDER BY d.id) = 1 THEN 'ALTA' ELSE 'EDICION' END,
  NULL, NULL, jsonb_build_object('campos', to_jsonb(d.campos_cambiados)), true
FROM "datos_del_local" d
UNION ALL
-- Cancelar mueve dinero: es importante. Guarda la regla de la reserva, el rango que siguió cada
-- hora, lo pagado y su reparto.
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
-- Entregar dinero sale de la caja: es importante. Dice cuánto, con qué y quién lo entregó.
SELECT 'devolucion-entregada-' || d.id, d.entregada_en, d.entregada_por_id, 'RESERVAS',
  'DEVOLUCION_ENTREGADA', 'Reserva ' || r.codigo, NULL,
  jsonb_build_object('monto', d.monto::text, 'metodo', d.metodo::text),
  true
FROM "devolucion_entregada" d
JOIN "reserva" r ON r.id = d.reserva_id
UNION ALL
-- Habilitar un crédito deja dinero a favor del cliente: es importante.
SELECT 'credito-habilitado-' || h.reserva_id, h.habilitado_en, h.habilitado_por_id, 'RESERVAS',
  'CREDITO_HABILITADO', 'Reserva ' || r.codigo, NULL,
  jsonb_build_object('monto', h.monto::text),
  true
FROM "credito_habilitado" h
JOIN "reserva" r ON r.id = h.reserva_id
UNION ALL
-- Cerrar el turno queda con quién y cuándo; si libera horas sin empezar, es importante y las lista.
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
-- Pasar una reserva a otra cancha no mueve dinero: no es importante. Dice de cuál a cuál y por qué.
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
-- Recepción comparó los datos de la cuenta con el documento físico: no mueve dinero.
SELECT 'validacion-de-identidad-' || u.id, u.identidad_validada_en, u.identidad_validada_por_id,
  'CUENTAS', 'VALIDACION_DE_IDENTIDAD', NULL, u.id, NULL::jsonb, false
FROM "usuario" u
WHERE u.identidad_validada_en IS NOT NULL;
