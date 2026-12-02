# Correo con Amazon SES. AWS envía un enlace de verificación al remitente. Mientras la cuenta
# esté en el sandbox de SES, solo llega a direcciones verificadas.
resource "aws_sesv2_email_identity" "remitente" {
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
