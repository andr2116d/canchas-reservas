# CloudFront da HTTPS con su propio certificado mientras no haya dominio: las cookies de sesión
# son Secure. No guarda en caché nada dinámico y pasa al balanceador las cabeceras, las cookies
# y el WebSocket del tiempo real.
#
# Llega al balanceador interno por un VPC origin: el tramo va por la red privada de AWS, sin
# pasar por internet. Va por HTTP porque un certificado para el balanceador exige un dominio
# propio; con dominio, se emite en ACM y el VPC origin pasa a https-only.
resource "aws_cloudfront_vpc_origin" "balanceador" {
  vpc_origin_endpoint_config {
    name                   = local.nombre
    arn                    = aws_lb.principal.arn
    http_port              = 80
    https_port             = 443
    origin_protocol_policy = "http-only"
    origin_ssl_protocols {
      items    = ["TLSv1.2"]
      quantity = 1
    }
  }
}
locals {
  sin_cache        = "4135ea2d-6df8-44a3-9df3-4b5a84be39ad" # Managed-CachingDisabled
  cache_optimizado = "658327ea-f89d-4fab-a63d-7e88639e58f6" # Managed-CachingOptimized
  todo_el_pedido   = "216adef6-5c7f-47e4-b989-5492eafa07d3" # Managed-AllViewer
}

resource "aws_cloudfront_distribution" "principal" {
  enabled         = true
  comment         = local.nombre
  price_class     = "PriceClass_All" # incluye los nodos de Sudamérica
  http_version    = "http2and3"
  is_ipv6_enabled = true

  origin {
    origin_id   = "balanceador"
    domain_name = aws_lb.principal.dns_name
    vpc_origin_config {
      vpc_origin_id       = aws_cloudfront_vpc_origin.balanceador.id
      origin_read_timeout = 60
    }
  }

  default_cache_behavior {
    target_origin_id         = "balanceador"
    viewer_protocol_policy   = "redirect-to-https"
    allowed_methods          = ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"]
    cached_methods           = ["GET", "HEAD"]
    cache_policy_id          = local.sin_cache
    origin_request_policy_id = local.todo_el_pedido
    compress                 = true
  }

  # Los archivos de Next con huella en el nombre no cambian nunca: se guardan en caché.
  ordered_cache_behavior {
    path_pattern           = "/_next/static/*"
    target_origin_id       = "balanceador"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD"]
    cached_methods         = ["GET", "HEAD"]
    cache_policy_id        = local.cache_optimizado
    compress               = true
  }

  restrictions {
    geo_restriction { restriction_type = "none" }
  }

  viewer_certificate {
    cloudfront_default_certificate = true
  }
}

locals {
  url_publica = "https://${aws_cloudfront_distribution.principal.domain_name}"
}
