CREATE TABLE vinculacion_de_reservas (
  cuenta_id INTEGER PRIMARY KEY REFERENCES usuario(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  invitado_id INTEGER REFERENCES usuario(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  autorizada_por_id INTEGER REFERENCES usuario(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  clave_de_recepcion_hash TEXT,
  pedido_vence_en TIMESTAMPTZ(3),
  autorizada_en TIMESTAMPTZ(3),
  vinculada_en TIMESTAMPTZ(3),
  celular_confirmado TEXT,
  correo_confirmado TEXT,
  codigo_hash TEXT,
  canal_del_codigo TEXT,
  codigo_vence_en TIMESTAMPTZ(3),
  intentos SMALLINT NOT NULL DEFAULT 0,
  envios SMALLINT NOT NULL DEFAULT 0,
  ultimo_envio_en TIMESTAMPTZ(3),
  creado_en TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT vinculacion_de_reservas_personas_distintas_chk CHECK (cuenta_id <> invitado_id),
  CONSTRAINT vinculacion_de_reservas_autorizada_chk CHECK (
    (autorizada_en IS NULL AND autorizada_por_id IS NULL AND invitado_id IS NULL AND vinculada_en IS NULL)
    OR (autorizada_en IS NOT NULL AND autorizada_por_id IS NOT NULL AND invitado_id IS NOT NULL)
  ),
  CONSTRAINT vinculacion_de_reservas_codigo_chk CHECK (
    (codigo_hash IS NULL) = (codigo_vence_en IS NULL)
    AND (codigo_hash IS NULL) = (canal_del_codigo IS NULL)
    AND (codigo_hash IS NULL OR (vinculada_en IS NULL AND autorizada_en IS NOT NULL
      AND canal_del_codigo IN ('WHATSAPP', 'CORREO')))
  ),
  CONSTRAINT vinculacion_de_reservas_intentos_chk CHECK (intentos BETWEEN 0 AND 5 AND envios BETWEEN 0 AND 4)
);

CREATE UNIQUE INDEX vinculacion_de_reservas_invitado_id_key ON vinculacion_de_reservas (invitado_id);
CREATE UNIQUE INDEX vinculacion_de_reservas_clave_de_recepcion_hash_key ON vinculacion_de_reservas (clave_de_recepcion_hash);

-- Recarga el historial de la cuenta que acaba de vincular, sin notificar a otras cuentas.
CREATE FUNCTION anunciar_vinculacion_de_reservas() RETURNS trigger AS $$
BEGIN
  PERFORM pg_notify('reservas_del_titular', NEW.cuenta_id::text);
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER vinculacion_se_anuncia_a_la_cuenta
  AFTER UPDATE OF vinculada_en ON vinculacion_de_reservas
  FOR EACH ROW
  WHEN (OLD.vinculada_en IS NULL AND NEW.vinculada_en IS NOT NULL)
  EXECUTE FUNCTION anunciar_vinculacion_de_reservas();
