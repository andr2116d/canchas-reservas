-- Una reubicación guardada es la constancia de qué cancha tuvo la reserva y por qué cambió: solo se
-- agregan, igual que las cancelaciones, las devoluciones y los créditos.
CREATE FUNCTION impedir_cambiar_reubicacion_de_reserva() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Una reubicación no se edita ni se borra.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER reubicacion_de_reserva_no_cambia
  BEFORE UPDATE OR DELETE ON "reubicacion_de_reserva"
  FOR EACH ROW EXECUTE FUNCTION impedir_cambiar_reubicacion_de_reserva();
