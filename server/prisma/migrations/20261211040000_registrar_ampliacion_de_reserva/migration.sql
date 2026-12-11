CREATE TABLE ampliacion_de_reserva (
  pago_id integer PRIMARY KEY REFERENCES pago(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  inicio timestamptz(3) NOT NULL,
  fin timestamptz(3) NOT NULL,
  cancha text NOT NULL,
  CONSTRAINT ampliacion_de_reserva_rango_check CHECK (inicio < fin)
);

CREATE FUNCTION proteger_ampliacion_de_reserva() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Las ampliaciones de reserva solo se agregan.';
END;
$$;

CREATE TRIGGER ampliacion_de_reserva_solo_se_agrega
  BEFORE UPDATE OR DELETE ON ampliacion_de_reserva
  FOR EACH ROW EXECUTE FUNCTION proteger_ampliacion_de_reserva();

-- Conserva todas las categorías previas y agrega el tramo y el cobro de cada ampliación.
DO $$
BEGIN
  EXECUTE format($vista$
    CREATE OR REPLACE VIEW historial_de_cambios AS
    SELECT * FROM (%s) historial_anterior
    UNION ALL
    SELECT 'ampliacion-' || p.id, p.registrado_en, p.registrado_por_id, 'RESERVAS',
      'AMPLIACION_DE_RESERVA', 'Reserva ' || r.codigo, NULL,
      jsonb_build_object('cancha', a.cancha, 'inicio', a.inicio, 'fin', a.fin, 'monto', p.monto::text),
      true
    FROM ampliacion_de_reserva a
    JOIN pago p ON p.id = a.pago_id
    JOIN reserva r ON r.id = p.reserva_id
  $vista$, rtrim(pg_get_viewdef('historial_de_cambios'::regclass), E';\n '));
END;
$$;
