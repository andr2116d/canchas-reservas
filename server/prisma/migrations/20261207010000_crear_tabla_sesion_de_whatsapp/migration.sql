-- CreateTable
CREATE TABLE "sesion_de_whatsapp" (
    "clave" TEXT NOT NULL,
    "valor_cifrado" TEXT NOT NULL,
    "actualizado_en" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "sesion_de_whatsapp_pkey" PRIMARY KEY ("clave")
);

-- La sesión da acceso al número de WhatsApp: solo se guarda cifrada y atada a su columna.
ALTER TABLE "sesion_de_whatsapp" ADD CONSTRAINT "sesion_de_whatsapp_valor_cifrado_check" CHECK ("valor_cifrado" LIKE 'v2:%');
