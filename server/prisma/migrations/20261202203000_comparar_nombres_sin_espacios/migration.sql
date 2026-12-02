-- Los nombres de canchas y adicionales se comparan sin espacios: «Cancha 123» y «cancha123» son
-- el mismo nombre. Los guardados antes tenían un espacio entre palabras: se recalculan.
-- Si dos nombres ya guardados quedan iguales, la restricción única detiene la migración sin
-- cambiar nada, para que se renombre uno de ellos antes de volver a aplicarla.
UPDATE "cancha" SET "nombre_normalizado" = replace("nombre_normalizado", ' ', '');
UPDATE "adicional" SET "nombre_normalizado" = replace("nombre_normalizado", ' ', '');
