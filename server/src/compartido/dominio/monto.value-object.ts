import { ValorInvalidoError } from './valor-invalido.error';

// Soles con hasta dos decimales; se acepta punto o coma.
const FORMATO = /^(\d+)(?:[.,](\d+))?$/;
const MAXIMO_EN_CENTIMOS = 9_999_999;
// La moneda más chica en circulación es la de 10 céntimos (BCRP retiró las de 1 y 5).
export const MONEDA_MAS_CHICA = 10;

/** Monto en soles, con IGV incluido, guardado en céntimos para no perder precisión. */
export class Monto {
  private constructor(readonly centimos: number) {}

  static crear(texto: string, maximoEnCentimos = MAXIMO_EN_CENTIMOS): Monto {
    const limpio = texto.trim();
    if (limpio === '') throw new ValorInvalidoError('Ingresa el monto.');
    const partes = FORMATO.exec(limpio);
    if (!partes) {
      throw new ValorInvalidoError(
        'Ingresa el monto en soles, por ejemplo 50 o 49.90.',
      );
    }
    const [, soles, decimales = ''] = partes;
    if (decimales.length > 2) {
      throw new ValorInvalidoError('Usa como máximo dos decimales.');
    }
    const centimos = Number(soles) * 100 + Number(decimales.padEnd(2, '0'));
    if (centimos === 0) {
      throw new ValorInvalidoError('El monto debe ser mayor que cero.');
    }
    if (centimos > maximoEnCentimos) {
      throw new ValorInvalidoError(
        `El monto no puede pasar de S/ ${Monto.desdeCentimos(maximoEnCentimos).enSoles()}.`,
      );
    }
    return new Monto(centimos);
  }

  /** Un precio que se cobra también en efectivo: va en múltiplos de 10 céntimos. */
  static crearCobrable(texto: string): Monto {
    const monto = Monto.crear(texto);
    if (monto.centimos % MONEDA_MAS_CHICA !== 0) {
      throw new ValorInvalidoError(
        `Usa múltiplos de 10 céntimos, por ejemplo ${monto.haciaAbajo().enSoles()}: se tiene que poder cobrar en efectivo.`,
      );
    }
    return monto;
  }

  /** Reconstruye un monto guardado o calculado. */
  static desdeCentimos(centimos: number): Monto {
    return new Monto(centimos);
  }

  /** A 10 céntimos hacia abajo: así se redondea lo que se cobra, a favor del cliente. */
  haciaAbajo(): Monto {
    return new Monto(this.centimos - (this.centimos % MONEDA_MAS_CHICA));
  }

  /** A 10 céntimos hacia arriba: así se redondea lo que se devuelve, a favor del cliente. */
  haciaArriba(): Monto {
    const resto = this.centimos % MONEDA_MAS_CHICA;
    return resto === 0 ? this : new Monto(this.centimos + MONEDA_MAS_CHICA - resto);
  }

  /** Soles con dos decimales, como «49.90». */
  enSoles(): string {
    const soles = Math.floor(this.centimos / 100);
    return `${soles}.${String(this.centimos % 100).padStart(2, '0')}`;
  }
}
