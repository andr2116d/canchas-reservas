-- AlterEnum
ALTER TYPE "accion_auditada" ADD VALUE 'pedido_de_recuperacion';
ALTER TYPE "accion_auditada" ADD VALUE 'cambio_con_enlace';

-- AlterEnum
ALTER TYPE "tipo_de_aviso" ADD VALUE 'restablecimiento_solicitado';

-- Enlace de un solo uso para cambiar la contraseña. Solo se guarda el hash del código: quien lea
-- la base no puede armar un enlace. Un enlace sirve mientras no se haya usado, no lo haya
-- reemplazado otro pedido y no haya vencido.
CREATE TABLE "enlace_de_recuperacion" (
  "id" SERIAL PRIMARY KEY,
  "usuario_id" INTEGER NOT NULL REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "codigo_hash" TEXT NOT NULL,
  "creado_en" TIMESTAMPTZ(3) NOT NULL,
  "vence_en" TIMESTAMPTZ(3) NOT NULL,
  "usado_en" TIMESTAMPTZ(3),
  "reemplazado_en" TIMESTAMPTZ(3),
  CONSTRAINT "enlace_de_recuperacion_vigencia" CHECK ("vence_en" > "creado_en")
);

CREATE UNIQUE INDEX "enlace_de_recuperacion_codigo_hash_key" ON "enlace_de_recuperacion"("codigo_hash");
CREATE INDEX "enlace_de_recuperacion_usuario_id_idx" ON "enlace_de_recuperacion"("usuario_id");
