-- Los valores nuevos van en su propia migración: PostgreSQL no deja usarlos en la misma transacción
-- que los agrega.
ALTER TYPE "metodo_de_pago" ADD VALUE 'tarjeta';
ALTER TYPE "metodo_de_pago" ADD VALUE 'credito';
