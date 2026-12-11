BEGIN;

-- La elección queda guardada en el intento, incluso cuando la confirmación del cobro llega más tarde.
ALTER TABLE intento_de_pago ADD COLUMN boleta_sin_documento BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE intento_de_pago ADD CONSTRAINT intento_de_pago_boleta_sin_documento_check CHECK (
  NOT boleta_sin_documento OR (monto <= 700 AND factura_ruc_cifrado IS NULL)
);

ALTER TABLE comprobante
  ALTER COLUMN adquirente_tipo_de_documento DROP NOT NULL,
  ALTER COLUMN adquirente_numero_cifrado DROP NOT NULL,
  ALTER COLUMN adquirente_nombre_cifrado DROP NOT NULL,
  DROP CONSTRAINT comprobante_adquirente_check;

ALTER TABLE comprobante ADD CONSTRAINT comprobante_adquirente_check CHECK (
  (
    (
      adquirente_tipo_de_documento IS NULL
      AND adquirente_numero_cifrado IS NULL AND adquirente_nombre_cifrado IS NULL
      AND adquirente_direccion_cifrada IS NULL
      AND (tipo = 'nota_de_credito' OR (tipo = 'boleta' AND total <= 700))
    )
    OR (
      adquirente_tipo_de_documento IS NOT NULL AND adquirente_tipo_de_documento IN ('1', '4', '6')
      AND (tipo <> 'factura' OR adquirente_tipo_de_documento = '6')
      AND adquirente_numero_cifrado IS NOT NULL AND adquirente_numero_cifrado LIKE 'v2:%'
      AND adquirente_nombre_cifrado IS NOT NULL AND adquirente_nombre_cifrado LIKE 'v2:%'
      AND (adquirente_direccion_cifrada IS NULL OR adquirente_direccion_cifrada LIKE 'v2:%')
    )
  )
  AND xml_cifrado LIKE 'v2:%' AND (cdr_cifrado IS NULL OR cdr_cifrado LIKE 'v2:%')
);

COMMIT;
