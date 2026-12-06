// Partículas de los nombres y apellidos que van en minúscula salvo al inicio: «Pérez de la Cruz».
const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y']);

/** Mayúscula al inicio y después de un guion o un apóstrofo: «garcía-pérez» es «García-Pérez». */
function conMayusculas(palabra: string): string {
  return palabra.replace(
    /(^|[-'])(\p{L})/gu,
    (_, borde: string, letra: string) =>
      `${borde}${letra.toLocaleUpperCase('es')}`,
  );
}

/**
 * Nombres o apellidos como se escriben: los registros de identidad los dan en mayúsculas
 * («MARIA DEL CARMEN» es «Maria del Carmen»). No agrega tildes que no vienen.
 */
export function nombreLegible(texto: string): string {
  return texto
    .trim()
    .split(/\s+/)
    .map((palabra, posicion) => {
      const minuscula = palabra.toLocaleLowerCase('es');
      return posicion > 0 && PARTICULAS.has(minuscula)
        ? minuscula
        : conMayusculas(minuscula);
    })
    .join(' ');
}
