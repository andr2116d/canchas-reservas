-- CreateTable
CREATE TABLE "cancelacion_de_turno" (
    "turno_de_reserva_id" INTEGER NOT NULL,
    "reserva_id" INTEGER NOT NULL,
    "minutos_de_anticipacion" INTEGER NOT NULL,
    "desde_horas" SMALLINT NOT NULL,
    "porcentaje" SMALLINT NOT NULL,
    "anticipo" DECIMAL(14,2) NOT NULL,
    "devuelto" DECIMAL(14,2) NOT NULL,
    "retenido" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "cancelacion_de_turno_pkey" PRIMARY KEY ("turno_de_reserva_id")
);

-- CreateIndex
CREATE INDEX "cancelacion_de_turno_reserva_id_idx" ON "cancelacion_de_turno"("reserva_id");

-- AddForeignKey
ALTER TABLE "cancelacion_de_turno" ADD CONSTRAINT "cancelacion_de_turno_turno_de_reserva_id_fkey" FOREIGN KEY ("turno_de_reserva_id") REFERENCES "turno_de_reserva"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cancelacion_de_turno" ADD CONSTRAINT "cancelacion_de_turno_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "cancelacion_de_reserva"("reserva_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Rango válido y lo pagado de la parte del turno repartido entero entre lo devuelto y lo retenido.
ALTER TABLE "cancelacion_de_turno" ADD CONSTRAINT "cancelacion_de_turno_montos_check" CHECK (
  "anticipo" >= 0 AND "devuelto" >= 0 AND "retenido" >= 0
  AND "devuelto" + "retenido" = "anticipo"
  AND "porcentaje" BETWEEN 0 AND 100
  AND "desde_horas" BETWEEN 0 AND 720
  AND "minutos_de_anticipacion" >= 0
);

-- Cada cancelación anterior era de un solo turno: su rango, su anticipación y lo que retuvo.
INSERT INTO "cancelacion_de_turno" (
  "turno_de_reserva_id", "reserva_id", "minutos_de_anticipacion", "desde_horas", "porcentaje",
  "anticipo", "devuelto", "retenido"
)
SELECT t."id", c."reserva_id", c."minutos_de_anticipacion", c."desde_horas", c."porcentaje",
       LEAST(r."adelanto", c."pagado"), LEAST(r."adelanto", c."pagado") - c."retenido", c."retenido"
FROM "cancelacion_de_reserva" c
JOIN "reserva" r ON r."id" = c."reserva_id"
JOIN "turno_de_reserva" t ON t."reserva_id" = c."reserva_id";

-- El detalle de una cancelación tampoco se edita ni se borra.
CREATE TRIGGER cancelacion_de_turno_no_cambia
  BEFORE UPDATE OR DELETE ON "cancelacion_de_turno"
  FOR EACH ROW EXECUTE FUNCTION impedir_cambiar_cancelacion_de_reserva();

-- Al cerrar la transacción, una cancelación tiene el detalle de cada turno de su reserva, que
-- suma lo pagado del adelanto y lo retenido de la cancelación.
CREATE FUNCTION exigir_cancelacion_por_turno_que_cuadra() RETURNS trigger AS $$
DECLARE
  la_cancelacion RECORD;
  detalle RECORD;
  turnos_de_la_reserva INTEGER;
BEGIN
  SELECT c."pagado", c."retenido", r."adelanto" INTO la_cancelacion
    FROM "cancelacion_de_reserva" c JOIN "reserva" r ON r."id" = c."reserva_id"
    WHERE c."reserva_id" = NEW."reserva_id";
  SELECT count(*) INTO turnos_de_la_reserva FROM "turno_de_reserva" WHERE "reserva_id" = NEW."reserva_id";
  -- Solo cuentan los turnos de esta misma reserva.
  SELECT count(*) AS cantidad, coalesce(sum(ct."anticipo"), 0) AS anticipo, coalesce(sum(ct."retenido"), 0) AS retenido
    INTO detalle FROM "cancelacion_de_turno" ct
    JOIN "turno_de_reserva" t ON t."id" = ct."turno_de_reserva_id" AND t."reserva_id" = ct."reserva_id"
    WHERE ct."reserva_id" = NEW."reserva_id";
  IF detalle.cantidad <> turnos_de_la_reserva
     OR detalle.cantidad <> (SELECT count(*) FROM "cancelacion_de_turno" WHERE "reserva_id" = NEW."reserva_id")
     OR detalle.anticipo <> LEAST(la_cancelacion."adelanto", la_cancelacion."pagado")
     OR detalle.retenido <> la_cancelacion."retenido" THEN
    RAISE EXCEPTION 'El detalle por turno de la cancelación de la reserva % no cuadra.', NEW."reserva_id";
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER cancelacion_con_detalle_por_turno
  AFTER INSERT ON "cancelacion_de_reserva"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION exigir_cancelacion_por_turno_que_cuadra();

CREATE CONSTRAINT TRIGGER detalle_por_turno_que_cuadra
  AFTER INSERT ON "cancelacion_de_turno"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION exigir_cancelacion_por_turno_que_cuadra();
