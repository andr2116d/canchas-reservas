import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';

const DIGITOS = 11;
// Tipos de contribuyente de SUNAT: persona natural (10), entidades (15, 16, 17) y empresas (20).
const PREFIJOS = ['10', '15', '16', '17', '20'];
// Pesos del dígito verificador (módulo 11) para los primeros 10 dígitos.
const PESOS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

function digitoVerificador(primeros: string): number {
  const suma = PESOS.reduce(
    (total, peso, i) => total + Number(primeros.charAt(i)) * peso,
    0,
  );
  return (11 - (suma % 11)) % 10;
}

/** RUC de SUNAT: 11 dígitos, un prefijo de tipo de contribuyente y su dígito verificador. */
export class Ruc {
  private constructor(readonly numero: string) {}

  static crear(numero: string): Ruc {
    const limpio = numero.trim();
    if (limpio === '') throw new ValorInvalidoError('Ingresa el RUC.');
    if (!/^\d+$/.test(limpio))
      throw new ValorInvalidoError('El RUC solo tiene números.');
    if (limpio.length !== DIGITOS)
      throw new ValorInvalidoError('El RUC tiene 11 dígitos.');
    if (!PREFIJOS.includes(limpio.slice(0, 2))) {
      throw new ValorInvalidoError('El RUC empieza con 10, 15, 16, 17 o 20.');
    }
    if (digitoVerificador(limpio.slice(0, 10)) !== Number(limpio[10])) {
      throw new ValorInvalidoError('El RUC no es válido: revisa sus dígitos.');
    }
    return new Ruc(limpio);
  }
}
