-- Cada cambio en una reserva, en sus pagos o en la devolución de su material se anuncia en el
-- canal «reservas_del_titular» con el id del titular, para que el server avise solo a esa
-- persona y su pantalla vuelva a pedir sus reservas. El anuncio no lleva más datos.
CREATE FUNCTION anunciar_cambio_al_titular() RETURNS trigger AS $$
DECLARE
  titular INTEGER;
BEGIN
  IF TG_TABLE_NAME = 'reserva' THEN
    titular := NEW.titular_id;
  ELSE
    SELECT r.titular_id INTO titular FROM "reserva" r WHERE r.id = NEW.reserva_id;
  END IF;
  PERFORM pg_notify('reservas_del_titular', titular::text);
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER reserva_se_anuncia_al_titular
  AFTER INSERT OR UPDATE ON "reserva"
  FOR EACH ROW EXECUTE FUNCTION anunciar_cambio_al_titular();

CREATE TRIGGER pago_se_anuncia_al_titular
  AFTER INSERT OR UPDATE ON "pago"
  FOR EACH ROW EXECUTE FUNCTION anunciar_cambio_al_titular();

CREATE TRIGGER devolucion_de_material_se_anuncia_al_titular
  AFTER INSERT OR UPDATE ON "devolucion_de_material"
  FOR EACH ROW EXECUTE FUNCTION anunciar_cambio_al_titular();
