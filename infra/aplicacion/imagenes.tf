# Repositorios de imágenes; se conservan las últimas versiones para poder volver atrás.
locals {
  imagenes = ["api", "web", "migraciones"]
}

resource "aws_ecr_repository" "imagen" {
  for_each             = toset(local.imagenes)
  name                 = "${local.nombre}/${each.key}"
  image_tag_mutability = "IMMUTABLE"
  force_delete         = var.ambiente == "pruebas"
  image_scanning_configuration { scan_on_push = true }
  encryption_configuration { encryption_type = "KMS" }
}

resource "aws_ecr_lifecycle_policy" "imagen" {
  for_each   = aws_ecr_repository.imagen
  repository = each.value.name
  policy = jsonencode({
    rules = [{
      rulePriority = 1
      description  = "Conservar las últimas 15 imágenes"
      selection    = { tagStatus = "any", countType = "imageCountMoreThan", countNumber = 15 }
      action       = { type = "expire" }
    }]
  })
}
