# PostgreSQL 17 cifrado en reposo con KMS, con respaldos cifrados y sin acceso público.
resource "random_password" "base" {
  length  = 32
  special = false
}

resource "aws_db_subnet_group" "base" {
  name       = local.nombre
  subnet_ids = aws_subnet.privadas[*].id
}

resource "aws_db_instance" "base" {
  identifier                 = local.nombre
  engine                     = "postgres"
  engine_version             = "17"
  instance_class             = var.tamano.clase_base
  allocated_storage          = 20
  max_allocated_storage      = 100
  storage_type               = "gp3"
  storage_encrypted          = true
  db_name                    = "laprevia"
  username                   = "laprevia"
  password                   = random_password.base.result
  db_subnet_group_name       = aws_db_subnet_group.base.name
  vpc_security_group_ids     = [aws_security_group.base.id]
  publicly_accessible        = false
  backup_retention_period    = var.tamano.dias_respaldos
  deletion_protection        = var.tamano.proteger_base
  skip_final_snapshot        = !var.tamano.proteger_base
  final_snapshot_identifier  = var.tamano.proteger_base ? "${local.nombre}-final" : null
  auto_minor_version_upgrade = true
  copy_tags_to_snapshot      = true
}

locals {
  url_base = "postgresql://laprevia:${random_password.base.result}@${aws_db_instance.base.address}:5432/laprevia"
}
