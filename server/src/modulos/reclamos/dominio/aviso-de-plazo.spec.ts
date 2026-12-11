import { avisoDePlazo, DIAS_PARA_AVISAR } from './aviso-de-plazo';

// Fecha límite: miércoles 16/12/2026.
const LIMITE = '2026-12-16';

describe('avisoDePlazo', () => {
  it('avisa con 3 días hábiles o menos, el mismo umbral que la lista pinta en ámbar', () => {
    expect(DIAS_PARA_AVISAR).toBe(3);
    expect(avisoDePlazo(LIMITE, '2026-12-10')).toBeNull(); // quedan 4
    expect(avisoDePlazo(LIMITE, '2026-12-11')).toBe('RECLAMO_POR_VENCER'); // quedan 3
    expect(avisoDePlazo(LIMITE, '2026-12-16')).toBe('RECLAMO_POR_VENCER'); // vence hoy
  });

  it('pasado el día límite la hoja está vencida, aunque caiga en fin de semana', () => {
    expect(avisoDePlazo(LIMITE, '2026-12-17')).toBe('RECLAMO_VENCIDO');
    expect(avisoDePlazo('2026-12-18', '2026-12-19')).toBe('RECLAMO_VENCIDO');
  });
});
