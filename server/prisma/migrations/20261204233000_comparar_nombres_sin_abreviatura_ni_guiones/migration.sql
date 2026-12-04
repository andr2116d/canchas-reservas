-- El número escrito con o sin abreviatura es el mismo: «Cancha N1», «Cancha N.º 1», «Cancha Nro. 1»,
-- «Cancha #1» y «Cancha 1». El guion y el guion bajo separan como un espacio: «Cancha-1» también.
-- Que la «n» vaya suelta no se ve en el nombre ya normalizado, así que todos se recalculan desde
-- el nombre con los mismos pasos del server: minúsculas, sin tildes (salvo la ñ), sin la
-- abreviatura de número, sin espacios ni guiones y sin ceros a la izquierda.
-- Si dos nombres ya guardados quedan iguales, la restricción única detiene la migración sin
-- cambiar nada, para que se renombre uno de ellos antes de volver a aplicarla.
UPDATE "cancha" SET "nombre_normalizado" =
  regexp_replace(regexp_replace(regexp_replace(regexp_replace(
    translate(lower("nombre"), 'áàâäãåéèêëíìîïóòôöõúùûüýÿç', 'aaaaaaeeeeiiiiooooouuuuyyc'),
    '(^|[^a-z0-9ñºª])(n|no|nro|num|numero)[[:space:].º°]*(?=[0-9])', '\1', 'g'),
    '#[[:space:]]*(?=[0-9])', '', 'g'),
    '[[:space:]_-]+', '', 'g'),
    '(^|[^0-9])0+([0-9])', '\1\2', 'g');

UPDATE "adicional" SET "nombre_normalizado" =
  regexp_replace(regexp_replace(regexp_replace(regexp_replace(
    translate(lower("nombre"), 'áàâäãåéèêëíìîïóòôöõúùûüýÿç', 'aaaaaaeeeeiiiiooooouuuuyyc'),
    '(^|[^a-z0-9ñºª])(n|no|nro|num|numero)[[:space:].º°]*(?=[0-9])', '\1', 'g'),
    '#[[:space:]]*(?=[0-9])', '', 'g'),
    '[[:space:]_-]+', '', 'g'),
    '(^|[^0-9])0+([0-9])', '\1\2', 'g');
