-- AlterTable
ALTER TABLE "intento_de_pago" ADD COLUMN     "autenticacion_enviada_en" TIMESTAMPTZ(3),
ADD COLUMN     "autenticacion_pedida_en" TIMESTAMPTZ(3);

-- Solo una tarjeta se verifica con el banco, y el cobro se reenvía solo después de que se pidió.
ALTER TABLE "intento_de_pago"
  ADD CONSTRAINT "intento_de_pago_autenticacion_de_tarjeta_check"
  CHECK ("autenticacion_pedida_en" IS NULL OR "medio" = 'tarjeta'),
  ADD CONSTRAINT "intento_de_pago_autenticacion_enviada_check"
  CHECK ("autenticacion_enviada_en" IS NULL
    OR ("autenticacion_pedida_en" IS NOT NULL
      AND "autenticacion_enviada_en" >= "autenticacion_pedida_en"));
