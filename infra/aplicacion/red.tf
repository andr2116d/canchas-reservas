# Red propia en dos zonas. Las tareas de ECS van en subredes públicas con IP pública para
# descargar imágenes y secretos sin un NAT; sus grupos de seguridad solo aceptan tráfico del
# balanceador. El balanceador y la base van en subredes privadas, sin salida a internet.
resource "aws_vpc" "principal" {
  cidr_block           = var.red
  enable_dns_support   = true
  enable_dns_hostnames = true
  tags                 = { Name = local.nombre }
}

resource "aws_internet_gateway" "principal" {
  vpc_id = aws_vpc.principal.id
  tags   = { Name = local.nombre }
}

resource "aws_subnet" "publicas" {
  count                   = 2
  vpc_id                  = aws_vpc.principal.id
  availability_zone       = local.zonas[count.index]
  cidr_block              = cidrsubnet(var.red, 8, count.index)
  map_public_ip_on_launch = true
  tags                    = { Name = "${local.nombre}-publica-${count.index + 1}" }
}

resource "aws_subnet" "privadas" {
  count             = 2
  vpc_id            = aws_vpc.principal.id
  availability_zone = local.zonas[count.index]
  cidr_block        = cidrsubnet(var.red, 8, count.index + 10)
  tags              = { Name = "${local.nombre}-privada-${count.index + 1}" }
}

resource "aws_route_table" "publica" {
  vpc_id = aws_vpc.principal.id
  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.principal.id
  }
  tags = { Name = "${local.nombre}-publica" }
}

resource "aws_route_table_association" "publicas" {
  count          = 2
  subnet_id      = aws_subnet.publicas[count.index].id
  route_table_id = aws_route_table.publica.id
}
