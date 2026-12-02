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

resource "aws_secretsmanager_secret" "api" {
  name                    = "${local.nombre}/api"
  description             = "Base, claves de cifrado y SMTP de la API"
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
  })
}

locals {
  secreto = aws_secretsmanager_secret.api.arn
}
