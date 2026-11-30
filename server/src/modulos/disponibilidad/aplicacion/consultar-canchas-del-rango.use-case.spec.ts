import {
  enLima,
  MANANA,
  prepararElLocal as preparar,
} from '../../../../test/disponibilidad/fabricas/local-de-prueba';
import { ConsultarCanchasDelRangoUseCase } from './consultar-canchas-del-rango.use-case';

/** El local de prueba abre de 16:00 a 22:00, la noche empieza a las 18:00 y la Cancha 2 no tiene luz. */
function crear() {
  const local = preparar({ ahora: enLima('2026-11-24', '15:20') });
  const delRango = new ConsultarCanchasDelRangoUseCase({
    horarios: local.horarios,
    ocupacion: local.ocupacion,
    reloj: { ahora: () => enLima('2026-11-24', '15:20') },
  });
  const estados = async (desde: string, hasta: string) => {
    const { canchas } = await delRango.ejecutar({
      tipo: 'FUTBOL_5',
      inicio: enLima(MANANA, desde),
      fin: enLima(MANANA, hasta),
    });
    return Object.fromEntries(canchas.map(({ id, estado }) => [id, estado]));
  };
  return { ...local, delRango, estados };
}

describe('Canchas de un rango', () => {
  it('devuelve solo las canchas operativas del tipo pedido', async () => {
    const { delRango } = crear();

    const { canchas } = await delRango.ejecutar({
      tipo: 'FUTBOL_5',
      inicio: enLima(MANANA, '16:00'),
      fin: enLima(MANANA, '17:00'),
    });

    expect(canchas.map(({ id }) => id)).toEqual([1, 2]);
  });

  it('un rango que no está en la cuadrícula de hoy se compara igual (el horario o la duración cambiaron)', async () => {
    const { estados } = crear();

    expect(await estados('16:30', '17:15')).toEqual({
      1: 'DISPONIBLE',
      2: 'DISPONIBLE',
    });
  });

  it('un rango de día no pide luz y uno que llega a la noche sí', async () => {
    const { delRango } = crear();
    const de = (desde: string, hasta: string) =>
      delRango
        .ejecutar({
          tipo: 'FUTBOL_5',
          inicio: enLima(MANANA, desde),
          fin: enLima(MANANA, hasta),
        })
        .then(({ necesitaLuz }) => necesitaLuz);

    expect(await de('16:00', '17:00')).toBe(false);
    expect(await de('17:00', '18:00')).toBe(false);
    expect(await de('17:30', '18:30')).toBe(true);
    expect(await de('19:00', '20:00')).toBe(true);
  });

  it('una cancha sin luz no sirve cuando el rango llega a la noche', async () => {
    const { estados } = crear();

    expect(await estados('17:30', '18:30')).toEqual({
      1: 'DISPONIBLE',
      2: 'SIN_LUZ',
    });
  });

  it('una reserva que se cruza con el rango, aunque sea en parte, ocupa la cancha', async () => {
    const { estados, ocupacion } = crear();
    ocupacion.reservas.push({
      canchaId: 1,
      inicio: enLima(MANANA, '16:00'),
      fin: enLima(MANANA, '17:00'),
      estado: 'CONFIRMADA',
      venceEn: null,
    });

    expect(await estados('16:30', '17:30')).toMatchObject({ 1: 'OCUPADO' });
    expect(await estados('17:00', '18:00')).toMatchObject({ 1: 'DISPONIBLE' });
  });

  it('un bloqueo que toca el rango, aunque sea en parte, deja la cancha en mantenimiento', async () => {
    const { estados, ocupacion } = crear();
    ocupacion.bloqueos.push({
      canchaId: 2,
      inicio: enLima(MANANA, '16:45'),
      fin: enLima(MANANA, '17:10'),
    });

    expect(await estados('16:00', '17:00')).toMatchObject({
      2: 'MANTENIMIENTO',
    });
  });

  it('un rango que ya empezó y está libre se ve como ya empezado, no como ocupado', async () => {
    const { ocupacion, horarios } = crear();
    const delRango = new ConsultarCanchasDelRangoUseCase({
      horarios,
      ocupacion,
      reloj: { ahora: () => enLima(MANANA, '16:20') },
    });

    const { canchas } = await delRango.ejecutar({
      tipo: 'FUTBOL_5',
      inicio: enLima(MANANA, '16:00'),
      fin: enLima(MANANA, '17:00'),
    });

    expect(canchas.map(({ estado }) => estado)).toEqual([
      'YA_EMPEZO',
      'YA_EMPEZO',
    ]);
  });

  it('sin horario pide luz, que es lo más seguro', async () => {
    const { ocupacion, horarios } = crear();
    horarios.versiones.length = 0;
    const delRango = new ConsultarCanchasDelRangoUseCase({
      horarios,
      ocupacion,
      reloj: { ahora: () => enLima('2026-11-24', '15:20') },
    });

    const { necesitaLuz, canchas } = await delRango.ejecutar({
      tipo: 'FUTBOL_5',
      inicio: enLima(MANANA, '16:00'),
      fin: enLima(MANANA, '17:00'),
    });

    expect(necesitaLuz).toBe(true);
    expect(canchas.find(({ id }) => id === 2)?.estado).toBe('SIN_LUZ');
  });

  it('un rango que termina a medianoche cuenta hasta las 24:00', async () => {
    const { delRango } = crear();

    const { necesitaLuz } = await delRango.ejecutar({
      tipo: 'FUTBOL_5',
      inicio: enLima(MANANA, '23:00'),
      fin: new Date(`${MANANA}T24:00:00-05:00`),
    });

    expect(necesitaLuz).toBe(true);
  });
});
