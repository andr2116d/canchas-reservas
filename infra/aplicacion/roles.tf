# Rol con el que ECS descarga las imágenes, escribe los registros y lee los secretos de la API.
data "aws_iam_policy_document" "ecs_asume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "ejecucion" {
  name               = "${local.nombre}-ejecucion"
  assume_role_policy = data.aws_iam_policy_document.ecs_asume.json
}

resource "aws_iam_role_policy_attachment" "ejecucion" {
  role       = aws_iam_role.ejecucion.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

resource "aws_iam_role_policy" "leer_secreto" {
  name = "leer-secreto-de-la-api"
  role = aws_iam_role.ejecucion.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["secretsmanager:GetSecretValue"]
      Resource = [local.secreto, local.secreto_terceros]
    }]
  })
}

# Rol de las tareas: solo accede al depósito S3 cifrado de evidencias (sin permiso de borrado).
resource "aws_iam_role" "tarea" {
  name               = "${local.nombre}-tarea"
  assume_role_policy = data.aws_iam_policy_document.ecs_asume.json
}

resource "aws_iam_role_policy" "evidencias_s3" {
  name = "evidencias-de-pago-s3"
  role = aws_iam_role.tarea.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = ["s3:PutObject", "s3:GetObject"]
        Resource = "${aws_s3_bucket.evidencias.arn}/evidencias/*"
      },
      {
        Effect   = "Allow"
        Action   = ["s3:ListBucket", "s3:GetBucketLocation"]
        Resource = aws_s3_bucket.evidencias.arn
      },
    ]
  })
}
