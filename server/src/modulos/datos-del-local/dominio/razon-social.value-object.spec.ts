import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import { RazonSocial } from './razon-social.value-object';

describe('RazonSocial', () => {
  it('acepta letras con tildes, números y los signos de una razón social', () => {
    expect(
      RazonSocial.crear('Inversiones La Previa & Cía. S.A.C. (2026)').texto,
    ).toBe('Inversiones La Previa & Cía. S.A.C. (2026)');
  });

  it('quita espacios de más', () => {
    expect(RazonSocial.crear('  La   Previa  E.I.R.L. ').texto).toBe(
      'La Previa E.I.R.L.',
    );
  });

  it.each([
    ['', 'Ingresa la razón social.'],
    ['AB', 'La razón social debe tener al menos 3 caracteres.'],
    ['A'.repeat(151), 'La razón social no puede tener más de 150 caracteres.'],
    ['123 456', 'La razón social debe tener letras.'],
    ['La Previa <script>', 'La razón social tiene caracteres no permitidos.'],
    [
      "La Previa'; DROP TABLE usuario; --",
      'La razón social tiene caracteres no permitidos.',
    ],
  ])('rechaza «%s»', (texto, mensaje) => {
    expect(() => RazonSocial.crear(texto)).toThrow(
      new ValorInvalidoError(mensaje),
    );
  });
});
