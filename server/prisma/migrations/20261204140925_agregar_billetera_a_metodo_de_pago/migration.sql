-- El valor nuevo va en su propia migración: PostgreSQL no deja usarlo en la misma transacción
-- que lo agrega.
ALTER TYPE "metodo_de_pago" ADD VALUE 'billetera';
