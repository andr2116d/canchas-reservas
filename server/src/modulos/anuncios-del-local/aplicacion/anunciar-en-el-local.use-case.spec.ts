import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import {
  AltavozDePrueba,
  AnunciosEnMemoria,
} from '../../../../test/anuncios-del-local/dobles/anuncios-en-memoria';
import type { TurnoConSusDatos } from './anuncios-del-local.port';
import { AnunciarEnElLocalUseCase } from './anunciar-en-el-local.use-case';

const AHORA = new Date('2026-12-07T01:01:00.000Z'); // 20:01 en Lima

function unTurno(cambios: Partial<TurnoConSusDatos> = {}): TurnoConSusDatos {
  return {
    codigo: '7K3Q9X',
    estado: 'EN_JUEGO',
    creadoEn: new Date('2026-12-06T20:00:00.000Z'),
    inicio: new Date('2026-12-07T01:00:00.000Z'),
    fin: new Date('2026-12-07T02:00:00.000Z'),
    checkInEn: new Date('2026-12-07T00:59:00.000Z'),
    finalizadaEn: null,
    confirmadaEn: null,
    nombre: 'Valeria',
    cancha: 'Cancha 3',
    ...cambios,
  };
}

function preparar(turnos = [unTurno()], altavoz = new AltavozDePrueba()) {
  const anuncios = new AnunciosEnMemoria(turnos);
  const caso = new AnunciarEnElLocalUseCase(
    anuncios,
    altavoz,
    new RelojDePrueba(AHORA),
  );
  return { caso, anuncios, altavoz };
}

describe('AnunciarEnElLocalUseCase', () => {
  it('dice en orden lo que toca de cada reserva, una sola vez', async () => {
    const { caso, altavoz } = preparar();

    await caso.ejecutar();
    await caso.ejecutar();

    expect(altavoz.dichos).toEqual([
      'Valeria llegó para su turno en la Cancha 3.',
      'Empieza el turno de Valeria en la Cancha 3. ¡Buen partido!',
    ]);
  });

  it('si el altavoz falla, lo reintenta en la siguiente vuelta hasta tres veces', async () => {
    const { caso, altavoz, anuncios } = preparar([
      unTurno({ checkInEn: null }),
    ]);
    altavoz.falla = true;

    for (let vuelta = 0; vuelta < 4; vuelta++) await caso.ejecutar();

    expect(anuncios.registro.get('INICIO_DEL_TURNO:7K3Q9X')).toEqual({
      estado: 'FALLIDO',
      intentos: 3,
    });
  });

  it('un anuncio que falló sale en la vuelta siguiente si el altavoz vuelve', async () => {
    const { caso, altavoz } = preparar([unTurno({ checkInEn: null })]);
    altavoz.falla = true;
    await caso.ejecutar();

    altavoz.falla = false;
    await caso.ejecutar();

    expect(altavoz.dichos).toEqual([
      'Empieza el turno de Valeria en la Cancha 3. ¡Buen partido!',
    ]);
  });

  it('con el altavoz apagado no consulta ni anuncia nada', async () => {
    const { caso, anuncios } = preparar(
      [unTurno()],
      new AltavozDePrueba(false),
    );

    await caso.ejecutar();

    expect(anuncios.registro.size).toBe(0);
  });
});
