BEGIN;

DROP INDEX usuario_documento_hash_rol_key;
DROP INDEX usuario_correo_hash_key;

-- Los datos anotados en recepción no ocupan las credenciales de una cuenta.
CREATE UNIQUE INDEX usuario_documento_hash_rol_key
  ON usuario (documento_hash, rol) WHERE contrasena_hash IS NOT NULL;
CREATE UNIQUE INDEX usuario_correo_hash_key
  ON usuario (correo_hash) WHERE contrasena_hash IS NOT NULL;

-- Recepción conserva un solo registro sin cuenta por documento.
CREATE UNIQUE INDEX usuario_documento_sin_cuenta_key
  ON usuario (documento_hash) WHERE rol = 'jugador' AND contrasena_hash IS NULL;
CREATE INDEX usuario_documento_hash_rol_idx ON usuario (documento_hash, rol);

COMMIT;
