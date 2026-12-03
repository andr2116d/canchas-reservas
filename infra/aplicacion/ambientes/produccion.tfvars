ambiente = "produccion"
red      = "10.20.0.0/16"
tamano = {
  cpu_api        = 512
  memoria_api    = 1024
  cpu_web        = 512
  memoria_web    = 1024
  clase_base     = "db.t4g.micro"
  dias_respaldos = 7
  proteger_base  = true
}
