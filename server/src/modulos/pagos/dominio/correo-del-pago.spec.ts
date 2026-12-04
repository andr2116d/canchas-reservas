import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import { correoDelPago, correoIndicadoParaElPago } from './correo-del-pago';

const LARGO = `${'a'.repeat(45)}@correo.pe`;

describe('correoDelPago', () => {
  it('sin otro indicado usa el de la cuenta si la pasarela lo acepta', () => {
    expect(correoDelPago('ana@correo.pe', undefined, 50)).toBe('ana@correo.pe');
  });

  it('con más caracteres que el tope de la pasarela pide otro para el pago', () => {
    expect(() => correoDelPago(LARGO, undefined, 50)).toThrow(
      new ValorInvalidoError(
        'El correo de la cuenta tiene más de 50 caracteres y la pasarela no lo acepta. Ingresa otro para este pago.',
      ),
    );
  });

  it('una pasarela sin tope acepta el de la cuenta, sea cual sea su largo', () => {
    expect(correoDelPago(LARGO, undefined, null)).toBe(LARGO);
  });

  it('el indicado para el pago reemplaza al de la cuenta, en minúscula', () => {
    expect(correoDelPago(LARGO, ' Ana@Correo.pe ', 50)).toBe('ana@correo.pe');
  });
});

describe('correoIndicadoParaElPago', () => {
  it('exige un correo válido y del largo que acepta la pasarela', () => {
    expect(() => correoIndicadoParaElPago('ana', 50)).toThrow(
      'El correo no tiene un formato válido.',
    );
    expect(() => correoIndicadoParaElPago(LARGO, 50)).toThrow(
      'Ingresa un correo de hasta 50 caracteres: la pasarela no acepta uno más largo.',
    );
  });
});
