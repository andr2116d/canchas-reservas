import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';

interface ReglasDelTexto {
  /** Cómo se nombra en los mensajes, con su artículo: «la razón social». */
  nombre: string;
  minimo: number;
  maximo: number;
  /** Los caracteres que puede tener, además de letras, números y espacios. */
  signos: string;
}

const LETRA = /\p{L}/u;

/**
 * Lee un texto del local: sin espacios de más, con largo acotado, con alguna letra y solo
 * con los signos permitidos. Así no entran marcas, comillas ni otros caracteres de código.
 */
export function leerTextoDelLocal(
  texto: string,
  reglas: ReglasDelTexto,
): string {
  const limpio = texto.trim().replace(/\s+/g, ' ');
  const { nombre, minimo, maximo, signos } = reglas;
  if (limpio === '') throw new ValorInvalidoError(`Ingresa ${nombre}.`);
  if (limpio.length < minimo) {
    throw new ValorInvalidoError(
      `${mayuscula(nombre)} debe tener al menos ${minimo} caracteres.`,
    );
  }
  if (limpio.length > maximo) {
    throw new ValorInvalidoError(
      `${mayuscula(nombre)} no puede tener más de ${maximo} caracteres.`,
    );
  }
  if (!LETRA.test(limpio))
    throw new ValorInvalidoError(`${mayuscula(nombre)} debe tener letras.`);
  const permitidos = new RegExp(`^[\\p{L}\\p{M}0-9 ${escapar(signos)}]+$`, 'u');
  if (!permitidos.test(limpio)) {
    throw new ValorInvalidoError(
      `${mayuscula(nombre)} tiene caracteres no permitidos.`,
    );
  }
  return limpio;
}

const mayuscula = (texto: string) =>
  texto.charAt(0).toUpperCase() + texto.slice(1);
const escapar = (signos: string) => signos.replace(/[\\\]^-]/g, '\\$&');
