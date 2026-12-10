-- AlterTable
ALTER TABLE "devolucion_entregada" ADD COLUMN     "redondeo" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "pago" ADD COLUMN     "redondeo" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- El redondeo es solo del efectivo, menor que la moneda más chica (10 céntimos), y deja un
-- monto que se puede recibir con monedas: el cobro baja y la devolución sube.
ALTER TABLE "pago" ADD CONSTRAINT "pago_redondeo_en_efectivo" CHECK (
  "redondeo" = 0
  OR (
    "metodo" = 'efectivo' AND "redondeo" > 0 AND "redondeo" < 0.10
    AND "monto" - "redondeo" > 0 AND mod(("monto" - "redondeo") * 100, 10) = 0
  )
);

ALTER TABLE "devolucion_entregada" ADD CONSTRAINT "devolucion_entregada_redondeo_en_efectivo" CHECK (
  "redondeo" = 0
  OR (
    "metodo" = 'efectivo' AND "redondeo" > 0 AND "redondeo" < 0.10
    AND mod(("monto" + "redondeo") * 100, 10) = 0
  )
);
