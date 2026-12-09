# Claves de cifrado y credenciales en Secrets Manager; las tareas las leen al arrancar.
# Las claves de cifrado no se cambian nunca: sin ellas, los datos guardados no se pueden leer.
resource "random_bytes" "clave_cifrado" {
  length = 32
  lifecycle { prevent_destroy = true }
}

resource "random_bytes" "clave_hash" {
  length = 32
  lifecycle { prevent_destroy = true }
}

# Certificado autofirmado para el servicio de pruebas de SUNAT, que no pide uno registrado. Para
# emitir comprobantes válidos se reemplaza por el certificado digital real del emisor.
resource "tls_private_key" "sunat" {
  algorithm = "RSA"
  rsa_bits  = 2048
}

resource "tls_self_signed_cert" "sunat" {
  private_key_pem       = tls_private_key.sunat.private_key_pem
  validity_period_hours = 2 * 365 * 24
  early_renewal_hours   = 30 * 24
  allowed_uses          = ["digital_signature", "content_commitment"]
  subject {
    common_name = "La Previa - pruebas SUNAT"
    country     = "PE"
  }
}

resource "aws_secretsmanager_secret" "api" {
  name                    = "${local.nombre}/api"
  description             = "Base, claves de cifrado, SMTP y certificado de SUNAT de la API"
  recovery_window_in_days = 7
}

resource "aws_secretsmanager_secret_version" "api" {
  secret_id = aws_secretsmanager_secret.api.id
  secret_string = jsonencode({
    # La API usa node-postgres, que acepta no-verify: la conexión va cifrada dentro de la red.
    DATABASE_URL = "${local.url_base}?sslmode=no-verify"
    # El CLI de Prisma usa la forma de libpq: require exige TLS.
    DATABASE_URL_MIGRACIONES = "${local.url_base}?sslmode=require"
    CLAVE_CIFRADO            = random_bytes.clave_cifrado.base64
    CLAVE_HASH               = random_bytes.clave_hash.base64
    SMTP_USUARIO             = aws_iam_access_key.correo.id
    SMTP_CONTRASENA          = aws_iam_access_key.correo.ses_smtp_password_v4
    SUNAT_CERTIFICADO        = tls_self_signed_cert.sunat.cert_pem
    SUNAT_LLAVE_PRIVADA      = tls_private_key.sunat.private_key_pem_pkcs8
  })
}

# Llaves de servicios de terceros (Culqi y otros). Terraform crea el secreto vacío y sus valores se
# cargan a mano, para que nunca pasen por el estado de Terraform ni por el repositorio.
resource "aws_secretsmanager_secret" "terceros" {
  name                    = "${local.nombre}/terceros"
  description             = "Llaves de servicios de terceros de la API, cargadas a mano"
  recovery_window_in_days = 7
}

locals {
  secreto          = aws_secretsmanager_secret.api.arn
  secreto_terceros = aws_secretsmanager_secret.terceros.arn
}
