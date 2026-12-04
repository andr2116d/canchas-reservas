terraform {
  required_version = ">= 1.10"
  required_providers {
    aws    = { source = "hashicorp/aws", version = "~> 6.0" }
    random = { source = "hashicorp/random", version = "~> 3.6" }
    tls    = { source = "hashicorp/tls", version = "~> 4.0" }
  }
  # El bucket y la clave de cada ambiente van en ambientes/<ambiente>.backend.hcl.
  backend "s3" {
    use_lockfile = true
    encrypt      = true
  }
}

provider "aws" {
  region = var.region
  default_tags {
    tags = { Proyecto = "la-previa", Ambiente = var.ambiente }
  }
}

data "aws_caller_identity" "cuenta" {}
data "aws_availability_zones" "disponibles" { state = "available" }

locals {
  nombre = "la-previa-${var.ambiente}"
  zonas  = slice(data.aws_availability_zones.disponibles.names, 0, 2)
}
