import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import { correoDelPago, correoIndicadoParaElPago } from './correo-del-pago';

const LARGO = `${'a'.repeat(45)}@correo.pe`;

describe('correoDelPago', () => {
  it('sin otro indicado usa el de la cuenta si la pasarela lo acepta', () => {
    expect(correoDelPago('ana@correo.pe')).toBe('ana@correo.pe');
  });

  it('con más de 50 caracteres en la cuenta pide otro para el pago', () => {
    expect(() => correoDelPago(LARGO)).toThrow(
      new ValorInvalidoError(
        'El correo de la cuenta tiene más de 50 caracteres y la pasarela no lo acepta. Ingresa otro para este pago.',
      ),
    );
  });

  it('el indicado para el pago reemplaza al de la cuenta, en minúscula', () => {
    expect(correoDelPago(LARGO, ' Ana@Correo.pe ')).toBe('ana@correo.pe');
  });
});

describe('correoIndicadoParaElPago', () => {
  it('exige un correo válido de hasta 50 caracteres', () => {
    expect(() => correoIndicadoParaElPago('ana')).toThrow(
      'El correo no tiene un formato válido.',
    );
    expect(() => correoIndicadoParaElPago(LARGO)).toThrow(
      'Ingresa un correo de hasta 50 caracteres: la pasarela no acepta uno más largo.',
    );
  });
});
