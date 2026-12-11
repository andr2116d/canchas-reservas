import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import { RegistroDeFinalizacionDePrueba } from '../../../../test/reservas/dobles/registro-de-finalizacion-de-prueba';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import { FinalizarTurnoUseCase } from './finalizar-turno.use-case';

const RECEPCIONISTA = 9;
const AHORA = new Date('2026-12-05T00:40:00Z');

function preparar() {
  const registro = new RegistroDeFinalizacionDePrueba([
    {
      codigo: '7K3Q9X',
      estado: 'EN_JUEGO',
      venceEn: null,
      checkInEn: new Date('2026-12-05T00:05:00Z'),
      fin: new Date('2026-12-05T01:00:00Z'),
      saldo: Monto.desdeCentimos(0),
      materialSinDevolver: false,
      cargoAceptadoPorCobrar: null,
    },
  ]);
  return {
    registro,
    finalizar: new FinalizarTurnoUseCase(registro, new RelojDePrueba(AHORA)),
  };
}

describe('FinalizarTurnoUseCase', () => {
  it('revisa la reserva antes de cerrarla, sin escribir nada', async () => {
    const { finalizar, registro } = preparar();

    const revision = await finalizar.consultar('7K3Q9X');

    expect(revision).toMatchObject({
      codigo: '7K3Q9X',
      puedeEditarHora: false,
      faltantes: {},
    });
    expect(registro.cierres).toEqual([]);
  });

  it('cierra con la hora de la confirmación y guarda quién lo hizo', async () => {
    const { finalizar, registro } = preparar();

    await finalizar.registrar('7K3Q9X', RECEPCIONISTA);

    expect(registro.cierres).toEqual([
      {
        codigo: '7K3Q9X',
        autor: RECEPCIONISTA,
        finReal: AHORA,
        finalizadaEn: AHORA,
        turnosLiberados: [],
      },
    ]);
  });

  it('una reserva ya finalizada no se vuelve a cerrar', async () => {
    const { finalizar, registro } = preparar();
    await finalizar.registrar('7K3Q9X', RECEPCIONISTA);

    await expect(finalizar.registrar('7K3Q9X', RECEPCIONISTA)).rejects.toThrow(
      new ConflictoError('La reserva ya se finalizó.', {}),
    );
    expect(registro.cierres).toHaveLength(1);
  });

  it('un código que no existe o no tiene forma de código responde que no se encontró', async () => {
    const { finalizar, registro } = preparar();

    await expect(finalizar.consultar('ZZZZZZ')).rejects.toThrow(
      ReservaNoEncontradaError,
    );
    await expect(finalizar.consultar('no-es-un-codigo')).rejects.toThrow(
      ReservaNoEncontradaError,
    );
    await expect(
      finalizar.registrar('no-es-un-codigo', RECEPCIONISTA),
    ).rejects.toThrow(ReservaNoEncontradaError);
    expect(registro.consultados).toEqual(['ZZZZZZ']);
  });
});
