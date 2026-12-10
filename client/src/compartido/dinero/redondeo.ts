// Igual que el server: la moneda más chica en circulación es la de 10 céntimos, y se redondea
// siempre a favor del cliente (lo que se cobra baja, lo que se devuelve sube).
const MONEDA_MAS_CHICA = 10;

/** Los céntimos de un monto escrito en soles, con punto o coma. */
export const aCentimosExactos = (soles: string) => Math.round(Number(soles.trim().replace(",", ".")) * 100);

/** Soles con dos decimales, como «41.70». */
export const enTextoDeSoles = (centimos: number) => (centimos / 100).toFixed(2);

/** A 10 céntimos hacia abajo: así se redondea lo que se cobra. */
export const haciaAbajo = (centimos: number) => centimos - (centimos % MONEDA_MAS_CHICA);

/** A 10 céntimos hacia arriba: así se redondea lo que se devuelve. */
export const haciaArriba = (centimos: number) => {
  const resto = centimos % MONEDA_MAS_CHICA;
  return resto === 0 ? centimos : centimos + MONEDA_MAS_CHICA - resto;
};

/** Lo que vuelve de un adelanto con ese porcentaje: a 10 céntimos hacia arriba, sin pasar del adelanto. */
export function devolucionDelAdelanto(adelanto: string, porcentaje: number): string {
  const centimos = aCentimosExactos(adelanto);
  return enTextoDeSoles(Math.min(centimos, haciaArriba(Math.ceil((centimos * porcentaje) / 100))));
}

/** Adelanto de un total a 10 céntimos hacia abajo (a favor del cliente), igual que el server. */
export function adelantoDeUnTotal(precio: string, porcentaje: number): string {
  const centimos = aCentimosExactos(precio);
  const redondeado = haciaAbajo(Math.floor((centimos * porcentaje) / 100));
  return enTextoDeSoles(Math.min(centimos, Math.max(MONEDA_MAS_CHICA, redondeado)));
}
