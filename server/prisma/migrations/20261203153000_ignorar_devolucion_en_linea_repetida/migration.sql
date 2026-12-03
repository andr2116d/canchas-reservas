-- Una devolución repetida del mismo cobro y motivo la resuelve su índice único (dos instancias a la
-- vez la ignoran con ON CONFLICT): el tope suma solo las de otros motivos.
CREATE OR REPLACE FUNCTION exigir_devolucion_de_un_cobro_aprobado() RETURNS trigger AS $$
DECLARE
  cobrado DECIMAL(14, 2);
BEGIN
  SELECT monto INTO cobrado FROM "intento_de_pago"
    WHERE id = NEW."intento_de_pago_id" AND estado = 'aprobado';
  IF cobrado IS NULL OR NEW."monto" + COALESCE((
    SELECT SUM(monto) FROM "devolucion_en_linea"
    WHERE "intento_de_pago_id" = NEW."intento_de_pago_id" AND estado <> 'fallida'
      AND motivo <> NEW."motivo"
  ), 0) > cobrado THEN
    RAISE EXCEPTION 'La devolución pasa de lo cobrado.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
