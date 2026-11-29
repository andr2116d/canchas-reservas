/** Un fijo empieza con 0 y su código de ciudad: Lima es 01; las demás ciudades, tres cifras (Trujillo, 044). */
const esFijo = (numero: string) => numero.startsWith("0");

/** El teléfono para leerlo de un vistazo: «987 654 321» o «(044) 123456». */
export function telefonoLegible(numero: string): string {
  if (!esFijo(numero)) return numero.replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3");
  const codigo = numero.startsWith("01") ? 2 : 3;
  return `(${numero.slice(0, codigo)}) ${numero.slice(codigo)}`;
}

/** Enlace para llamar desde el celular, con el código de Perú y sin el 0 del fijo. */
export function enlaceDeTelefono(numero: string): string {
  return `tel:+51${esFijo(numero) ? numero.slice(1) : numero}`;
}
