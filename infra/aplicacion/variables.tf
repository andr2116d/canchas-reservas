variable "ambiente" {
  description = "pruebas (se despliega desde dev) o produccion (desde main)."
  type        = string
  validation {
    condition     = contains(["pruebas", "produccion"], var.ambiente)
    error_message = "El ambiente es pruebas o produccion."
  }
}

variable "region" {
  type    = string
  default = "us-east-1"
}

variable "red" {
  description = "Rango de direcciones de la red del ambiente."
  type        = string
}

variable "correo_remitente" {
  description = "Correo desde el que salen los mensajes."
  type        = string
  default     = "no-responder@laprevia.pe"
}

variable "verificar_remitente" {
  description = "Pide a SES verificar el remitente: AWS le envía un enlace. Solo con un buzón real."
  type        = bool
  default     = false
}

variable "dominio_corporativo" {
  description = "Dominio del correo del personal."
  type        = string
  default     = "laprevia.pe"
}

variable "sujeto_github" {
  description = "Inicio del «sub» de los tokens de GitHub: el repo usa el formato inmutable, con los ids de la cuenta y del repositorio."
  type        = string
  default     = "repo:andr2116d@168318341/canchas-reservas@1418390797"
}

variable "tamano" {
  description = "CPU y memoria de cada servicio y clase de la base."
  type = object({
    cpu_api        = number
    memoria_api    = number
    cpu_web        = number
    memoria_web    = number
    clase_base     = string
    dias_respaldos = number
    proteger_base  = bool
  })
}
