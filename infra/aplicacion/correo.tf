# Correo con Amazon SES. Sin un remitente verificado, los correos quedan en la bandeja de salida
# como fallidos y se reintentan. En el sandbox de SES solo llegan a direcciones verificadas.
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
