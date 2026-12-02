-- «N.º», «Nº», «N°», «No» y «No.» antes de una cifra son la misma abreviatura de número:
-- «Cancha N.º 2» y «Cancha No 2» son el mismo nombre. Se recalculan los nombres guardados.
-- Si dos nombres ya guardados quedan iguales, la restricción única detiene la migración sin
-- cambiar nada, para que se renombre uno de ellos antes de volver a aplicarla.
UPDATE "cancha"
SET "nombre_normalizado" = regexp_replace("nombre_normalizado", 'n(\.?[º°]|o\.?)(?=[0-9])', 'nº', 'g');
UPDATE "adicional"
SET "nombre_normalizado" = regexp_replace("nombre_normalizado", 'n(\.?[º°]|o\.?)(?=[0-9])', 'nº', 'g');
