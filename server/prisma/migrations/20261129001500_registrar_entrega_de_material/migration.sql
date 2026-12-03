-- CreateEnum
CREATE TYPE "accion_sobre_material_entregado" AS ENUM ('alta', 'edicion', 'retiro');

-- CreateTable
CREATE TABLE "material_entregado" (
    "reserva_id" INTEGER NOT NULL,
    "adicional_id" INTEGER NOT NULL,
    "cantidad_entregada" SMALLINT NOT NULL CHECK ("cantidad_entregada" BETWEEN 1 AND 99),
    "entregado_por_id" INTEGER NOT NULL,
    "entregado_en" TIMESTAMPTZ(3) NOT NULL,
    "actualizado_por_id" INTEGER,
    "actualizado_en" TIMESTAMPTZ(3),

    CONSTRAINT "material_entregado_pkey" PRIMARY KEY ("reserva_id","adicional_id")
);

-- CreateTable
CREATE TABLE "cambio_de_material_entregado" (
    "id" SERIAL NOT NULL,
    "reserva_id" INTEGER NOT NULL,
    "adicional_id" INTEGER,
    "nombre_del_adicional" TEXT NOT NULL,
    "accion" "accion_sobre_material_entregado" NOT NULL,
    "cantidad_anterior" SMALLINT,
    "cantidad_nueva" SMALLINT,
    "ejecutado_por_id" INTEGER NOT NULL,
    "ocurrido_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cambio_de_material_entregado_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "material_entregado_adicional_id_idx" ON "material_entregado"("adicional_id");

-- CreateIndex
CREATE INDEX "cambio_de_material_entregado_reserva_id_ocurrido_en_idx" ON "cambio_de_material_entregado"("reserva_id", "ocurrido_en");

-- CreateIndex
CREATE INDEX "cambio_de_material_entregado_adicional_id_idx" ON "cambio_de_material_entregado"("adicional_id");

-- AddForeignKey
ALTER TABLE "material_entregado" ADD CONSTRAINT "material_entregado_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "reserva"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_entregado" ADD CONSTRAINT "material_entregado_adicional_id_fkey" FOREIGN KEY ("adicional_id") REFERENCES "adicional"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_entregado" ADD CONSTRAINT "material_entregado_entregado_por_id_fkey" FOREIGN KEY ("entregado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_entregado" ADD CONSTRAINT "material_entregado_actualizado_por_id_fkey" FOREIGN KEY ("actualizado_por_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cambio_de_material_entregado" ADD CONSTRAINT "cambio_de_material_entregado_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "reserva"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cambio_de_material_entregado" ADD CONSTRAINT "cambio_de_material_entregado_adicional_id_fkey" FOREIGN KEY ("adicional_id") REFERENCES "adicional"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cambio_de_material_entregado" ADD CONSTRAINT "cambio_de_material_entregado_ejecutado_por_id_fkey" FOREIGN KEY ("ejecutado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
