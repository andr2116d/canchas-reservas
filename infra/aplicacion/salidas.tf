# Lo que el flujo de despliegue de GitHub guarda como variables de su ambiente.
output "url_publica" {
  value = local.url_publica
}

output "variables_de_github" {
  value = {
    AWS_REGION         = var.region
    AWS_ROL_DESPLIEGUE = aws_iam_role.despliegue.arn
    ECR_API            = aws_ecr_repository.imagen["api"].repository_url
    ECR_WEB            = aws_ecr_repository.imagen["web"].repository_url
    ECR_MIGRACIONES    = aws_ecr_repository.imagen["migraciones"].repository_url
    ECS_CLUSTER        = aws_ecs_cluster.principal.name
    TAREA_API          = aws_ecs_task_definition.api.family
    TAREA_WEB          = aws_ecs_task_definition.web.family
    TAREA_MIGRACIONES  = aws_ecs_task_definition.migraciones.family
    SUBREDES           = join(",", aws_subnet.publicas[*].id)
    GRUPO_DE_SEGURIDAD = aws_security_group.servicios.id
    URL_PUBLICA        = local.url_publica
  }
}

output "registros_dns_del_correo" {
  description = "Registros DNS (DKIM, MAIL FROM/SPF y DMARC) para verificar el subdominio de correo en SES."
  value = var.dominio_de_correo == "" ? [] : concat(
    [for token in aws_sesv2_email_identity.dominio[0].dkim_signing_attributes[0].tokens : {
      tipo   = "CNAME"
      nombre = "${token}._domainkey.${var.dominio_de_correo}"
      valor  = "${token}.dkim.amazonses.com"
    }],
    [
      {
        tipo   = "MX"
        nombre = "correo.${var.dominio_de_correo}"
        valor  = "10 feedback-smtp.${var.region}.amazonses.com"
      },
      {
        tipo   = "TXT"
        nombre = "correo.${var.dominio_de_correo}"
        valor  = "v=spf1 include:amazonses.com ~all"
      },
      {
        tipo   = "TXT"
        nombre = "_dmarc.${var.dominio_de_correo}"
        valor  = "v=DMARC1; p=none;"
      },
    ]
  )
}
