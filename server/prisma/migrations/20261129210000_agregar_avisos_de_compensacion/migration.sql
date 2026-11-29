-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "tipo_de_aviso" ADD VALUE 'reserva_cancelada';
ALTER TYPE "tipo_de_aviso" ADD VALUE 'devolucion_registrada';
ALTER TYPE "tipo_de_aviso" ADD VALUE 'credito_habilitado';

