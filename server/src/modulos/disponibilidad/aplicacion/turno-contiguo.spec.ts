import type { MapaDelDia } from './consultar-disponibilidad.use-case';
import { turnoContiguo } from './turno-contiguo';
import type { EstadoDelTurno } from '../dominio/estado-del-turno';

const inicio = new Date('2026-12-10T13:00:00Z');

function mapa(estado: EstadoDelTurno): Pick<MapaDelDia, 'fecha' | 'tipos'> {
  return {
    fecha: '2026-12-10',
    tipos: [
      {
        tipo: 'FUTBOL_5',
        estado: 'CON_TURNOS',
        duracionDelTurnoHoras: 1,
        inicioDeLaNoche: '18:00',
        canchas: [{ id: 3, nombre: 'Cancha 3', tieneIluminacion: true }],
        turnos: [
          {
            desde: '08:00',
            hasta: '09:00',
            inicio,
            corto: false,
            franja: 'DIA',
            precio: '80.00',
            adelanto: '40.00',
            canchas: [{ canchaId: 3, estado }],
          },
        ],
      },
    ],
  };
}

describe('turnoContiguo', () => {
  it.each(['DISPONIBLE', 'YA_EMPEZO'] as const)(
    'encuentra el siguiente turno de la misma cancha cuando está %s',
    (estado) => {
      expect(turnoContiguo(mapa(estado), 3, inicio)).toMatchObject({
        estado,
        precio: '80.00',
        fin: new Date('2026-12-10T14:00:00Z'),
      });
    },
  );

  it.each(['OCUPADO', 'PENDIENTE', 'MANTENIMIENTO', 'SIN_LUZ'] as const)(
    'excluye el siguiente turno si está %s',
    (estado) => {
      expect(turnoContiguo(mapa(estado), 3, inicio)).toBeUndefined();
    },
  );

  it('exige la misma cancha y un inicio exacto sin un hueco entre ambos turnos', () => {
    expect(turnoContiguo(mapa('DISPONIBLE'), 4, inicio)).toBeUndefined();
    expect(
      turnoContiguo(mapa('DISPONIBLE'), 3, new Date(inicio.getTime() - 60000)),
    ).toBeUndefined();
  });
});
