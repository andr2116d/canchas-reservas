import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';

export function validarCantidadEntregada(entregadas: number): number {
  if (!Number.isInteger(entregadas) || entregadas < 1 || entregadas > 99)
    throw new ValorInvalidoError('Ingresa una cantidad entera de 1 a 99.');
  return entregadas;
}
