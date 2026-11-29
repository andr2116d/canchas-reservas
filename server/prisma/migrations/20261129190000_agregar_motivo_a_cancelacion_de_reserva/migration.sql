-- CreateEnum
CREATE TYPE "motivo_de_cancelacion" AS ENUM ('a_pedido_del_cliente', 'falla_del_local');

-- AlterTable
ALTER TABLE "cancelacion_de_reserva" ADD COLUMN     "descripcion" TEXT,
ADD COLUMN     "motivo" "motivo_de_cancelacion" NOT NULL DEFAULT 'a_pedido_del_cliente';


-- Una falla del local se describe (de 10 a 300 caracteres); a pedido del cliente no lleva descripción.
ALTER TABLE "cancelacion_de_reserva" ADD CONSTRAINT "cancelacion_de_reserva_descripcion_segun_motivo" CHECK (
  ("motivo" = 'falla_del_local' AND char_length(btrim("descripcion")) BETWEEN 10 AND 300)
  OR ("motivo" = 'a_pedido_del_cliente' AND "descripcion" IS NULL)
);
