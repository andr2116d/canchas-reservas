/** El signo de grados se ve igual que el º de «N.º»: se guarda como º para no tener dos nombres iguales a la vista. */
export function gradosComoOrdinal(texto: string): string {
  return texto.replace(/°/g, 'º');
}

/** Los signos del texto que no cumplen `unSigno`, sin repetir y en orden de aparición: «<», «>» ni «/». */
export function signosNoPermitidos(texto: string, unSigno: RegExp): string {
  const signos = [...new Set(texto)]
    .filter((signo) => !unSigno.test(signo))
    .map((signo) => `«${signo}»`);
  return signos.length === 1
    ? signos[0]
    : `${signos.slice(0, -1).join(', ')} ni ${signos.at(-1)}`;
}
