-- AlterTable
ALTER TABLE "intento_de_pago" ADD COLUMN     "codigo_de_orden" TEXT,
ADD COLUMN     "qr" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "intento_de_pago_codigo_de_orden_key" ON "intento_de_pago"("codigo_de_orden");

-- Un cobro en línea es con tarjeta, Yape o QR (billetera).
ALTER TABLE "intento_de_pago" DROP CONSTRAINT "intento_de_pago_medio_check";
ALTER TABLE "intento_de_pago" ADD CONSTRAINT "intento_de_pago_medio_check"
  CHECK ("medio" IN ('tarjeta', 'yape', 'billetera'));

-- Un cargo aprobado con tarjeta o Yape tiene su código; con QR no hay cargo sino una orden, que
-- aprobado tiene siempre. La orden y su imagen son solo del QR, y la imagen va con su orden.
ALTER TABLE "intento_de_pago" DROP CONSTRAINT "intento_de_pago_codigo_de_cargo_check";
ALTER TABLE "intento_de_pago"
  ADD CONSTRAINT "intento_de_pago_codigo_de_cargo_check" CHECK (
    ("medio" = 'billetera' AND "codigo_de_cargo" IS NULL)
    OR ("medio" <> 'billetera' AND ("estado" = 'aprobado') = ("codigo_de_cargo" IS NOT NULL))
  ),
  ADD CONSTRAINT "intento_de_pago_orden_con_qr_check" CHECK (
    ("medio" = 'billetera' OR ("codigo_de_orden" IS NULL AND "qr" IS NULL))
    AND ("medio" <> 'billetera' OR "estado" <> 'aprobado' OR "codigo_de_orden" IS NOT NULL)
    AND ("qr" IS NULL OR "codigo_de_orden" IS NOT NULL)
  );

-- Un pago en línea viene de su intento con tarjeta, Yape o QR, sin número de operación.
ALTER TABLE "pago" DROP CONSTRAINT "pago_operacion_segun_metodo";
ALTER TABLE "pago" ADD CONSTRAINT "pago_operacion_segun_metodo" CHECK (
  ("intento_de_pago_id" IS NULL AND (
    ("metodo" = 'efectivo' AND "numero_operacion" IS NULL)
    OR ("metodo" IN ('yape', 'plin') AND "numero_operacion" IS NOT NULL
      AND length("numero_operacion") > 0)
    OR ("metodo" = 'credito' AND "numero_operacion" IS NULL)
  ))
  OR ("intento_de_pago_id" IS NOT NULL AND "metodo" IN ('tarjeta', 'yape', 'billetera')
    AND "numero_operacion" IS NULL)
);

-- La pasarela solo devuelve un cargo aprobado, nunca más de lo cobrado, y nunca un pago con QR:
-- una orden no tiene cargo que devolver.
CREATE OR REPLACE FUNCTION exigir_devolucion_de_un_cobro_aprobado() RETURNS trigger AS $$
DECLARE
  cobrado DECIMAL(14, 2);
BEGIN
  SELECT monto INTO cobrado FROM "intento_de_pago"
    WHERE id = NEW."intento_de_pago_id" AND estado = 'aprobado' AND medio <> 'billetera';
  IF cobrado IS NULL OR NEW."monto" + COALESCE((
    SELECT SUM(monto) FROM "devolucion_en_linea"
    WHERE "intento_de_pago_id" = NEW."intento_de_pago_id" AND estado <> 'fallida'
  ), 0) > cobrado THEN
    RAISE EXCEPTION 'La devolución pasa de lo cobrado.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
