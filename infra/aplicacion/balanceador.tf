# Balanceador: /api/* (con WebSocket) a la API y todo lo demás a la web. Es interno: no tiene
# dirección en internet y solo CloudFront llega a él, por su VPC origin (cloudfront.tf).
resource "aws_lb" "principal" {
  name                       = local.nombre
  internal                   = true
  load_balancer_type         = "application"
  security_groups            = [aws_security_group.balanceador.id]
  subnets                    = aws_subnet.privadas[*].id
  drop_invalid_header_fields = true
}

resource "aws_lb_target_group" "web" {
  name                 = "${local.nombre}-web"
  port                 = 3000
  protocol             = "HTTP"
  target_type          = "ip"
  vpc_id               = aws_vpc.principal.id
  deregistration_delay = 30
  health_check {
    # Next la sirve sin consultar la API: si la API cae, la web no se da por caída.
    path    = "/favicon.ico"
    matcher = "200"
  }
}

resource "aws_lb_target_group" "api" {
  name                 = "${local.nombre}-api"
  port                 = 3001
  protocol             = "HTTP"
  target_type          = "ip"
  vpc_id               = aws_vpc.principal.id
  deregistration_delay = 30
  health_check {
    path    = "/api/salud"
    matcher = "200"
  }
  # socket.io empieza por sondeo HTTP: cada visitante debe seguir en la misma tarea.
  stickiness {
    type    = "lb_cookie"
    enabled = true
  }
}

resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.principal.arn
  port              = 80
  protocol          = "HTTP"
  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.web.arn
  }
}

resource "aws_lb_listener_rule" "api" {
  listener_arn = aws_lb_listener.http.arn
  priority     = 10
  condition {
    path_pattern { values = ["/api/*"] }
  }
  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.api.arn
  }
}
