-- CreateEnum
CREATE TYPE "motivo_de_devolucion_en_linea" AS ENUM ('vencimiento');

-- CreateEnum
CREATE TYPE "estado_de_devolucion_en_linea" AS ENUM ('pendiente', 'devuelta', 'fallida');

-- CreateTable
CREATE TABLE "devolucion_en_linea" (
    "id" SERIAL NOT NULL,
    "intento_de_pago_id" INTEGER NOT NULL,
    "motivo" "motivo_de_devolucion_en_linea" NOT NULL,
    "monto" DECIMAL(14,2) NOT NULL,
    "estado" "estado_de_devolucion_en_linea" NOT NULL DEFAULT 'pendiente',
    "intentos" INTEGER NOT NULL DEFAULT 0,
    "ultimo_intento_en" TIMESTAMPTZ(3),
    "mensaje" TEXT,
    "codigo_de_devolucion" TEXT,
    "creada_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resuelta_en" TIMESTAMPTZ(3),

    CONSTRAINT "devolucion_en_linea_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "devolucion_en_linea_codigo_de_devolucion_key" ON "devolucion_en_linea"("codigo_de_devolucion");

-- CreateIndex
CREATE INDEX "devolucion_en_linea_estado_idx" ON "devolucion_en_linea"("estado");

-- CreateIndex
CREATE UNIQUE INDEX "devolucion_en_linea_intento_de_pago_id_motivo_key" ON "devolucion_en_linea"("intento_de_pago_id", "motivo");

-- AddForeignKey
ALTER TABLE "devolucion_en_linea" ADD CONSTRAINT "devolucion_en_linea_intento_de_pago_id_fkey" FOREIGN KEY ("intento_de_pago_id") REFERENCES "intento_de_pago"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Se devuelve algo, y la devuelta lleva su código y su fecha; la pendiente, ninguno de los dos.
ALTER TABLE "devolucion_en_linea"
  ADD CONSTRAINT "devolucion_en_linea_monto_check" CHECK ("monto" > 0),
  ADD CONSTRAINT "devolucion_en_linea_intentos_check" CHECK ("intentos" >= 0),
  ADD CONSTRAINT "devolucion_en_linea_resultado_check" CHECK (
    ("estado" = 'devuelta') = ("codigo_de_devolucion" IS NOT NULL)
    AND ("estado" = 'pendiente') = ("resuelta_en" IS NULL)
  );

-- Solo se devuelve un cobro aprobado y nunca más de lo que se cobró.
CREATE FUNCTION exigir_devolucion_de_un_cobro_aprobado() RETURNS trigger AS $$
DECLARE
  cobrado DECIMAL(14, 2);
BEGIN
  SELECT monto INTO cobrado FROM "intento_de_pago"
    WHERE id = NEW."intento_de_pago_id" AND estado = 'aprobado';
  IF cobrado IS NULL OR NEW."monto" + COALESCE((
    SELECT SUM(monto) FROM "devolucion_en_linea"
    WHERE "intento_de_pago_id" = NEW."intento_de_pago_id" AND estado <> 'fallida'
  ), 0) > cobrado THEN
    RAISE EXCEPTION 'La devolución pasa de lo cobrado.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER devolucion_en_linea_de_un_cobro_aprobado
  BEFORE INSERT ON "devolucion_en_linea"
  FOR EACH ROW EXECUTE FUNCTION exigir_devolucion_de_un_cobro_aprobado();

-- Una devolución resuelta no cambia y ninguna se borra.
CREATE FUNCTION impedir_cambiar_devolucion_resuelta() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' OR OLD."estado" <> 'pendiente' THEN
    RAISE EXCEPTION 'Una devolución resuelta no se edita ni se borra.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER devolucion_en_linea_resuelta_no_cambia
  BEFORE UPDATE OR DELETE ON "devolucion_en_linea"
  FOR EACH ROW EXECUTE FUNCTION impedir_cambiar_devolucion_resuelta();
