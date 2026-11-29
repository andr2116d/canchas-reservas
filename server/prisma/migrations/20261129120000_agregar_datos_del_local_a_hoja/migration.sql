-- Cada hoja guarda la versión de los datos del local vigente al registrarse: si cambian después, no se altera.
-- AlterTable
ALTER TABLE "hoja_de_reclamacion" ADD COLUMN     "datos_del_local_id" INTEGER;

-- AddForeignKey
ALTER TABLE "hoja_de_reclamacion" ADD CONSTRAINT "hoja_de_reclamacion_datos_del_local_id_fkey" FOREIGN KEY ("datos_del_local_id") REFERENCES "datos_del_local"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

