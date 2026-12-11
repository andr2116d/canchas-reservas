import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import {
  CanchasParaReubicarDePrueba,
  RegistroDeReubicacionesDePrueba,
} from '../../../../test/reservas/dobles/reubicaciones-de-prueba';
import { AvisosDeReservaDePrueba } from '../../../../test/reservas/dobles/puertos-de-reserva-de-prueba';
import {
  ConflictoError,
  ReglaInvalidaError,
} from '../../../compartido/dominio/dominio.error';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import { ReubicarReservaUseCase } from './reubicar-reserva.use-case';
import {
  A_LAS,
  CODIGO,
  crear,
  MOTIVO,
  RegistroQueCambiaAlReubicar,
  TODAS,
  unaReserva,
} from '../../../../test/reservas/fabricas/reubicar-de-prueba';

describe('ReubicarReservaUseCase: reubicar', () => {
  it('pasa la reserva a la cancha elegida, deja el motivo y quién la cambió, y avisa a su titular', async () => {
    const { reubicar, registro, avisos } = crear();

    const resultado = await reubicar.reubicar(CODIGO, 15, {
      canchaId: 2,
      motivo: `  ${MOTIVO}  `,
    });

    expect(resultado).toEqual({
      tipo: 'reubicada',
      codigo: CODIGO,
      canchaAnterior: 'Cancha 1',
      canchaNueva: 'Cancha 2',
      reubicadaEn: A_LAS('05:00'),
    });
    expect(registro.pedidos).toEqual([
      {
        canchaId: 2,
        motivo: MOTIVO,
        reubicadaPorId: 15,
        reubicadaEn: A_LAS('05:00'),
        necesitaLuz: false,
      },
    ]);
    expect(avisos.reubicadas).toEqual([{ codigo: CODIGO, titularId: 7 }]);
  });

  it('manda al registro si el turno llega a la noche, para exigir luz', async () => {
    const { reubicar, registro } = crear(unaReserva(), {
      ...TODAS,
      necesitaLuz: true,
    });

    await reubicar.reubicar(CODIGO, 15, { canchaId: 2, motivo: MOTIVO });

    expect(registro.pedidos[0].necesitaLuz).toBe(true);
  });

  it('no reubica una reserva que ya está en juego', async () => {
    const { reubicar, registro } = crear(unaReserva({ estado: 'EN_JUEGO' }));

    await expect(
      reubicar.reubicar(CODIGO, 15, { canchaId: 2, motivo: MOTIVO }),
    ).rejects.toThrow(
      'La reserva está en juego. Solo se reubica una reserva pendiente de pago o confirmada.',
    );

    expect(registro.pedidos).toHaveLength(0);
  });

  it('avisa a quienes tenían una pendiente de pago vencida que estorbaba en la cancha de destino', async () => {
    const vencidas = [{ codigo: 'ABCDEF', titularId: 9 }];
    const avisos = new AvisosDeReservaDePrueba();
    const caso = new ReubicarReservaUseCase(
      new RegistroDeReubicacionesDePrueba(unaReserva(), vencidas),
      new CanchasParaReubicarDePrueba(TODAS),
      avisos,
      new RelojDePrueba(),
    );

    await caso.reubicar(CODIGO, 15, { canchaId: 2, motivo: MOTIVO });

    expect(avisos.vencidas).toEqual(vencidas);
  });

  it('pide la cancha y el motivo, y dice qué campo falla sin consultar nada', async () => {
    const { reubicar, disponibles, registro } = crear();

    const error = await reubicar
      .reubicar(CODIGO, 15, { motivo: 'Corto' })
      .catch((e: unknown) => e as ReglaInvalidaError);

    expect(error).toBeInstanceOf(ReglaInvalidaError);
    expect((error as ReglaInvalidaError).errores).toEqual({
      canchaId: 'Elige la cancha a la que pasa la reserva.',
      motivo: 'Escribe un motivo de 10 a 300 caracteres.',
    });
    expect(disponibles.pedidos).toHaveLength(0);
    expect(registro.pedidos).toHaveLength(0);
  });

  it.each([
    [
      3,
      'La Cancha 3 no tiene luz y el turno llega a la noche. Elige otra cancha.',
    ],
    [4, 'La Cancha 4 ya se ocupó en ese horario. Elige otra cancha.'],
    [
      5,
      'La Cancha 5 tiene un bloqueo de mantenimiento en ese horario. Elige otra cancha.',
    ],
    [1, 'La reserva ya está en esa cancha. Elige otra.'],
    [
      99,
      'Esa cancha no sirve para esta reserva: debe estar operativa y ser del mismo tipo.',
    ],
  ])(
    'si elige la cancha %i dice por qué no sirve y la reserva queda como estaba',
    async (canchaId, mensaje) => {
      const { reubicar, registro, avisos } = crear();

      await expect(
        reubicar.reubicar(CODIGO, 15, { canchaId, motivo: MOTIVO }),
      ).rejects.toThrow(new ConflictoError(mensaje, {}));
      expect(registro.pedidos).toHaveLength(0);
      expect(avisos.reubicadas).toHaveLength(0);
    },
  );

  it('si la reserva se cancela justo antes del cambio, el registro la vuelve a comprobar y no avisa', async () => {
    const avisos = new AvisosDeReservaDePrueba();
    const registro = new RegistroQueCambiaAlReubicar(unaReserva());
    const caso = new ReubicarReservaUseCase(
      registro,
      new CanchasParaReubicarDePrueba(TODAS),
      avisos,
      new RelojDePrueba(),
    );

    await expect(
      caso.reubicar(CODIGO, 15, { canchaId: 2, motivo: MOTIVO }),
    ).rejects.toThrow('La reserva está cancelada.');
    expect(registro.pedidos).toHaveLength(0);
    expect(avisos.reubicadas).toHaveLength(0);
  });

  it('una reserva que no existe responde como si no existiera', async () => {
    const caso = new ReubicarReservaUseCase(
      new RegistroDeReubicacionesDePrueba(undefined),
      new CanchasParaReubicarDePrueba(TODAS),
      new AvisosDeReservaDePrueba(),
      new RelojDePrueba(),
    );

    await expect(
      caso.reubicar(CODIGO, 15, { canchaId: 2, motivo: MOTIVO }),
    ).rejects.toThrow(ReservaNoEncontradaError);
    await expect(caso.consultar(CODIGO)).rejects.toThrow(
      ReservaNoEncontradaError,
    );
  });
});
