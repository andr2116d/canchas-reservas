import { Correo } from '../../../compartido/dominio/correo.value-object';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';

// La pasarela (Culqi) acepta correos de hasta 50 caracteres en sus tokens y cargos.
export const LARGO_MAXIMO_DEL_CORREO_DEL_PAGO = 50;

/** Un correo indicado solo para el pago: válido y que la pasarela acepte. */
export function correoIndicadoParaElPago(indicado: string): string {
  const { direccion } = Correo.crear(indicado);
  if (direccion.length > LARGO_MAXIMO_DEL_CORREO_DEL_PAGO)
    throw new ValorInvalidoError(
      `Ingresa un correo de hasta ${LARGO_MAXIMO_DEL_CORREO_DEL_PAGO} caracteres: la pasarela no acepta uno más largo.`,
    );
  return direccion;
}

/** El correo con que se paga: el indicado o, si la pasarela lo acepta, el de la cuenta. */
export function correoDelPago(deLaCuenta: string, indicado?: string): string {
  if (indicado?.trim()) return correoIndicadoParaElPago(indicado);
  if (deLaCuenta.length <= LARGO_MAXIMO_DEL_CORREO_DEL_PAGO) return deLaCuenta;
  throw new ValorInvalidoError(
    `El correo de la cuenta tiene más de ${LARGO_MAXIMO_DEL_CORREO_DEL_PAGO} caracteres y la pasarela no lo acepta. Ingresa otro para este pago.`,
  );
}
