-- Un solo aviso del plazo de cada hoja por cuenta, aunque la tarea lo revise cada hora en varias instancias.
CREATE UNIQUE INDEX aviso_plazo_de_hoja_key ON aviso (destinatario_id, tipo, referencia)
  WHERE tipo IN ('reclamo_por_vencer', 'reclamo_vencido');
