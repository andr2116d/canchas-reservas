import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import { AvisosDeReservaDePrueba } from '../../../../test/reservas/dobles/puertos-de-reserva-de-prueba';
import { RegistroDeCancelacionesDePrueba } from '../../../../test/reservas/dobles/registro-de-cancelaciones-de-prueba';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import { CancelarMiReservaUseCase } from './cancelar-mi-reserva.use-case';
import { PreverCancelacionUseCase } from './prever-cancelacion.use-case';

const JUGADOR = 7;
const AHORA = new Date('2026-12-03T15:00:00Z');

function preparar(pagado = '40.00') {
  const registro = new RegistroDeCancelacionesDePrueba([
    {
      codigo: '7K3Q9X',
      titularId: JUGADOR,
      estado: pagado === '0.00' ? 'PENDIENTE_DE_PAGO' : 'CONFIRMADA',
      inicio: new Date('2026-12-05T00:00:00Z'),
      venceEn: pagado === '0.00' ? new Date('2026-12-03T15:10:00Z') : null,
      adelanto: Monto.crear('40.00'),
      pagado: pagado === '0.00' ? Monto.desdeCentimos(0) : Monto.crear(pagado),
      pagos: [],
      turnos: [
        {
          inicio: new Date('2026-12-05T00:00:00Z'),
          adelanto: Monto.crear('40.00'),
        },
      ],
      rangos: [
        { desdeHoras: 24, porcentaje: 100, ofreceCredito: true },
        { desdeHoras: 0, porcentaje: 0, ofreceCredito: false },
      ],
    },
  ]);
  const avisos = new AvisosDeReservaDePrueba();
  const reloj = new RelojDePrueba(AHORA);
  return {
    registro,
    avisos,
    prever: new PreverCancelacionUseCase(registro, reloj),
    cancelar: new CancelarMiReservaUseCase(registro, avisos, reloj),
  };
}

describe('Prever la cancelación', () => {
  it('muestra lo pagado, el rango y cuánto se devuelve antes de confirmar', async () => {
    const { prever } = preparar();

    await expect(prever.ejecutar(JUGADOR, '7K3Q9X')).resolves.toMatchObject({
      pagado: '40.00',
      desdeHoras: 24,
      porcentaje: 100,
      totalADevolver: '40.00',
      formas: ['DINERO', 'CREDITO'],
    });
  });

  it('una reserva ajena, inexistente o con un código raro responde como si no existiera', async () => {
    const { prever } = preparar();

    await expect(prever.ejecutar(99, '7K3Q9X')).rejects.toThrow(
      ReservaNoEncontradaError,
    );
    await expect(prever.ejecutar(JUGADOR, 'ZZZZZZ')).rejects.toThrow(
      ReservaNoEncontradaError,
    );
    await expect(prever.ejecutar(JUGADOR, '7k3q9x\u0000')).rejects.toThrow(
      ReservaNoEncontradaError,
    );
  });
});

describe('Cancelar mi reserva', () => {
  it('la deja cancelada con la forma elegida y avisa a recepción y administración', async () => {
    const { cancelar, registro, avisos } = preparar();

    const resultado = await cancelar.ejecutar(JUGADOR, '7K3Q9X', {
      forma: 'CREDITO',
      totalADevolver: '40.00',
    });

    expect(resultado).toEqual({
      codigo: '7K3Q9X',
      estado: 'CANCELADA',
      devolucionEnDinero: '0.00',
      devolucionEnCredito: '40.00',
      devolucionPorLaPasarela: '0.00',
      devolucionAlCredito: '0.00',
      retenido: '0.00',
    });
    expect(registro.canceladas).toEqual([
      expect.objectContaining({ codigo: '7K3Q9X', canceladaEn: AHORA }),
    ]);
    expect(avisos.cancelacionesConDevolucion).toEqual(['7K3Q9X']);
  });

  it('sin nada que devolver cancela sin avisar una devolución', async () => {
    const { cancelar, avisos } = preparar('0.00');

    await cancelar.ejecutar(JUGADOR, '7K3Q9X', { totalADevolver: '0.00' });

    expect(avisos.cancelacionesConDevolucion).toEqual([]);
  });

  it('confirmar otra vez no duplica la cancelación ni la compensación', async () => {
    const { cancelar, registro, avisos } = preparar();
    await cancelar.ejecutar(JUGADOR, '7K3Q9X', {
      forma: 'DINERO',
      totalADevolver: '40.00',
    });

    await expect(
      cancelar.ejecutar(JUGADOR, '7K3Q9X', {
        forma: 'DINERO',
        totalADevolver: '40.00',
      }),
    ).rejects.toThrow(ConflictoError);

    expect(registro.canceladas).toHaveLength(1);
    expect(avisos.cancelacionesConDevolucion).toHaveLength(1);
  });

  it('una reserva ajena no se cancela', async () => {
    const { cancelar } = preparar();

    await expect(
      cancelar.ejecutar(99, '7K3Q9X', { totalADevolver: '40.00' }),
    ).rejects.toThrow(ReservaNoEncontradaError);
  });
});
