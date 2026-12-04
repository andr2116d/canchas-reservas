-- La ñ es otra letra: «La Peña» y «La Pena» son nombres distintos. La regla anterior la volvía «n»,
-- así que los nombres que la llevan se recalculan desde el nombre con los mismos pasos del server:
-- sin espacios, en minúscula, sin tildes (salvo la ñ) y con una sola forma de escribir número.
WITH recalculado AS (
  SELECT id, regexp_replace(
    translate(lower(regexp_replace("nombre", '\s', '', 'g')),
      'áàâäãåéèêëíìîïóòôöõúùûüýÿç', 'aaaaaaeeeeiiiiooooouuuuyyc'),
    'n(\.?[º°]|o\.?)(?=[0-9])', 'nº', 'g') AS normalizado
  FROM "cancha" WHERE "nombre" ~ '[ñÑ]'
)
UPDATE "cancha" c SET "nombre_normalizado" = r.normalizado FROM recalculado r WHERE c.id = r.id;

WITH recalculado AS (
  SELECT id, regexp_replace(
    translate(lower(regexp_replace("nombre", '\s', '', 'g')),
      'áàâäãåéèêëíìîïóòôöõúùûüýÿç', 'aaaaaaeeeeiiiiooooouuuuyyc'),
    'n(\.?[º°]|o\.?)(?=[0-9])', 'nº', 'g') AS normalizado
  FROM "adicional" WHERE "nombre" ~ '[ñÑ]'
)
UPDATE "adicional" a SET "nombre_normalizado" = r.normalizado FROM recalculado r WHERE a.id = r.id;

-- Los ceros al inicio de un número no lo cambian: «Cancha 01» y «Cancha 1» son el mismo nombre.
-- Si dos nombres ya guardados quedan iguales, la restricción única detiene la migración sin
-- cambiar nada, para que se renombre uno de ellos antes de volver a aplicarla.
UPDATE "cancha"
SET "nombre_normalizado" = regexp_replace("nombre_normalizado", '(^|[^0-9])0+([0-9])', '\1\2', 'g');
UPDATE "adicional"
SET "nombre_normalizado" = regexp_replace("nombre_normalizado", '(^|[^0-9])0+([0-9])', '\1\2', 'g');
