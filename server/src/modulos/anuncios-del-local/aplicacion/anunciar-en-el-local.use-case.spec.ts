import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import {
  AltavozDePrueba,
  AnunciosEnMemoria,
} from '../../../../test/anuncios-del-local/dobles/anuncios-en-memoria';
import type { TurnoConSusDatos } from './anuncios-del-local.port';
import { AnunciarEnElLocalUseCase } from './anunciar-en-el-local.use-case';
import type { MapaDelDia, EstadoDelTurno } from '../../disponibilidad/api-disponibilidad';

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
    canchaId: 3,
    ...cambios,
  };
}

function preparar(turnos = [unTurno()], altavoz = new AltavozDePrueba(), mapa?: MapaDelDia) {
  const anuncios = new AnunciosEnMemoria(turnos);
  const reloj = new RelojDePrueba(AHORA);
  const caso = new AnunciarEnElLocalUseCase(
    anuncios,
    altavoz,
    reloj,
    { ejecutar: async () => mapa! },
  );
  return { caso, anuncios, altavoz, reloj };
}

function mapaConSiguiente(estado: EstadoDelTurno): MapaDelDia {
  return {
    ahora: AHORA, fecha: '2026-12-06', hoy: '2026-12-06', ultimaFecha: '2027-01-05',
    adelanto: 50, local: 'ABIERTO', proximoCambio: null,
    tipos: [{ tipo: 'FUTBOL_5', estado: 'CON_TURNOS', duracionDelTurnoHoras: 1, inicioDeLaNoche: '18:00',
      canchas: [{ id: 3, nombre: 'Cancha 3', tieneIluminacion: true }],
      turnos: [{ inicio: new Date('2026-12-07T02:00:00Z'), desde: '21:00', hasta: '22:00', corto: false,
        franja: 'NOCHE', precio: '80.00', adelanto: '40.00', canchas: [{ canchaId: 3, estado }] }],
    }],
  };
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

  it.each(['DISPONIBLE', 'OCUPADO', 'PENDIENTE', 'MANTENIMIENTO', 'SIN_LUZ', 'YA_EMPEZO'] as const)(
    'elige si invita a continuar cuando el siguiente turno está %s',
    async (estado) => {
      const { caso, altavoz, reloj } = preparar([unTurno()], undefined, mapaConSiguiente(estado));
      reloj.avanzarMinutos(54);
      await caso.ejecutar();
      await caso.ejecutar();
      expect(altavoz.dichos).toHaveLength(1);
      expect(altavoz.dichos[0].includes('acérquense a recepción')).toBe(estado === 'DISPONIBLE');
    },
  );

  it('si se prolonga después del primer fin, anuncia también el fin nuevo una sola vez', async () => {
    const turnos = [unTurno()];
    const { caso, altavoz, reloj } = preparar(turnos, undefined, mapaConSiguiente('DISPONIBLE'));
    reloj.avanzarMinutos(60);
    await caso.ejecutar();
    turnos[0] = { ...turnos[0], fin: new Date('2026-12-07T03:00:00Z') };
    reloj.avanzarMinutos(54);
    await caso.ejecutar();
    reloj.avanzarMinutos(6);
    await caso.ejecutar();
    await caso.ejecutar();
    expect(altavoz.dichos.filter((frase) => frase.startsWith('Terminó el turno'))).toHaveLength(2);
    expect(altavoz.dichos.filter((frase) => frase.startsWith('Faltan cinco minutos'))).toHaveLength(1);
  });
});
