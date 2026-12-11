-- CreateTable
CREATE TABLE "turno_de_reserva" (
    "id" SERIAL NOT NULL,
    "reserva_id" INTEGER NOT NULL,
    "inicio" TIMESTAMPTZ(3) NOT NULL,
    "fin" TIMESTAMPTZ(3) NOT NULL,
    "precio" DECIMAL(10,2) NOT NULL,
    "adelanto" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "turno_de_reserva_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "turno_de_reserva_reserva_id_inicio_key" ON "turno_de_reserva"("reserva_id", "inicio");

-- AddForeignKey
ALTER TABLE "turno_de_reserva" ADD CONSTRAINT "turno_de_reserva_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "reserva"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Un turno termina después de empezar; vale más que cero y su parte del adelanto no pasa su precio.
ALTER TABLE "turno_de_reserva" ADD CONSTRAINT "turno_de_reserva_rango_check" CHECK ("fin" > "inicio");
ALTER TABLE "turno_de_reserva" ADD CONSTRAINT "turno_de_reserva_montos_check"
  CHECK ("precio" > 0 AND "adelanto" >= 0 AND "adelanto" <= "precio");

-- Los turnos de una misma reserva no se pisan.
ALTER TABLE "turno_de_reserva" ADD CONSTRAINT "turno_de_reserva_sin_cruces_excl"
  EXCLUDE USING gist ("reserva_id" WITH =, tstzrange("inicio", "fin") WITH &&);

-- Cada reserva que ya existía tenía un solo turno: su rango, su precio y su adelanto.
INSERT INTO "turno_de_reserva" ("reserva_id", "inicio", "fin", "precio", "adelanto")
SELECT "id", "inicio", "fin", "precio", "adelanto" FROM "reserva";

-- Al cerrar la transacción, los turnos de una reserva nueva la cubren entera y sin huecos (sin
-- cruces, desde su inicio hasta su fin y con la misma duración) y suman su precio y su adelanto.
CREATE FUNCTION exigir_turnos_que_cuadran() RETURNS trigger AS $$
DECLARE
  id_de_la_reserva INTEGER;
  la_reserva RECORD;
  turnos RECORD;
BEGIN
  IF TG_TABLE_NAME = 'reserva' THEN
    id_de_la_reserva := NEW."id";
  ELSIF TG_OP = 'DELETE' THEN
    id_de_la_reserva := OLD."reserva_id";
  ELSE
    id_de_la_reserva := NEW."reserva_id";
  END IF;
  SELECT "inicio", "fin", "precio", "adelanto" INTO la_reserva FROM "reserva" WHERE "id" = id_de_la_reserva;
  -- La reserva se borró (solo en las pruebas): sus turnos se van con ella.
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT count(*) AS cantidad, min("inicio") AS desde, max("fin") AS hasta,
         sum(EXTRACT(EPOCH FROM "fin" - "inicio")) AS segundos,
         sum("precio") AS precio, sum("adelanto") AS adelanto
    INTO turnos FROM "turno_de_reserva" WHERE "reserva_id" = id_de_la_reserva;
  IF turnos.cantidad = 0
     OR turnos.desde <> la_reserva."inicio" OR turnos.hasta <> la_reserva."fin"
     OR turnos.segundos <> EXTRACT(EPOCH FROM la_reserva."fin" - la_reserva."inicio")
     OR turnos.precio <> la_reserva."precio" OR turnos.adelanto <> la_reserva."adelanto" THEN
    RAISE EXCEPTION 'Los turnos de la reserva % no cuadran con su horario o sus montos.', id_de_la_reserva;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER reserva_con_turnos_que_cuadran
  AFTER INSERT ON "reserva"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION exigir_turnos_que_cuadran();

CREATE CONSTRAINT TRIGGER turnos_que_cuadran_con_su_reserva
  AFTER INSERT OR UPDATE OR DELETE ON "turno_de_reserva"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION exigir_turnos_que_cuadran();
