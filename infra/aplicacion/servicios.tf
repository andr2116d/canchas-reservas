# Clúster y servicios. La web llega a la API por Service Connect, como http://api:3001.
resource "aws_ecs_cluster" "principal" {
  name = local.nombre
}

resource "aws_service_discovery_http_namespace" "principal" {
  name = local.nombre
}

locals {
  red_de_tareas = {
    subnets          = aws_subnet.publicas[*].id
    security_groups  = [aws_security_group.servicios.id]
    assign_public_ip = true
  }
}

resource "aws_ecs_service" "api" {
  name                              = "api"
  cluster                           = aws_ecs_cluster.principal.id
  task_definition                   = aws_ecs_task_definition.api.arn
  desired_count                     = 1
  launch_type                       = "FARGATE"
  health_check_grace_period_seconds = 60
  network_configuration {
    subnets          = local.red_de_tareas.subnets
    security_groups  = local.red_de_tareas.security_groups
    assign_public_ip = true
  }
  load_balancer {
    target_group_arn = aws_lb_target_group.api.arn
    container_name   = "api"
    container_port   = 3001
  }
  service_connect_configuration {
    enabled   = true
    namespace = aws_service_discovery_http_namespace.principal.arn
    service {
      port_name      = "api"
      discovery_name = "api"
      client_alias {
        port     = 3001
        dns_name = "api"
      }
    }
  }
  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }
  # Cada despliegue registra una revisión nueva: Terraform no la devuelve a la anterior.
  lifecycle { ignore_changes = [task_definition] }
  depends_on = [aws_lb_listener_rule.api]
}

resource "aws_ecs_service" "web" {
  name                              = "web"
  cluster                           = aws_ecs_cluster.principal.id
  task_definition                   = aws_ecs_task_definition.web.arn
  desired_count                     = 1
  launch_type                       = "FARGATE"
  health_check_grace_period_seconds = 60
  network_configuration {
    subnets          = local.red_de_tareas.subnets
    security_groups  = local.red_de_tareas.security_groups
    assign_public_ip = true
  }
  load_balancer {
    target_group_arn = aws_lb_target_group.web.arn
    container_name   = "web"
    container_port   = 3000
  }
  service_connect_configuration {
    enabled   = true
    namespace = aws_service_discovery_http_namespace.principal.arn
  }
  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }
  lifecycle { ignore_changes = [task_definition] }
  # Las tareas de la web reciben la dirección «api» al arrancar: la API debe existir antes.
  depends_on = [aws_lb_listener.http, aws_ecs_service.api]
}
