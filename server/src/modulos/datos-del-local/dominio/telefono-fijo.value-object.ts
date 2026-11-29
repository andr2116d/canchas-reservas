import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';

const DIGITOS = 9;

/** Teléfono fijo peruano con su código de ciudad: 9 dígitos que empiezan con 0 (Trujillo: 044). */
export class TelefonoFijo {
  private constructor(readonly numero: string) {}

  static crear(numero: string): TelefonoFijo {
    const limpio = numero.trim();
    if (limpio === '')
      throw new ValorInvalidoError('Ingresa el teléfono fijo.');
    if (!/^\d+$/.test(limpio)) {
      throw new ValorInvalidoError(
        'El teléfono fijo solo debe contener números.',
      );
    }
    if (!limpio.startsWith('0')) {
      throw new ValorInvalidoError(
        'El teléfono fijo empieza con el código de ciudad: 0.',
      );
    }
    if (limpio.length !== DIGITOS) {
      throw new ValorInvalidoError(
        'El teléfono fijo tiene 9 dígitos con el código de ciudad.',
      );
    }
    return new TelefonoFijo(limpio);
  }
}
