BEGIN;

CREATE TABLE solicitud_de_reserva_invitada (
  id UUID PRIMARY KEY,
  correo_cifrado TEXT NOT NULL CHECK (correo_cifrado LIKE 'v2:%'),
  correo_hash TEXT NOT NULL,
  codigo_hash TEXT NOT NULL,
  intentos SMALLINT NOT NULL DEFAULT 0 CHECK (intentos BETWEEN 0 AND 6),
  creada_en TIMESTAMPTZ(3) NOT NULL,
  vence_en TIMESTAMPTZ(3) NOT NULL CHECK (vence_en > creada_en),
  acceso_hash TEXT UNIQUE,
  reserva_id INTEGER UNIQUE REFERENCES reserva(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  cuenta_vinculada_id INTEGER REFERENCES usuario(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  vinculada_en TIMESTAMPTZ(3),
  CHECK (reserva_id IS NULL OR acceso_hash IS NOT NULL),
  CHECK ((cuenta_vinculada_id IS NULL AND vinculada_en IS NULL) OR
         (reserva_id IS NOT NULL AND cuenta_vinculada_id IS NOT NULL AND vinculada_en IS NOT NULL))
);
CREATE INDEX solicitud_de_reserva_invitada_correo_hash_creada_en_idx
  ON solicitud_de_reserva_invitada (correo_hash, creada_en);
CREATE INDEX solicitud_de_reserva_invitada_cuenta_vinculada_id_idx
  ON solicitud_de_reserva_invitada (cuenta_vinculada_id);
CREATE INDEX solicitud_de_reserva_invitada_vence_en_idx
  ON solicitud_de_reserva_invitada (vence_en);

-- El documento para la boleta identificada de una reserva sin cuenta va cifrado atado a su columna.
ALTER TABLE intento_de_pago ADD COLUMN documento_de_boleta_cifrado TEXT;
ALTER TABLE intento_de_pago ADD CONSTRAINT intento_de_pago_documento_de_boleta_check CHECK (
  documento_de_boleta_cifrado IS NULL OR
  (documento_de_boleta_cifrado LIKE 'v2:%' AND NOT boleta_sin_documento AND factura_ruc_cifrado IS NULL)
);

COMMIT;
