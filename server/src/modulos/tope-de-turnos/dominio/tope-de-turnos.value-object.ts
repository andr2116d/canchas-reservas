import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';

// Sin ceros a la izquierda ni signos: «04» o «+4» no son una forma de escribir 4.
const ENTERO = /^[1-9]\d?$/;
const MINIMO = 1;
// Un día tiene 24 horas y un turno dura al menos una: no caben más.
const MAXIMO = 24;
const POR_DEFECTO = 4;

/** Cuántos turnos seguidos puede tener una reserva hecha en la web, de 1 a 24. */
export class TopeDeTurnos {
  private constructor(readonly valor: number) {}

  static crear(texto: string): TopeDeTurnos {
    const limpio = texto.trim();
    if (limpio === '')
      throw new ValorInvalidoError('Ingresa cuántos turnos seguidos.');
    const valor = Number(limpio);
    if (!ENTERO.test(limpio) || valor < MINIMO || valor > MAXIMO) {
      throw new ValorInvalidoError(
        'Usa un número entero de turnos, de 1 a 24.',
      );
    }
    return new TopeDeTurnos(valor);
  }

  /** Reconstruye un tope ya guardado. */
  static restaurar(valor: number): TopeDeTurnos {
    return new TopeDeTurnos(valor);
  }

  /** El que rige mientras administración no guarde otro. */
  static porDefecto(): TopeDeTurnos {
    return new TopeDeTurnos(POR_DEFECTO);
  }

  igualA(otro: TopeDeTurnos): boolean {
    return this.valor === otro.valor;
  }
}
