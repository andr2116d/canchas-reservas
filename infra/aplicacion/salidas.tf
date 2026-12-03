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
