import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import {
  AfectadasPorEmergenciaUseCase,
  BuscarReservasDelClienteUseCase,
} from './cancelaciones-por-atender.use-case';
import type { ReservaAfectada } from './reservas-afectadas.port';

const AHORA = new Date('2026-12-04T15:00:00Z');

describe('Cancelaciones por atender', () => {
  it('lista las reservas afectadas por una emergencia con la hora del server', async () => {
    const afectada = { codigo: '7K3Q9X' } as ReservaAfectada;
    const porEmergencia = jest.fn(() => Promise.resolve([afectada]));

    const { afectadas } = await new AfectadasPorEmergenciaUseCase(
      { porEmergencia },
      new RelojDePrueba(AHORA),
    ).ejecutar();

    expect(afectadas).toEqual([afectada]);
    expect(porEmergencia).toHaveBeenCalledWith(AHORA);
  });

  it('trae cada cliente encontrado con sus reservas por jugar y si tiene cuenta web, sin su id', async () => {
    const buscar = jest.fn(() =>
      Promise.resolve([
        {
          id: 7,
          nombre: 'Lucía Torres',
          tipoDocumento: 'DNI',
          numeroDocumento: '40000001',
          tieneCuenta: true,
        },
      ]),
    );
    const ejecutar = jest.fn(() =>
      Promise.resolve({
        proximas: [{ codigo: '7K3Q9X' }],
        historial: {},
        ahora: AHORA,
        proximoCambio: null,
      }),
    );
    const buscarReservas = new BuscarReservasDelClienteUseCase({ buscar }, {
      ejecutar,
    } as never);

    const resultado = await buscarReservas.ejecutar({ celular: '987654321' });

    expect(resultado).toEqual({
      clientes: [
        {
          cliente: {
            nombre: 'Lucía Torres',
            tipoDocumento: 'DNI',
            numeroDocumento: '40000001',
            tieneCuenta: true,
          },
          proximas: [{ codigo: '7K3Q9X' }],
        },
      ],
    });
    expect(buscar).toHaveBeenCalledWith({ celular: '987654321' });
    expect(ejecutar).toHaveBeenCalledWith(7, {});
  });
});
