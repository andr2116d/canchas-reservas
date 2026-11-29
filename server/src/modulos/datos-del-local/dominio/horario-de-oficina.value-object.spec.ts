import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import { HorarioDeOficina } from './horario-de-oficina.value-object';

const LUNES_A_VIERNES = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES'];

describe('HorarioDeOficina', () => {
  it('lee los días y las horas en que se atiende y responde', () => {
    expect(
      HorarioDeOficina.crear({
        dias: LUNES_A_VIERNES,
        abre: '08:00',
        cierra: '16:00',
      }).plano(),
    ).toEqual({ dias: LUNES_A_VIERNES, abre: '08:00', cierra: '16:00' });
  });

  it('ordena los días de lunes a domingo y no los repite', () => {
    expect(
      HorarioDeOficina.crear({
        dias: ['VIERNES', 'LUNES', 'LUNES'],
        abre: '08:00',
        cierra: '16:00',
      }).plano().dias,
    ).toEqual(['LUNES', 'VIERNES']);
  });

  it.each([
    [
      { dias: [], abre: '08:00', cierra: '16:00' },
      'Elige al menos un día de atención.',
    ],
    [
      { dias: ['FERIADO'], abre: '08:00', cierra: '16:00' },
      'Elige días de lunes a domingo.',
    ],
    [
      { dias: ['LUNES'], abre: '8am', cierra: '16:00' },
      'Ingresa la hora como HH:MM, por ejemplo 18:00.',
    ],
    [
      { dias: ['LUNES'], abre: '16:00', cierra: '08:00' },
      'El cierre debe ser después de la apertura.',
    ],
    [
      { dias: ['LUNES'], abre: '16:00', cierra: '16:00' },
      'El cierre debe ser después de la apertura.',
    ],
  ])('rechaza %j', (entrada, mensaje) => {
    expect(() => HorarioDeOficina.crear(entrada)).toThrow(
      new ValorInvalidoError(mensaje),
    );
  });

  it('dos horarios con los mismos días y horas son iguales', () => {
    const uno = HorarioDeOficina.crear({
      dias: LUNES_A_VIERNES,
      abre: '08:00',
      cierra: '16:00',
    });
    const otro = HorarioDeOficina.crear({
      dias: [...LUNES_A_VIERNES].reverse(),
      abre: '08:00',
      cierra: '16:00',
    });

    expect(uno.igualA(otro)).toBe(true);
    expect(
      uno.igualA(
        HorarioDeOficina.crear({
          dias: ['LUNES'],
          abre: '08:00',
          cierra: '16:00',
        }),
      ),
    ).toBe(false);
  });
});
