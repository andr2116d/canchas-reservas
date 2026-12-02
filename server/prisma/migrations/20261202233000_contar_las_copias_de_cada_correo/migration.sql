-- El Libro de Reclamaciones es público: sin un tope, sirve para mandar muchas copias a un mismo
-- correo. Cada hoja guarda el hash de los correos que reciben su copia, para contar cuántas recibió
-- cada uno en 24 horas sin descifrarlos, y se cuenta cuántas hojas llegan en una hora para avisar
-- de un pico. Las hojas anteriores quedan sin hash: no cuentan para el tope.
-- AlterEnum
ALTER TYPE "tipo_de_aviso" ADD VALUE 'pico_de_hojas';

-- AlterTable
ALTER TABLE "hoja_de_reclamacion" ADD COLUMN     "correo_hash" TEXT,
ADD COLUMN     "representante_correo_hash" TEXT;

-- CreateIndex
CREATE INDEX "hoja_de_reclamacion_correo_hash_registrada_en_idx" ON "hoja_de_reclamacion"("correo_hash", "registrada_en");

-- CreateIndex
CREATE INDEX "hoja_de_reclamacion_representante_correo_hash_registrada_en_idx" ON "hoja_de_reclamacion"("representante_correo_hash", "registrada_en");

-- CreateIndex
CREATE INDEX "hoja_de_reclamacion_registrada_en_idx" ON "hoja_de_reclamacion"("registrada_en");
