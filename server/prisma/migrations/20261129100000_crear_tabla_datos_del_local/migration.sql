-- CreateEnum
CREATE TYPE "distrito_de_trujillo" AS ENUM ('trujillo', 'el_porvenir', 'florencia_de_mora', 'huanchaco', 'la_esperanza', 'laredo', 'moche', 'poroto', 'salaverry', 'simbal', 'victor_larco_herrera');

-- CreateTable
CREATE TABLE "datos_del_local" (
    "id" SERIAL NOT NULL,
    "razon_social_cifrada" TEXT NOT NULL,
    "ruc_cifrado" TEXT NOT NULL,
    "direccion_cifrada" TEXT NOT NULL,
    "distrito" "distrito_de_trujillo" NOT NULL,
    "celular_cifrado" TEXT,
    "fijo_cifrado" TEXT,
    "correo_cifrado" TEXT NOT NULL,
    "campos_cambiados" TEXT[],
    "guardado_por_id" INTEGER NOT NULL,
    "guardado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "datos_del_local_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "datos_del_local_guardado_en_idx" ON "datos_del_local"("guardado_en");

-- AddForeignKey
ALTER TABLE "datos_del_local" ADD CONSTRAINT "datos_del_local_guardado_por_id_fkey" FOREIGN KEY ("guardado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- El local publica al menos un teléfono: celular, fijo o ambos.
ALTER TABLE "datos_del_local" ADD CONSTRAINT "datos_del_local_al_menos_un_telefono"
  CHECK ("celular_cifrado" IS NOT NULL OR "fijo_cifrado" IS NOT NULL);

-- Cada dato llega cifrado y atado a su columna (formato v2): un texto plano no se puede guardar.
ALTER TABLE "datos_del_local" ADD CONSTRAINT "datos_del_local_datos_cifrados" CHECK (
  "razon_social_cifrada" LIKE 'v2:%' AND "ruc_cifrado" LIKE 'v2:%'
  AND "direccion_cifrada" LIKE 'v2:%' AND "correo_cifrado" LIKE 'v2:%'
  AND ("celular_cifrado" IS NULL OR "celular_cifrado" LIKE 'v2:%')
  AND ("fijo_cifrado" IS NULL OR "fijo_cifrado" LIKE 'v2:%')
);

-- El historial solo nombra campos conocidos, nunca sus valores.
ALTER TABLE "datos_del_local" ADD CONSTRAINT "datos_del_local_campos_cambiados_conocidos" CHECK (
  "campos_cambiados" IS NOT NULL
  AND "campos_cambiados" <@ ARRAY['razonSocial', 'ruc', 'direccion', 'distrito', 'celular', 'fijo', 'correo']::text[]
);

-- Las versiones son la auditoría de la identidad del local: se agregan, nunca se editan ni se borran.
CREATE FUNCTION impedir_cambiar_datos_del_local() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Las versiones de los datos del local no se editan ni se borran.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER datos_del_local_solo_se_agregan
  BEFORE UPDATE OR DELETE ON "datos_del_local"
  FOR EACH ROW EXECUTE FUNCTION impedir_cambiar_datos_del_local();
