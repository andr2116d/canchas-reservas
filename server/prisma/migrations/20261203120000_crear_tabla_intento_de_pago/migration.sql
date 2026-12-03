-- CreateEnum
CREATE TYPE "objetivo_del_pago" AS ENUM ('adelanto', 'total');

-- CreateEnum
CREATE TYPE "estado_de_intento_de_pago" AS ENUM ('en_curso', 'aprobado', 'rechazado');

-- AlterTable
ALTER TABLE "pago" ADD COLUMN     "intento_de_pago_id" INTEGER;

-- AlterTable
ALTER TABLE "reserva" ADD COLUMN     "condiciones_aceptadas_en" TIMESTAMPTZ(3),
ADD COLUMN     "version_de_condiciones" TEXT;

-- CreateTable
CREATE TABLE "intento_de_pago" (
    "id" SERIAL NOT NULL,
    "reserva_id" INTEGER NOT NULL,
    "objetivo" "objetivo_del_pago" NOT NULL,
    "medio" "metodo_de_pago" NOT NULL,
    "monto" DECIMAL(14,2) NOT NULL,
    "estado" "estado_de_intento_de_pago" NOT NULL,
    "codigo_de_cargo" TEXT,
    "mensaje" TEXT,
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resuelto_en" TIMESTAMPTZ(3),

    CONSTRAINT "intento_de_pago_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "intento_de_pago_codigo_de_cargo_key" ON "intento_de_pago"("codigo_de_cargo");

-- CreateIndex
CREATE INDEX "intento_de_pago_reserva_id_idx" ON "intento_de_pago"("reserva_id");

-- CreateIndex
CREATE INDEX "pago_intento_de_pago_id_idx" ON "pago"("intento_de_pago_id");

-- AddForeignKey
ALTER TABLE "intento_de_pago" ADD CONSTRAINT "intento_de_pago_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "reserva"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pago" ADD CONSTRAINT "pago_intento_de_pago_id_fkey" FOREIGN KEY ("intento_de_pago_id") REFERENCES "intento_de_pago"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Un cobro en línea es con tarjeta o Yape, por un monto mayor que cero.
ALTER TABLE "intento_de_pago" ADD CONSTRAINT "intento_de_pago_medio_check"
  CHECK ("medio" IN ('tarjeta', 'yape')),
  ADD CONSTRAINT "intento_de_pago_monto_check" CHECK ("monto" > 0),
  -- Solo un cobro aprobado tiene código de cargo y solo uno en curso espera respuesta.
  ADD CONSTRAINT "intento_de_pago_codigo_de_cargo_check"
  CHECK (("estado" = 'aprobado') = ("codigo_de_cargo" IS NOT NULL)),
  ADD CONSTRAINT "intento_de_pago_resuelto_en_check"
  CHECK (("estado" = 'en_curso') = ("resuelto_en" IS NULL));

-- Un solo cobro en curso por reserva: un doble clic o dos pestañas no cobran dos veces.
CREATE UNIQUE INDEX "intento_de_pago_reserva_id_en_curso_key" ON "intento_de_pago"("reserva_id")
  WHERE "estado" = 'en_curso';

-- Un intento resuelto es la constancia de lo que respondió la pasarela: no cambia ni se borra.
CREATE FUNCTION impedir_cambiar_intento_de_pago_resuelto() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' OR OLD."estado" <> 'en_curso' THEN
    RAISE EXCEPTION 'Un intento de pago resuelto no se edita ni se borra.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER intento_de_pago_resuelto_no_cambia
  BEFORE UPDATE OR DELETE ON "intento_de_pago"
  FOR EACH ROW EXECUTE FUNCTION impedir_cambiar_intento_de_pago_resuelto();

-- La versión aceptada y su fecha se guardan juntas.
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_condiciones_aceptadas_check"
  CHECK (("version_de_condiciones" IS NULL) = ("condiciones_aceptadas_en" IS NULL));
