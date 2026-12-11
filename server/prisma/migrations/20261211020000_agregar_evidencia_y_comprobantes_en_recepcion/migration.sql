-- CreateEnum
CREATE TYPE "estado_de_verificacion_de_pago" AS ENUM ('pendiente', 'verificado', 'observado');

-- AlterTable
ALTER TABLE "comprobante" ADD COLUMN     "devolucion_de_recorte_id" INTEGER,
ADD COLUMN     "devolucion_entregada_id" INTEGER,
ADD COLUMN     "pago_id" INTEGER;

-- AlterTable
ALTER TABLE "pago" ADD COLUMN     "boleta_sin_documento" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "documento_de_boleta_cifrado" TEXT,
ADD COLUMN     "estado_de_verificacion" "estado_de_verificacion_de_pago",
ADD COLUMN     "factura_direccion_cifrada" TEXT,
ADD COLUMN     "factura_razon_social_cifrada" TEXT,
ADD COLUMN     "factura_ruc_cifrado" TEXT,
ADD COLUMN     "observacion_de_verificacion" TEXT,
ADD COLUMN     "verificado_en" TIMESTAMPTZ(3),
ADD COLUMN     "verificado_por_id" INTEGER;

-- CreateTable
CREATE TABLE "evidencia_de_pago" (
    "id" SERIAL NOT NULL,
    "subida_por_id" INTEGER NOT NULL,
    "pago_id" INTEGER,
    "clave_s3" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "tamano_bytes" INTEGER NOT NULL,
    "archivo_sha256" TEXT NOT NULL,
    "creada_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expira_en" TIMESTAMPTZ(3) NOT NULL,
    "asociada_en" TIMESTAMPTZ(3),

    CONSTRAINT "evidencia_de_pago_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "evidencia_de_pago_pago_id_key" ON "evidencia_de_pago"("pago_id");

-- CreateIndex
CREATE UNIQUE INDEX "evidencia_de_pago_clave_s3_key" ON "evidencia_de_pago"("clave_s3");

-- CreateIndex
CREATE INDEX "evidencia_de_pago_archivo_sha256_idx" ON "evidencia_de_pago"("archivo_sha256");

-- CreateIndex
CREATE INDEX "evidencia_de_pago_subida_por_id_creada_en_idx" ON "evidencia_de_pago"("subida_por_id", "creada_en");

-- CreateIndex
CREATE UNIQUE INDEX "comprobante_pago_id_key" ON "comprobante"("pago_id");

-- CreateIndex
CREATE UNIQUE INDEX "comprobante_devolucion_entregada_id_key" ON "comprobante"("devolucion_entregada_id");

-- CreateIndex
CREATE UNIQUE INDEX "comprobante_devolucion_de_recorte_id_key" ON "comprobante"("devolucion_de_recorte_id");

-- CreateIndex
CREATE INDEX "pago_estado_de_verificacion_registrado_en_idx" ON "pago"("estado_de_verificacion", "registrado_en");

-- AddForeignKey
ALTER TABLE "pago" ADD CONSTRAINT "pago_verificado_por_id_fkey" FOREIGN KEY ("verificado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidencia_de_pago" ADD CONSTRAINT "evidencia_de_pago_subida_por_id_fkey" FOREIGN KEY ("subida_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidencia_de_pago" ADD CONSTRAINT "evidencia_de_pago_pago_id_fkey" FOREIGN KEY ("pago_id") REFERENCES "pago"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comprobante" ADD CONSTRAINT "comprobante_pago_id_fkey" FOREIGN KEY ("pago_id") REFERENCES "pago"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comprobante" ADD CONSTRAINT "comprobante_devolucion_entregada_id_fkey" FOREIGN KEY ("devolucion_entregada_id") REFERENCES "devolucion_entregada"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comprobante" ADD CONSTRAINT "comprobante_devolucion_de_recorte_id_fkey" FOREIGN KEY ("devolucion_de_recorte_id") REFERENCES "devolucion_de_recorte"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Elección de comprobante en cobros presenciales: cifrado v2 y tope legal de S/ 700.00 sin documento.
ALTER TABLE "pago"
  ADD CONSTRAINT "pago_factura_check" CHECK (
    ("factura_ruc_cifrado" IS NULL) = ("factura_razon_social_cifrada" IS NULL)
    AND ("factura_direccion_cifrada" IS NULL OR "factura_ruc_cifrado" IS NOT NULL)
    AND ("factura_ruc_cifrado" IS NULL OR "factura_ruc_cifrado" LIKE 'v2:%')
    AND ("factura_razon_social_cifrada" IS NULL OR "factura_razon_social_cifrada" LIKE 'v2:%')
    AND ("factura_direccion_cifrada" IS NULL OR "factura_direccion_cifrada" LIKE 'v2:%')
  ),
  ADD CONSTRAINT "pago_boleta_sin_documento_check" CHECK (
    NOT "boleta_sin_documento"
    OR (("monto" - "redondeo") <= 700 AND "factura_ruc_cifrado" IS NULL AND "documento_de_boleta_cifrado" IS NULL)
  ),
  ADD CONSTRAINT "pago_documento_de_boleta_check" CHECK (
    "documento_de_boleta_cifrado" IS NULL
    OR ("documento_de_boleta_cifrado" LIKE 'v2:%' AND NOT "boleta_sin_documento" AND "factura_ruc_cifrado" IS NULL)
  ),
  ADD CONSTRAINT "pago_verificacion_check" CHECK (
    ("estado_de_verificacion" IS NULL AND "verificado_por_id" IS NULL AND "verificado_en" IS NULL AND "observacion_de_verificacion" IS NULL)
    OR ("estado_de_verificacion" = 'pendiente' AND "verificado_por_id" IS NULL AND "verificado_en" IS NULL AND "observacion_de_verificacion" IS NULL)
    OR ("estado_de_verificacion" = 'verificado' AND "verificado_por_id" IS NOT NULL AND "verificado_en" IS NOT NULL)
    OR ("estado_de_verificacion" = 'observado' AND "verificado_por_id" IS NOT NULL AND "verificado_en" IS NOT NULL AND "observacion_de_verificacion" IS NOT NULL AND length(trim("observacion_de_verificacion")) >= 3)
  );

-- Evidencias fotográficas: tipos permitidos, tamaño máximo de 2 MB, huella SHA-256 única entre cobros asociados e inmutabilidad.
ALTER TABLE "evidencia_de_pago"
  ADD CONSTRAINT "evidencia_de_pago_archivo_check" CHECK (
    "mime" IN ('image/jpeg', 'image/png', 'image/webp')
    AND "tamano_bytes" BETWEEN 100 AND 2097152
    AND "archivo_sha256" ~ '^[0-9a-f]{64}$'
    AND ("pago_id" IS NULL) = ("asociada_en" IS NULL)
  );

-- Dos cobros no pueden reutilizar la misma captura de comprobante ni en peticiones simultáneas.
CREATE UNIQUE INDEX "evidencia_de_pago_sha256_asociada_key" ON "evidencia_de_pago"("archivo_sha256")
  WHERE "pago_id" IS NOT NULL;

-- Una evidencia asociada a un cobro nunca se modifica ni se elimina.
CREATE FUNCTION impedir_cambiar_evidencia_asociada() RETURNS trigger AS $$
BEGIN
  IF OLD."pago_id" IS NOT NULL THEN
    RAISE EXCEPTION 'Una evidencia asociada a un cobro no se edita ni se borra.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER evidencia_asociada_no_cambia
  BEFORE UPDATE OR DELETE ON "evidencia_de_pago"
  FOR EACH ROW EXECUTE FUNCTION impedir_cambiar_evidencia_asociada();

-- Comprobante electrónico: acepta tanto cobros y devoluciones en línea como presenciales en recepción.
ALTER TABLE "comprobante" DROP CONSTRAINT "comprobante_origen_check";
ALTER TABLE "comprobante" ADD CONSTRAINT "comprobante_origen_check" CHECK (
  (
    "tipo" <> 'nota_de_credito'
    AND num_nonnulls("intento_de_pago_id", "pago_id") = 1
    AND "devolucion_en_linea_id" IS NULL
    AND "devolucion_entregada_id" IS NULL
    AND "devolucion_de_recorte_id" IS NULL
    AND "referencia_id" IS NULL
    AND "motivo_de_la_nota" IS NULL
  )
  OR (
    "tipo" = 'nota_de_credito'
    AND "intento_de_pago_id" IS NULL
    AND "pago_id" IS NULL
    AND num_nonnulls("devolucion_en_linea_id", "devolucion_entregada_id", "devolucion_de_recorte_id") = 1
    AND "referencia_id" IS NOT NULL
    AND "motivo_de_la_nota" IN ('01', '09')
  )
);
