-- CreateEnum
CREATE TYPE "estado_de_whatsapp" AS ENUM ('pendiente', 'enviado', 'fallido');

-- AlterTable
ALTER TABLE "usuario" ADD COLUMN     "avisos_por_whatsapp_desde" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "mensaje_al_jugador" (
    "id" SERIAL NOT NULL,
    "clave" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "titular_id" INTEGER NOT NULL,
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mensaje_al_jugador_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "whatsapp_saliente" (
    "id" SERIAL NOT NULL,
    "mensaje_id" INTEGER NOT NULL,
    "destinatario_cifrado" TEXT NOT NULL,
    "plantilla" TEXT NOT NULL,
    "parametros_cifrados" TEXT NOT NULL,
    "estado" "estado_de_whatsapp" NOT NULL DEFAULT 'pendiente',
    "intentos" SMALLINT NOT NULL DEFAULT 0,
    "proximo_intento_en" TIMESTAMPTZ(3) NOT NULL,
    "codigo_de_meta" TEXT,
    "ultimo_error" TEXT,
    "enviado_en" TIMESTAMPTZ(3),

    CONSTRAINT "whatsapp_saliente_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "mensaje_al_jugador_clave_key" ON "mensaje_al_jugador"("clave");

-- CreateIndex
CREATE INDEX "mensaje_al_jugador_titular_id_creado_en_idx" ON "mensaje_al_jugador"("titular_id", "creado_en");

-- CreateIndex
CREATE UNIQUE INDEX "whatsapp_saliente_mensaje_id_key" ON "whatsapp_saliente"("mensaje_id");

-- CreateIndex
CREATE UNIQUE INDEX "whatsapp_saliente_codigo_de_meta_key" ON "whatsapp_saliente"("codigo_de_meta");

-- CreateIndex
CREATE INDEX "whatsapp_saliente_estado_proximo_intento_en_idx" ON "whatsapp_saliente"("estado", "proximo_intento_en");

-- AddForeignKey
ALTER TABLE "mensaje_al_jugador" ADD CONSTRAINT "mensaje_al_jugador_titular_id_fkey" FOREIGN KEY ("titular_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "whatsapp_saliente" ADD CONSTRAINT "whatsapp_saliente_mensaje_id_fkey" FOREIGN KEY ("mensaje_id") REFERENCES "mensaje_al_jugador"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Lo personal va cifrado y atado a su columna; un enviado lleva su código de Meta y su fecha.
ALTER TABLE "whatsapp_saliente"
  ADD CONSTRAINT "whatsapp_saliente_cifrado_check" CHECK (
    "destinatario_cifrado" LIKE 'v2:%' AND "parametros_cifrados" LIKE 'v2:%'
  ),
  ADD CONSTRAINT "whatsapp_saliente_envio_check" CHECK (
    ("estado" = 'enviado') = ("enviado_en" IS NOT NULL) AND "intentos" >= 0
  );
