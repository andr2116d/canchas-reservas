# Definiciones de los contenedores. Cada despliegue registra una revisión nueva con su imagen.
locals {
  registro = "${data.aws_caller_identity.cuenta.account_id}.dkr.ecr.${var.region}.amazonaws.com"

  registros = { for nombre in local.imagenes : nombre => {
    logDriver = "awslogs"
    options = {
      awslogs-group         = aws_cloudwatch_log_group.servicio[nombre].name
      awslogs-region        = var.region
      awslogs-stream-prefix = nombre
    }
  } }

  de_secreto = { for clave in ["DATABASE_URL", "CLAVE_CIFRADO", "CLAVE_HASH", "SMTP_USUARIO", "SMTP_CONTRASENA", "SUNAT_CERTIFICADO", "SUNAT_LLAVE_PRIVADA"] :
  clave => "${local.secreto}:${clave}::" }

  de_terceros = { for clave in var.claves_de_terceros : clave => "${local.secreto_terceros}:${clave}::" }

  entorno_api = merge({
    NODE_ENV            = "production"
    PORT                = "3001"
    SALTOS_PROXY        = "2"
    URL_PUBLICA         = local.url_publica
    DOMINIO_CORPORATIVO = var.dominio_corporativo
    SMTP_SERVIDOR       = "email-smtp.${var.region}.amazonaws.com"
    SMTP_PUERTO         = "587"
    CORREO_REMITENTE    = "La Previa <${var.correo_remitente}>"
    # En demostración la web lo dice y no mueve dinero; con Culqi, sus llaves van en el secreto de terceros.
    PASARELA_DE_PAGOS = "demostracion"
    # Los comprobantes van al servicio de pruebas de SUNAT mientras el RUC no pueda emitirlos.
    SUNAT_ENTORNO = "pruebas"
    # Sin enviar hasta que Meta apruebe las plantillas y el token esté en Secrets Manager.
    WHATSAPP_MODO = "registro"
    # Depósito S3 privado para evidencias de pagos digitales en recepción (doble cifrado).
    EVIDENCIAS_S3_BUCKET = aws_s3_bucket.evidencias.bucket
    EVIDENCIAS_S3_REGION = var.region
  }, var.modos_de_la_api)

  contenedor_api = {
    name             = "api"
    image            = "${aws_ecr_repository.imagen["api"].repository_url}:inicial"
    essential        = true
    portMappings     = [{ name = "api", containerPort = 3001, protocol = "tcp" }]
    environment      = [for clave, valor in local.entorno_api : { name = clave, value = valor }]
    secrets          = [for clave, origen in merge(local.de_secreto, local.de_terceros) : { name = clave, valueFrom = origen }]
    logConfiguration = local.registros["api"]
  }

  contenedor_web = {
    name         = "web"
    image        = "${aws_ecr_repository.imagen["web"].repository_url}:inicial"
    essential    = true
    portMappings = [{ name = "web", containerPort = 3000, protocol = "tcp" }]
    environment = [
      { name = "API_URL", value = "http://api:3001" },
      { name = "SALTOS_PROXY", value = "2" },
      { name = "DOMINIO_CORPORATIVO", value = var.dominio_corporativo },
      { name = "URL_PUBLICA", value = local.url_publica },
    ]
    logConfiguration = local.registros["web"]
  }

  contenedor_migraciones = {
    name             = "migraciones"
    image            = "${aws_ecr_repository.imagen["migraciones"].repository_url}:inicial"
    essential        = true
    secrets          = [{ name = "DATABASE_URL", valueFrom = "${local.secreto}:DATABASE_URL_MIGRACIONES::" }]
    logConfiguration = local.registros["migraciones"]
  }
}

resource "aws_cloudwatch_log_group" "servicio" {
  for_each          = toset(local.imagenes)
  name              = "/ecs/${local.nombre}/${each.key}"
  retention_in_days = 30
}

resource "aws_ecs_task_definition" "api" {
  family                   = "${local.nombre}-api"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = var.tamano.cpu_api
  memory                   = var.tamano.memoria_api
  execution_role_arn       = aws_iam_role.ejecucion.arn
  task_role_arn            = aws_iam_role.tarea.arn
  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "ARM64"
  }
  container_definitions = jsonencode([local.contenedor_api])
}

resource "aws_ecs_task_definition" "web" {
  family                   = "${local.nombre}-web"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = var.tamano.cpu_web
  memory                   = var.tamano.memoria_web
  execution_role_arn       = aws_iam_role.ejecucion.arn
  task_role_arn            = aws_iam_role.tarea.arn
  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "ARM64"
  }
  container_definitions = jsonencode([local.contenedor_web])
}

resource "aws_ecs_task_definition" "migraciones" {
  family                   = "${local.nombre}-migraciones"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 256
  memory                   = 512
  execution_role_arn       = aws_iam_role.ejecucion.arn
  task_role_arn            = aws_iam_role.tarea.arn
  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "ARM64"
  }
  container_definitions = jsonencode([local.contenedor_migraciones])
}
