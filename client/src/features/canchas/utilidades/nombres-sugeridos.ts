// «N.º», «Nº», «N°», «No» y «No.» antes de una cifra: todas son la abreviatura de número.
const ABREVIATURA_DE_NUMERO = /n(?:\.?[º°]|o\.?)(?=\d)/g;

/** Forma de comparar nombres, igual que el server: sin mayúsculas, tildes ni espacios, y número escrito de una sola forma. */
export function normalizarNombre(nombre: string): string {
  return nombre
    .replace(/\s+/g, "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("es")
    .replace(ABREVIATURA_DE_NUMERO, "nº");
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
