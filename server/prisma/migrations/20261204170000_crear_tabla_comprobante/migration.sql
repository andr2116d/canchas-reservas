-- CreateEnum
CREATE TYPE "tipo_de_comprobante" AS ENUM ('boleta', 'factura', 'nota_de_credito');

-- CreateEnum
CREATE TYPE "estado_de_comprobante" AS ENUM ('por_enviar', 'aceptado', 'rechazado');

-- AlterTable
ALTER TABLE "intento_de_pago" ADD COLUMN     "factura_direccion_cifrada" TEXT,
ADD COLUMN     "factura_razon_social_cifrada" TEXT,
ADD COLUMN     "factura_ruc_cifrado" TEXT;

-- CreateTable
CREATE TABLE "comprobante" (
    "id" SERIAL NOT NULL,
    "tipo" "tipo_de_comprobante" NOT NULL,
    "serie" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "reserva_id" INTEGER NOT NULL,
    "intento_de_pago_id" INTEGER,
    "devolucion_en_linea_id" INTEGER,
    "referencia_id" INTEGER,
    "motivo_de_la_nota" TEXT,
    "fecha_de_emision" DATE NOT NULL,
    "emitido_en" TIMESTAMPTZ(3) NOT NULL,
    "datos_del_local_id" INTEGER NOT NULL,
    "adquirente_tipo_de_documento" TEXT NOT NULL,
    "adquirente_numero_cifrado" TEXT NOT NULL,
    "adquirente_nombre_cifrado" TEXT NOT NULL,
    "adquirente_direccion_cifrada" TEXT,
    "descripcion" TEXT NOT NULL,
    "valor_de_venta" DECIMAL(14,2) NOT NULL,
    "igv" DECIMAL(14,2) NOT NULL,
    "total" DECIMAL(14,2) NOT NULL,
    "valor_resumen" TEXT NOT NULL,
    "xml_cifrado" TEXT NOT NULL,
    "estado" "estado_de_comprobante" NOT NULL DEFAULT 'por_enviar',
    "codigo_de_respuesta" TEXT,
    "mensaje_de_respuesta" TEXT,
    "cdr_cifrado" TEXT,
    "intentos" INTEGER NOT NULL DEFAULT 0,
    "ultimo_intento_en" TIMESTAMPTZ(3),

    CONSTRAINT "comprobante_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "correlativo_de_comprobante" (
    "tipo" "tipo_de_comprobante" NOT NULL,
    "serie" TEXT NOT NULL,
    "ultimo" INTEGER NOT NULL,

    CONSTRAINT "correlativo_de_comprobante_pkey" PRIMARY KEY ("tipo","serie")
);

-- CreateIndex
CREATE UNIQUE INDEX "comprobante_devolucion_en_linea_id_key" ON "comprobante"("devolucion_en_linea_id");

-- CreateIndex
CREATE INDEX "comprobante_reserva_id_idx" ON "comprobante"("reserva_id");

-- CreateIndex
CREATE INDEX "comprobante_estado_idx" ON "comprobante"("estado");

-- CreateIndex
CREATE UNIQUE INDEX "comprobante_tipo_serie_numero_key" ON "comprobante"("tipo", "serie", "numero");

