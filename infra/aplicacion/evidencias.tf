# Depósito S3 privado y cifrado para las capturas de pagos con billetera digital en recepción.
resource "aws_s3_bucket" "evidencias" {
  bucket = "${local.nombre}-evidencias-${data.aws_caller_identity.cuenta.account_id}"
}

resource "aws_s3_bucket_public_access_block" "evidencias" {
  bucket                  = aws_s3_bucket.evidencias.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_versioning" "evidencias" {
  bucket = aws_s3_bucket.evidencias.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "evidencias" {
  bucket = aws_s3_bucket.evidencias.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
    bucket_key_enabled = true
  }
}

# Solo se admite tráfico cifrado (HTTPS) hacia el depósito.
resource "aws_s3_bucket_policy" "evidencias_solo_https" {
  bucket = aws_s3_bucket.evidencias.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Sid       = "SoloHttps"
      Effect    = "Deny"
      Principal = "*"
      Action    = "s3:*"
      Resource = [
        aws_s3_bucket.evidencias.arn,
        "${aws_s3_bucket.evidencias.arn}/*",
      ]
      Condition = {
        Bool = {
          "aws:SecureTransport" = "false"
        }
      }
    }]
  })
}
