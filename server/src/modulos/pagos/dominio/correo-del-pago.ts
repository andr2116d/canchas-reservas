import { Correo } from '../../../compartido/dominio/correo.value-object';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';

/** Un correo indicado solo para el pago: válido y del largo que acepta la pasarela, si tiene tope. */
export function correoIndicadoParaElPago(
  indicado: string,
  maximo: number | null,
): string {
  const { direccion } = Correo.crear(indicado);
  if (maximo !== null && direccion.length > maximo)
    throw new ValorInvalidoError(
      `Ingresa un correo de hasta ${maximo} caracteres: la pasarela no acepta uno más largo.`,
    );
  return direccion;
}

/** El correo con que se paga: el indicado o, si la pasarela lo acepta, el de la cuenta. */
export function correoDelPago(
  deLaCuenta: string,
  indicado: string | undefined,
  maximo: number | null,
): string {
  if (indicado?.trim()) return correoIndicadoParaElPago(indicado, maximo);
  if (maximo === null || deLaCuenta.length <= maximo) return deLaCuenta;
  throw new ValorInvalidoError(
    `El correo de la cuenta tiene más de ${maximo} caracteres y la pasarela no lo acepta. Ingresa otro para este pago.`,
  );
}
