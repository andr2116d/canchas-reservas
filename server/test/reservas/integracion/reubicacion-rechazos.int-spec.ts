import { usarEscenarioDeReubicaciones } from '../fabricas/escenario-de-reubicaciones';

describe('Reubicar una reserva: lo que se rechaza', () => {
  const {
    e,
    MOTIVO,
    api,
    crearCanchas,
    reservarEn,
    reservarPendiente,
    cookieDelTitular,
    bloquear,
    opciones,
    reubicar,
    rutaDeLaReubicacion,
    reubicacionesGuardadas,
    fila,
    ahora,
    enLima,
    unJugador,
  } = usarEscenarioDeReubicaciones();
  const cancha = (n: number) => e.local.canchas[n - 1].id;

  /** La reserva queda como estaba: misma cancha, sin registro de cambio ni aviso. */
  async function quedoComoEstaba(codigo: string, canchaId: number) {
    expect((await fila(codigo)).canchaId).toBe(canchaId);
    expect(await reubicacionesGuardadas(codigo)).toHaveLength(0);
    expect(
      await e.prisma.aviso.count({ where: { tipo: 'RESERVA_REUBICADA' } }),
    ).toBe(0);
  }

  it('si la cancha se ocupó antes de confirmar, dice por qué y la reserva queda como estaba', async () => {
    const codigo = await reservarEn();
    expect((await opciones(codigo).expect(200)).body.canchas).toHaveLength(1);
    await reservarEn({ canchaId: cancha(2) });

    const { body } = await reubicar(codigo, {
      canchaId: cancha(2),
      motivo: MOTIVO,
    }).expect(409);

    expect(body.message).toBe(
      'La Cancha 2 ya se ocupó en ese horario. Elige otra cancha.',
    );
    await quedoComoEstaba(codigo, cancha(1));
  });

  it('una cancha con un bloqueo que toca el turno, aunque sea en parte, no sirve', async () => {
    const codigo = await reservarEn();
    await bloquear(cancha(2), '19:30', '20:30');

    expect((await opciones(codigo).expect(200)).body.canchas).toEqual([]);
    expect(
      (
        await reubicar(codigo, { canchaId: cancha(2), motivo: MOTIVO }).expect(
          409,
        )
      ).body.message,
    ).toBe(
      'La Cancha 2 tiene un bloqueo de mantenimiento en ese horario. Elige otra cancha.',
    );
    await quedoComoEstaba(codigo, cancha(1));
  });

  it('un bloqueo que se liberó antes del turno ya no cuenta', async () => {
    const codigo = await reservarEn();
    await bloquear(cancha(2), '18:00', '21:00', {
      liberadoEn: enLima('18:40'),
    });

    expect((await opciones(codigo).expect(200)).body.canchas).toHaveLength(1);
    await reubicar(codigo, { canchaId: cancha(2), motivo: MOTIVO }).expect(200);
  });

  it('en un turno de noche una cancha sin luz no sirve', async () => {
    const [sinLuz] = await crearCanchas({
      nombre: 'Cancha 3',
      tieneIluminacion: false,
    });
    const codigo = await reservarEn();

    expect(
      (await reubicar(codigo, { canchaId: sinLuz, motivo: MOTIVO }).expect(409))
        .body.message,
    ).toBe(
      'La Cancha 3 no tiene luz y el turno llega a la noche. Elige otra cancha.',
    );
    await quedoComoEstaba(codigo, cancha(1));
  });

  it.each([
    ['la misma cancha', () => cancha(1), 'La reserva ya está en esa cancha.'],
    ['una cancha que no existe', () => 999999, 'Esa cancha no sirve'],
  ])('%s no sirve', async (_nombre, elegir, mensaje) => {
    const codigo = await reservarEn();

    const { body } = await reubicar(codigo, {
      canchaId: elegir(),
      motivo: MOTIVO,
    }).expect(409);

    expect(body.message).toContain(mensaje);
    await quedoComoEstaba(codigo, cancha(1));
  });

  it('una cancha de otro tipo o desactivada no sirve', async () => {
    const [futbol7, desactivada] = await crearCanchas(
      { nombre: 'Cancha 7', tipo: 'FUTBOL_7' },
      { nombre: 'Cancha 8' },
    );
    await e.prisma.cancha.update({
      where: { id: desactivada },
      data: { estado: 'DESACTIVADA' },
    });
    const codigo = await reservarEn();

    for (const canchaId of [futbol7, desactivada])
      expect(
        (await reubicar(codigo, { canchaId, motivo: MOTIVO }).expect(409)).body
          .message,
      ).toContain('Esa cancha no sirve para esta reserva');
    await quedoComoEstaba(codigo, cancha(1));
  });

  it('pide la cancha y un motivo de 10 a 300 caracteres, y dice qué campo falla', async () => {
    const codigo = await reservarEn();

    const sinDatos = await reubicar(codigo, {}).expect(400);
    const corto = await reubicar(codigo, {
      canchaId: cancha(2),
      motivo: 'Corto',
    }).expect(400);
    const largo = await reubicar(codigo, {
      canchaId: cancha(2),
      motivo: 'a'.repeat(301),
    }).expect(400);

    expect(sinDatos.body.errores).toEqual({
      canchaId: 'Elige la cancha a la que pasa la reserva.',
      motivo: 'Escribe un motivo de 10 a 300 caracteres.',
    });
    expect(corto.body.errores).toEqual({
      motivo: 'Escribe un motivo de 10 a 300 caracteres.',
    });
    expect(largo.body.errores).toEqual({
      motivo: 'Escribe un motivo de 10 a 300 caracteres.',
    });
    await reubicar(codigo, {
      canchaId: cancha(2),
      motivo: 'a'.repeat(300),
    }).expect(200);
  });

  it('rechaza datos que no son de su tipo y campos de más', async () => {
    const codigo = await reservarEn();

    await reubicar(codigo, { canchaId: 'dos', motivo: MOTIVO }).expect(400);
    await reubicar(codigo, { canchaId: 1.5, motivo: MOTIVO }).expect(400);
    await reubicar(codigo, { canchaId: cancha(2), motivo: 12345678901 }).expect(
      400,
    );
    await reubicar(codigo, {
      canchaId: cancha(2),
      motivo: MOTIVO,
      estado: 'CANCELADA',
    }).expect(400);
    await quedoComoEstaba(codigo, cancha(1));
  });

  it.each([
    'CANCELADA',
    'AUSENTE',
    'FINALIZADA',
    'EXPIRADA',
    'PENDIENTE_DE_VALIDACION',
  ] as const)('una reserva %s no se reubica', async (estado) => {
    const codigo = await reservarEn();
    await e.prisma.reserva.update({ where: { codigo }, data: { estado } });

    expect((await opciones(codigo).expect(409)).body.message).toContain(
      'Solo se reubica una reserva pendiente de pago, confirmada o en juego.',
    );
    await reubicar(codigo, { canchaId: cancha(2), motivo: MOTIVO }).expect(409);
    expect((await fila(codigo)).canchaId).toBe(cancha(1));
  });

  it('una pendiente de pago que ya venció se ve expirada y no se reubica', async () => {
    const codigo = await reservarPendiente(await cookieDelTitular(), cancha(1));
    await ahora('18:50');

    expect((await opciones(codigo).expect(409)).body.message).toContain(
      'La reserva está expirada.',
    );
  });

  it('sin sesión, el jugador y administración no reubican; el código malo no existe', async () => {
    const codigo = await reservarEn();
    const jugador = await unJugador();

    await api().get(rutaDeLaReubicacion(codigo)).expect(401);
    await api()
      .post(rutaDeLaReubicacion(codigo))
      .send({ canchaId: cancha(2), motivo: MOTIVO })
      .expect(401);
    for (const cookie of [jugador, e.local.administrador]) {
      await opciones(codigo, cookie).expect(403);
      await reubicar(
        codigo,
        { canchaId: cancha(2), motivo: MOTIVO },
        cookie,
      ).expect(403);
    }
    await opciones('codigo-invalido').expect(404);
    await opciones('ZZZZZZ').expect(404);
    await reubicar('ZZZZZZ', { canchaId: cancha(2), motivo: MOTIVO }).expect(
      404,
    );
    await quedoComoEstaba(codigo, cancha(1));
  });
});
