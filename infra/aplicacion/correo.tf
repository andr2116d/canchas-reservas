# Correo con Amazon SES. Verificar un dominio o subdominio por DNS (DKIM y MAIL FROM) evita crear
# buzones y no altera la URL pública. En el sandbox de SES solo llegan a direcciones verificadas.
resource "aws_sesv2_email_identity" "dominio" {
  count          = var.dominio_de_correo != "" ? 1 : 0
  email_identity = var.dominio_de_correo
}

resource "aws_sesv2_email_identity_mail_from_attributes" "dominio" {
  count                  = var.dominio_de_correo != "" ? 1 : 0
  email_identity         = aws_sesv2_email_identity.dominio[0].email_identity
  mail_from_domain       = "correo.${var.dominio_de_correo}"
  behavior_on_mx_failure = "USE_DEFAULT_VALUE"
}

resource "aws_sesv2_email_identity" "remitente" {
  count          = var.verificar_remitente ? 1 : 0
  email_identity = var.correo_remitente
}

# Usuario solo para enviar correo por SMTP; su contraseña SMTP sale de su clave de acceso.
resource "aws_iam_user" "correo" {
  name = "${local.nombre}-smtp"
}

resource "aws_iam_user_policy" "correo" {
  name = "enviar-correo"
  user = aws_iam_user.correo.name
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["ses:SendRawEmail"]
      Resource = "*"
      Condition = {
        StringEquals = { "ses:FromAddress" = var.correo_remitente }
      }
    }]
  })
}

resource "aws_iam_access_key" "correo" {
  user = aws_iam_user.correo.name
}
