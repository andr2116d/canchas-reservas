-- AlterEnum
ALTER TYPE "tipo_de_aviso" ADD VALUE 'reserva_reubicada';

-- Cada vez que una reserva pasó a otra cancha por una falla del local, y por qué.
-- Los nombres de las canchas se guardan como estaban, así que renombrar o quitar una cancha
-- no cambia lo que se registró. La reserva sigue teniendo una sola cancha: la de su fila.
CREATE TABLE "reubicacion_de_reserva" (
  "id" SERIAL PRIMARY KEY,
  "reserva_id" INTEGER NOT NULL REFERENCES "reserva"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "cancha_anterior" TEXT NOT NULL,
  "cancha_nueva" TEXT NOT NULL,
  "motivo" TEXT NOT NULL,
  "reubicada_en" TIMESTAMPTZ(3) NOT NULL,
  "reubicada_por_id" INTEGER NOT NULL REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "reubicacion_de_reserva_motivo" CHECK (char_length("motivo") BETWEEN 10 AND 300)
);

CREATE INDEX "reubicacion_de_reserva_reserva_id_id_idx" ON "reubicacion_de_reserva"("reserva_id", "id");

-- Un cambio de cancha se anuncia al titular, igual que un cambio en su reserva, para que
-- su ticket vuelva a pedir lo que muestra.
CREATE TRIGGER reubicacion_se_anuncia_al_titular
  AFTER INSERT ON "reubicacion_de_reserva"
  FOR EACH ROW EXECUTE FUNCTION anunciar_cambio_al_titular();
