import type { Cifrador } from '../../../../compartido/aplicacion/cifrador.port';
import type { Prisma } from '../../../../generated/prisma/client';
import {
  DatosDelLocal,
  type CampoDelLocal,
} from '../../dominio/datos-del-local';

type FilaCifrada = Pick<
  Prisma.DatosDelLocalUncheckedCreateInput,
  | 'razonSocialCifrada'
  | 'rucCifrado'
  | 'direccionCifrada'
  | 'distrito'
  | 'celularCifrado'
  | 'fijoCifrado'
  | 'correoCifrado'
>;

// Cada columna cifrada con su propio contexto: un valor copiado a otra columna no se descifra.
const contexto = (columna: string) => `datos_del_local.${columna}`;

/** Cifra cada dato del local atado a su columna; los teléfonos que no hay quedan nulos. */
export function cifrarDatos(
  cifrador: Cifrador,
  datos: DatosDelLocal,
): FilaCifrada {
  const plano = datos.plano();
  const opcional = (valor: string | null, columna: string) =>
    valor === null ? null : cifrador.cifrar(valor, contexto(columna));
  return {
    razonSocialCifrada: cifrador.cifrar(
      plano.razonSocial,
      contexto('razon_social_cifrada'),
    ),
    rucCifrado: cifrador.cifrar(plano.ruc, contexto('ruc_cifrado')),
    direccionCifrada: cifrador.cifrar(
      plano.direccion,
      contexto('direccion_cifrada'),
    ),
    distrito: plano.distrito,
    celularCifrado: opcional(plano.celular, 'celular_cifrado'),
    fijoCifrado: opcional(plano.fijo, 'fijo_cifrado'),
    correoCifrado: cifrador.cifrar(plano.correo, contexto('correo_cifrado')),
  };
}

/** Descifra una fila; si algún valor fue alterado o movido de columna, falla. */
export function descifrarDatos(
  cifrador: Cifrador,
  fila: Required<FilaCifrada>,
): DatosDelLocal {
  const opcional = (valor: string | null | undefined, columna: string) =>
    valor ? cifrador.descifrar(valor, contexto(columna)) : null;
  return DatosDelLocal.restaurar({
    razonSocial: cifrador.descifrar(
      fila.razonSocialCifrada,
      contexto('razon_social_cifrada'),
    ),
    ruc: cifrador.descifrar(fila.rucCifrado, contexto('ruc_cifrado')),
    direccion: cifrador.descifrar(
      fila.direccionCifrada,
      contexto('direccion_cifrada'),
    ),
    distrito: fila.distrito,
    celular: opcional(fila.celularCifrado, 'celular_cifrado'),
    fijo: opcional(fila.fijoCifrado, 'fijo_cifrado'),
    correo: cifrador.descifrar(fila.correoCifrado, contexto('correo_cifrado')),
  });
}

