# GitHub Actions despliega con OIDC: sin claves de AWS guardadas en GitHub. Solo lo puede hacer
# un trabajo del ambiente de GitHub con el mismo nombre, que a su vez solo acepta su rama.
data "aws_iam_openid_connect_provider" "github" {
  url = "https://token.actions.githubusercontent.com"
}

data "aws_iam_policy_document" "github_asume" {
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]
    principals {
      type        = "Federated"
      identifiers = [data.aws_iam_openid_connect_provider.github.arn]
    }
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:sub"
      values   = ["repo:${var.repositorio_github}:environment:${var.ambiente}"]
    }
  }
}

resource "aws_iam_role" "despliegue" {
  name               = "${local.nombre}-despliegue"
  assume_role_policy = data.aws_iam_policy_document.github_asume.json
}

data "aws_iam_policy_document" "despliegue" {
  statement {
    sid       = "IniciarSesionEnEcr"
    actions   = ["ecr:GetAuthorizationToken"]
    resources = ["*"]
  }
  statement {
    sid = "SubirImagenes"
    actions = [
      "ecr:BatchCheckLayerAvailability", "ecr:BatchGetImage", "ecr:CompleteLayerUpload",
      "ecr:InitiateLayerUpload", "ecr:PutImage", "ecr:UploadLayerPart",
    ]
    resources = [for repositorio in aws_ecr_repository.imagen : repositorio.arn]
  }
  statement {
    sid = "DesplegarEnEcs"
    actions = [
      "ecs:DescribeTaskDefinition", "ecs:RegisterTaskDefinition", "ecs:DescribeServices",
      "ecs:UpdateService", "ecs:RunTask", "ecs:DescribeTasks", "ecs:TagResource",
    ]
    resources = ["*"]
  }
  statement {
    sid       = "PasarRolesALasTareas"
    actions   = ["iam:PassRole"]
    resources = [aws_iam_role.ejecucion.arn, aws_iam_role.tarea.arn]
  }
  statement {
    sid       = "LeerRegistrosDeMigraciones"
    actions   = ["logs:GetLogEvents"]
    resources = ["${aws_cloudwatch_log_group.servicio["migraciones"].arn}:*"]
  }
}

resource "aws_iam_role_policy" "despliegue" {
  name   = "desplegar"
  role   = aws_iam_role.despliegue.id
  policy = data.aws_iam_policy_document.despliegue.json
}
