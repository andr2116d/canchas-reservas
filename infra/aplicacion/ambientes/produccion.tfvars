ambiente          = "produccion"
red               = "10.20.0.0/16"
dominio_de_correo = "laprevia.andr2116d.online"
correo_remitente  = "no-responder@laprevia.andr2116d.online"
tamano = {
  cpu_api        = 512
  memoria_api    = 1024
  cpu_web        = 512
  memoria_web    = 1024
  clase_base     = "db.t4g.micro"
  dias_respaldos = 7
  proteger_base  = true
}

# Demo: cobra con Culqi, envía WhatsApp desde un número vinculado con Baileys, busca los nombres del
# DNI en APIs Perú y anuncia en el altavoz del local. Sus llaves van en el secreto de terceros.
modos_de_la_api = {
  PASARELA_DE_PAGOS = "culqi"
  # Culqi no habilita crear tokens con su API hasta aprobar el SAQ-D: se paga con su formulario.
  CULQI_FORMULARIO = "checkout-custom"
  # El QR de Culqi no está disponible aún en producción: se paga con tarjeta y Yape.
  PAGO_CON_QR       = "desactivado"
  WHATSAPP_MODO     = "baileys"
  CONSULTA_DE_DNI   = "apisperu"
  ALTAVOZ_DEL_LOCAL = "voicemonkey"
}
claves_de_terceros = [
  "CULQI_LLAVE_PUBLICA", "CULQI_LLAVE_PRIVADA", "CULQI_CLAVE_DEL_AVISO",
  "CULQI_RSA_BACKEND_ID", "CULQI_RSA_BACKEND_LLAVE_PUBLICA",
  "APISPERU_TOKEN", "VOICE_MONKEY_TOKEN", "VOICE_MONKEY_ALTAVOZ",
]
