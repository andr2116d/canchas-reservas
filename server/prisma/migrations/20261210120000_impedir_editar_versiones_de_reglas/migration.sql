-- Cada guardado de una regla del local es una versión: las anteriores se conservan para el
-- historial y las reservas que apuntan a ellas. Ninguna se edita ni se borra.
CREATE FUNCTION impedir_cambiar_versiones_de_reglas() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Las versiones de las reglas del local no se editan ni se borran.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tarifa_de_cancha_solo_se_agregan
  BEFORE UPDATE OR DELETE ON "tarifa_de_cancha"
  FOR EACH ROW EXECUTE FUNCTION impedir_cambiar_versiones_de_reglas();

CREATE TRIGGER horario_de_atencion_solo_se_agregan
  BEFORE UPDATE OR DELETE ON "horario_de_atencion"
  FOR EACH ROW EXECUTE FUNCTION impedir_cambiar_versiones_de_reglas();

CREATE TRIGGER regla_de_cancelacion_solo_se_agregan
  BEFORE UPDATE OR DELETE ON "regla_de_cancelacion"
  FOR EACH ROW EXECUTE FUNCTION impedir_cambiar_versiones_de_reglas();

CREATE TRIGGER adelanto_minimo_solo_se_agregan
  BEFORE UPDATE OR DELETE ON "adelanto_minimo"
  FOR EACH ROW EXECUTE FUNCTION impedir_cambiar_versiones_de_reglas();

CREATE TRIGGER plazo_de_pago_solo_se_agregan
  BEFORE UPDATE OR DELETE ON "plazo_de_pago"
  FOR EACH ROW EXECUTE FUNCTION impedir_cambiar_versiones_de_reglas();

CREATE TRIGGER ventana_de_llegada_solo_se_agregan
  BEFORE UPDATE OR DELETE ON "ventana_de_llegada"
  FOR EACH ROW EXECUTE FUNCTION impedir_cambiar_versiones_de_reglas();
