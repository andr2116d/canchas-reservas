// «N.º», «Nº», «N°», «No» y «No.» antes de una cifra: todas son la abreviatura de número.
const ABREVIATURA_DE_NUMERO = /n(?:\.?[º°]|o\.?)(?=\d)/g;
// Los ceros al inicio de un número no lo cambian: «01» y «001» son 1. Un «0» solo se queda.
const CEROS_A_LA_IZQUIERDA = /(?<!\d)0+(?=\d)/g;

/**
 * Forma de comparar nombres, igual que el server: sin mayúsculas, tildes ni espacios, número
 * escrito de una sola forma y sin ceros a la izquierda. La ñ es otra letra.
 */
export function normalizarNombre(nombre: string): string {
  return nombre
    .replace(/\s+/g, "")
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/n\u0303/g, "ñ")
    .replace(/\p{Diacritic}/gu, "")
    .replace(ABREVIATURA_DE_NUMERO, "nº")
    .replace(CEROS_A_LA_IZQUIERDA, "");
}

/** Los siguientes nombres «Cancha N» libres, para proponerlos en el alta. */
export function nombresSugeridos(
  existentes: string[],
  cantidad: number,
): string[] {
  const usados = new Set(existentes.map(normalizarNombre));
  const libres: string[] = [];
  for (let numero = 1; libres.length < cantidad; numero++) {
    const nombre = `Cancha ${numero}`;
    if (!usados.has(normalizarNombre(nombre))) libres.push(nombre);
  }
  return libres;
}
