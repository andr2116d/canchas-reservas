import {
  DIAS_HABILES_PARA_RESPONDER,
  fechaLimiteDeRespuesta,
} from './plazo-de-respuesta';

describe('fechaLimiteDeRespuesta', () => {
  it('da 15 días hábiles desde el día siguiente al registro', () => {
    expect(DIAS_HABILES_PARA_RESPONDER).toBe(15);
    expect(
      fechaLimiteDeRespuesta(new Date('2026-11-25T10:00:00.000-05:00')),
    ).toBe('2026-12-16');
  });
});
