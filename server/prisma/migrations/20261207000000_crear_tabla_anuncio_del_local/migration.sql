-- CreateEnum
CREATE TYPE "estado_de_anuncio" AS ENUM ('enviando', 'enviado', 'fallido');

-- CreateTable
CREATE TABLE "anuncio_del_local" (
    "id" SERIAL NOT NULL,
    "clave" TEXT NOT NULL,
    "estado" "estado_de_anuncio" NOT NULL,
    "intentos" SMALLINT NOT NULL DEFAULT 1,
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "anuncio_del_local_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "anuncio_del_local_clave_key" ON "anuncio_del_local"("clave");

-- Un anuncio se intenta como máximo 3 veces.
ALTER TABLE "anuncio_del_local" ADD CONSTRAINT "anuncio_del_local_intentos_check" CHECK ("intentos" BETWEEN 1 AND 3);
