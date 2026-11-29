-- AlterEnum
ALTER TYPE "tipo_de_aviso" ADD VALUE 'reserva_ausente';

-- Cada marca de ausencia de una reserva y su corrección, si fue un error.
CREATE TABLE "ausencia_de_reserva" (
  "id" SERIAL PRIMARY KEY,
  "reserva_id" INTEGER NOT NULL REFERENCES "reserva"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "marcada_en" TIMESTAMPTZ(3) NOT NULL,
  "marcada_por_id" INTEGER NOT NULL REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "corregida_en" TIMESTAMPTZ(3),
  "corregida_por_id" INTEGER REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "motivo_de_correccion" TEXT,
  -- Una corrección se guarda completa: cuándo, quién y por qué.
  CONSTRAINT "ausencia_de_reserva_correccion_completa" CHECK (
    ("corregida_en" IS NULL AND "corregida_por_id" IS NULL AND "motivo_de_correccion" IS NULL)
    OR ("corregida_en" IS NOT NULL AND "corregida_por_id" IS NOT NULL AND "motivo_de_correccion" IS NOT NULL)
  ),
  CONSTRAINT "ausencia_de_reserva_motivo_de_correccion" CHECK (
    "motivo_de_correccion" IS NULL OR char_length("motivo_de_correccion") BETWEEN 10 AND 300
  )
);

CREATE INDEX "ausencia_de_reserva_reserva_id_idx" ON "ausencia_de_reserva"("reserva_id");

-- A lo más una ausencia sin corregir por reserva: dos marcas a la vez no se duplican.
CREATE UNIQUE INDEX "ausencia_de_reserva_vigente_key" ON "ausencia_de_reserva"("reserva_id")
  WHERE "corregida_en" IS NULL;
