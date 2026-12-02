# Quién puede hablar con quién: CloudFront con el balanceador, el balanceador con la web y la
# API, la web con la API, y solo la API y la tarea de migraciones con la base.
data "aws_ec2_managed_prefix_list" "cloudfront" {
  name = "com.amazonaws.global.cloudfront.origin-facing"
}

resource "aws_security_group" "balanceador" {
  name        = "${local.nombre}-balanceador"
  description = "Solo CloudFront llega al balanceador"
  vpc_id      = aws_vpc.principal.id
  ingress {
    description     = "HTTP desde CloudFront"
    from_port       = 80
    to_port         = 80
    protocol        = "tcp"
    prefix_list_ids = [data.aws_ec2_managed_prefix_list.cloudfront.id]
  }
  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = [var.red]
  }
}

resource "aws_security_group" "servicios" {
  name        = "${local.nombre}-servicios"
  description = "Tareas de la web, la API y las migraciones"
  vpc_id      = aws_vpc.principal.id
  ingress {
    description     = "Desde el balanceador"
    from_port       = 3000
    to_port         = 3001
    protocol        = "tcp"
    security_groups = [aws_security_group.balanceador.id]
  }
  ingress {
    description = "Entre la web y la API"
    from_port   = 3001
    to_port     = 3001
    protocol    = "tcp"
    self        = true
  }
  egress {
    description = "Imagenes, secretos, correo y la base"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_security_group" "base" {
  name        = "${local.nombre}-base"
  description = "Solo las tareas llegan a PostgreSQL"
  vpc_id      = aws_vpc.principal.id
  ingress {
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [aws_security_group.servicios.id]
  }
}