-- AddForeignKey
ALTER TABLE "comprobante" ADD CONSTRAINT "comprobante_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "reserva"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comprobante" ADD CONSTRAINT "comprobante_intento_de_pago_id_fkey" FOREIGN KEY ("intento_de_pago_id") REFERENCES "intento_de_pago"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comprobante" ADD CONSTRAINT "comprobante_devolucion_en_linea_id_fkey" FOREIGN KEY ("devolucion_en_linea_id") REFERENCES "devolucion_en_linea"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comprobante" ADD CONSTRAINT "comprobante_referencia_id_fkey" FOREIGN KEY ("referencia_id") REFERENCES "comprobante"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comprobante" ADD CONSTRAINT "comprobante_datos_del_local_id_fkey" FOREIGN KEY ("datos_del_local_id") REFERENCES "datos_del_local"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Una boleta o factura es de un cobro; una nota de crédito, de una devolución y del comprobante que
-- modifica, con su motivo del catálogo 09. Series como las pide SUNAT: B para boletas y sus notas,
-- F para facturas y sus notas. La factura es a un RUC; montos sin signo y el total es valor + IGV.
ALTER TABLE "comprobante"
  ADD CONSTRAINT "comprobante_origen_check" CHECK (
    ("tipo" <> 'nota_de_credito' AND "intento_de_pago_id" IS NOT NULL
      AND "devolucion_en_linea_id" IS NULL AND "referencia_id" IS NULL AND "motivo_de_la_nota" IS NULL)
    OR ("tipo" = 'nota_de_credito' AND "intento_de_pago_id" IS NULL
      AND "devolucion_en_linea_id" IS NOT NULL AND "referencia_id" IS NOT NULL
      AND "motivo_de_la_nota" IN ('01', '09'))
  ),
  ADD CONSTRAINT "comprobante_serie_check" CHECK (
    "serie" ~ '^[BF][A-Z0-9]{3}$'
    AND ("tipo" <> 'boleta' OR "serie" LIKE 'B%')
    AND ("tipo" <> 'factura' OR "serie" LIKE 'F%')
    AND "numero" BETWEEN 1 AND 99999999
  ),
  ADD CONSTRAINT "comprobante_adquirente_check" CHECK (
    "adquirente_tipo_de_documento" IN ('1', '4', '6')
    AND ("tipo" <> 'factura' OR "adquirente_tipo_de_documento" = '6')
    AND "adquirente_numero_cifrado" LIKE 'v2:%' AND "adquirente_nombre_cifrado" LIKE 'v2:%'
    AND ("adquirente_direccion_cifrada" IS NULL OR "adquirente_direccion_cifrada" LIKE 'v2:%')
    AND "xml_cifrado" LIKE 'v2:%' AND ("cdr_cifrado" IS NULL OR "cdr_cifrado" LIKE 'v2:%')
  ),
  ADD CONSTRAINT "comprobante_montos_check" CHECK (
    "valor_de_venta" >= 0 AND "igv" >= 0 AND "total" > 0 AND "total" = "valor_de_venta" + "igv"
  ),
  ADD CONSTRAINT "comprobante_respuesta_check" CHECK (
    ("estado" = 'por_enviar') = ("codigo_de_respuesta" IS NULL) AND "intentos" >= 0
  );

-- Un solo comprobante por cobro: dos tareas a la vez no emiten dos boletas del mismo pago.
CREATE UNIQUE INDEX "comprobante_un_comprobante_por_cobro_key" ON "comprobante"("intento_de_pago_id")
  WHERE "intento_de_pago_id" IS NOT NULL;

ALTER TABLE "correlativo_de_comprobante"
  ADD CONSTRAINT "correlativo_de_comprobante_ultimo_check" CHECK ("ultimo" BETWEEN 0 AND 99999999);

-- Lo firmado no cambia: solo se anota la respuesta de SUNAT mientras está por enviar, y nada se borra.
CREATE FUNCTION impedir_cambiar_comprobante_firmado() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' OR OLD."estado" <> 'por_enviar'
    OR (to_jsonb(NEW) - ARRAY['estado', 'codigo_de_respuesta', 'mensaje_de_respuesta', 'cdr_cifrado',
      'intentos', 'ultimo_intento_en'])
      IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['estado', 'codigo_de_respuesta', 'mensaje_de_respuesta',
      'cdr_cifrado', 'intentos', 'ultimo_intento_en']) THEN
    RAISE EXCEPTION 'Un comprobante firmado no se edita ni se borra.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER comprobante_firmado_no_cambia
  BEFORE UPDATE OR DELETE ON "comprobante"
  FOR EACH ROW EXECUTE FUNCTION impedir_cambiar_comprobante_firmado();

-- Los datos de la factura pedida van cifrados y juntos: RUC y razón social, con dirección opcional.
ALTER TABLE "intento_de_pago" ADD CONSTRAINT "intento_de_pago_factura_check" CHECK (
  ("factura_ruc_cifrado" IS NULL) = ("factura_razon_social_cifrada" IS NULL)
  AND ("factura_direccion_cifrada" IS NULL OR "factura_ruc_cifrado" IS NOT NULL)
  AND ("factura_ruc_cifrado" IS NULL OR "factura_ruc_cifrado" LIKE 'v2:%')
  AND ("factura_razon_social_cifrada" IS NULL OR "factura_razon_social_cifrada" LIKE 'v2:%')
  AND ("factura_direccion_cifrada" IS NULL OR "factura_direccion_cifrada" LIKE 'v2:%')
);
