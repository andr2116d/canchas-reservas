-- Se emite por los cobros de recepción registrados con esta funcionalidad.
ALTER TABLE pago ADD COLUMN emitir_comprobante boolean NOT NULL DEFAULT false;

-- Cada devolución puede modificar varios comprobantes, con una nota por referencia.
DROP INDEX comprobante_devolucion_entregada_id_key;
DROP INDEX comprobante_devolucion_de_recorte_id_key;

CREATE UNIQUE INDEX comprobante_entregada_referencia_key
  ON comprobante (devolucion_entregada_id, referencia_id);
CREATE UNIQUE INDEX comprobante_recorte_referencia_key
  ON comprobante (devolucion_de_recorte_id, referencia_id);
