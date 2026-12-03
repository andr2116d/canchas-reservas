import type { Cifrador } from '../../aplicacion/cifrador.port';

/** Columnas que bastan para escribir el nombre de quien hizo un cambio. */
export const COLUMNAS_DEL_AUTOR = {
  nombresCifrado: true,
  apellidosCifrado: true,
} as const;

/** Nombres y apellidos descifrados, como «Valeria León Paredes». */
export function nombreDelAutor(
  cifrador: Pick<Cifrador, 'descifrar'>,
  autor: { nombresCifrado: string; apellidosCifrado: string },
): string {
  return [autor.nombresCifrado, autor.apellidosCifrado]
    .map((valor) => cifrador.descifrar(valor))
    .join(' ');
}

/** Columnas que bastan para nombrar a un cliente y llamarlo. */
export const COLUMNAS_DEL_CLIENTE = {
  ...COLUMNAS_DEL_AUTOR,
  celularCifrado: true,
} as const;

/** El nombre y el celular descifrados de un cliente; sin celular, `null`. */
export function clienteDescifrado(
  cifrador: Pick<Cifrador, 'descifrar'>,
  cliente: {
    nombresCifrado: string;
    apellidosCifrado: string;
    celularCifrado: string | null;
  },
): { nombre: string; celular: string | null } {
  return {
    nombre: nombreDelAutor(cifrador, cliente),
    celular: cliente.celularCifrado
      ? cifrador.descifrar(cliente.celularCifrado)
      : null,
  };
}
