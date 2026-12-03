import { usarEscenarioDeReubicaciones } from '../fabricas/escenario-de-reubicaciones';

describe('Reubicar una reserva: concurrencia', () => {
  const {
    e,
    MOTIVO,
    crearCanchas,
    reservarEn,
    reubicar,
    reubicacionesGuardadas,
    fila,
  } = usarEscenarioDeReubicaciones();
  const cancha = (n: number) => e.local.canchas[n - 1].id;

  it('dos reservas que pasan a la misma cancha libre a la vez dejan solo una', async () => {
    const [tercera] = await crearCanchas({ nombre: 'Cancha 3' });
    const primera = await reservarEn();
    const segunda = await reservarEn({ canchaId: tercera });

    const respuestas = await Promise.all([
      reubicar(primera, { canchaId: cancha(2), motivo: MOTIVO }),
      reubicar(segunda, { canchaId: cancha(2), motivo: MOTIVO }),
    ]);

    expect(
      respuestas.map(({ status }) => status).sort((a, b) => a - b),
    ).toEqual([200, 409]);
    const perdedora = respuestas.find(({ status }) => status === 409)!;
    expect(perdedora.body.message).toBe(
      'La Cancha 2 ya se ocupó en ese horario. La reserva sigue en su cancha: elige otra.',
    );
    expect(
      await e.prisma.reserva.count({ where: { canchaId: cancha(2) } }),
    ).toBe(1);
    expect(await e.prisma.reubicacionDeReserva.count()).toBe(1);
    expect(
      await e.prisma.aviso.count({ where: { tipo: 'RESERVA_REUBICADA' } }),
    ).toBe(1);
  });

  it('la misma reserva enviada dos veces a la vez se reubica una sola vez', async () => {
    const codigo = await reservarEn();

    const respuestas = await Promise.all([
      reubicar(codigo, { canchaId: cancha(2), motivo: MOTIVO }),
      reubicar(codigo, { canchaId: cancha(2), motivo: MOTIVO }),
    ]);

    expect(
      respuestas.map(({ status }) => status).sort((a, b) => a - b),
    ).toEqual([200, 409]);
    expect((await fila(codigo)).canchaId).toBe(cancha(2));
    expect(await reubicacionesGuardadas(codigo)).toHaveLength(1);
  });
});
