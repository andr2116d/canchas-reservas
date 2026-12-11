BEGIN;

-- Una reserva web sin cuenta no exige documento al separar; las cuentas con contraseña siguen exigiéndolo.
ALTER TABLE usuario DROP CONSTRAINT usuario_datos_jugador_check;
ALTER TABLE usuario ADD CONSTRAINT usuario_datos_jugador_check CHECK (
  rol <> 'jugador' OR (
    fecha_nacimiento_cifrada IS NOT NULL
    AND celular_cifrado IS NOT NULL
    AND (
      (
        tipo_documento IS NOT NULL
        AND numero_documento_cifrado IS NOT NULL
        AND documento_hash IS NOT NULL
      )
      OR (
        contrasena_hash IS NULL
        AND tipo_documento IS NULL
        AND numero_documento_cifrado IS NULL
        AND documento_hash IS NULL
      )
    )
  )
);

COMMIT;
