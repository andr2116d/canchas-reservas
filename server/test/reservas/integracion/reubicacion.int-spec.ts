import { usarEscenarioDeReubicaciones } from '../fabricas/escenario-de-reubicaciones';

describe('Reubicar una reserva por una falla del local', () => {
  const {
    e,
    MOTIVO,
    crearCanchas,
    reservarEn,
    reservarPendiente,
    cookieDelTitular,
    bloquear,
    opciones,
    reubicar,
    estadoEnElMapa,
    suReserva,
    reubicacionesGuardadas,
    turnoEnLaAgenda,
    fila,
    historial,
    checkIn,
    ahora,
    enLima,
    unJugador,
  } = usarEscenarioDeReubicaciones();
  const cancha = (n: number) => e.local.canchas[n - 1].id;

  it('ofrece solo canchas operativas del mismo tipo, libres todo el turno, sin bloqueos y con luz de noche', async () => {
    const [sinLuz, ocupada, conBloqueo, desactivada, futbol7] =
      await crearCanchas(
        { nombre: 'Cancha 3', tieneIluminacion: false },
        { nombre: 'Cancha 4' },
        { nombre: 'Cancha 5' },
        { nombre: 'Cancha 6' },
        { nombre: 'Cancha 7', tipo: 'FUTBOL_7' },
      );
    await e.prisma.cancha.update({
      where: { id: desactivada },
      data: { estado: 'DESACTIVADA' },
    });
    const codigo = await reservarEn();
    await reservarEn({ canchaId: ocupada });
    await bloquear(conBloqueo, '19:30', '20:30');

    const { body } = await opciones(codigo).expect(200);

    expect(body.canchas).toEqual([
      { id: cancha(2), nombre: 'Cancha 2', tieneIluminacion: true },
    ]);
    expect(body.reserva).toEqual({
      codigo,
      estado: 'CONFIRMADA',
      cliente: expect.any(String),
      cancha: 'Cancha 1',
      fecha: e.fecha,
      desde: '19:00',
      hasta: '20:00',
    });
    expect([sinLuz, futbol7]).not.toContain(body.canchas[0].id);
  });

  it('en un turno de día también sirve una cancha sin luz', async () => {
    const [sinLuz] = await crearCanchas({
      nombre: 'Cancha 3',
      tieneIluminacion: false,
    });
    await ahora('15:00');
    const codigo = await reservarEn({ desde: '16:00' });

    const { body } = await opciones(codigo).expect(200);

    expect(body.canchas.map(({ id }: { id: number }) => id)).toEqual([
      cancha(2),
      sinLuz,
    ]);
  });

  it('pasa la reserva a la cancha elegida: conserva fecha, horario, precio y pagos, y deja todo registrado', async () => {
    const codigo = await reservarEn();
    const antes = await fila(codigo);

    const { body } = await reubicar(codigo, {
      canchaId: cancha(2),
      motivo: `  ${MOTIVO}  `,
    }).expect(200);

    expect(body).toEqual({
      tipo: 'reubicada',
      codigo,
      canchaAnterior: 'Cancha 1',
      canchaNueva: 'Cancha 2',
      reubicadaEn: e.momento.toISOString(),
    });
    const despues = await fila(codigo);
    expect(despues).toMatchObject({
      canchaId: cancha(2),
      estado: 'CONFIRMADA',
      inicio: antes.inicio,
      fin: antes.fin,
      precio: antes.precio,
      adelanto: antes.adelanto,
    });
    expect(despues.pagos).toEqual(antes.pagos);
    const recepcionista = await e.prisma.usuario.findFirstOrThrow({
      where: { rol: 'RECEPCIONISTA' },
    });
    expect(await reubicacionesGuardadas(codigo)).toMatchObject([
      {
        canchaAnterior: 'Cancha 1',
        canchaNueva: 'Cancha 2',
        motivo: MOTIVO,
        reubicadaEn: e.momento,
        reubicadaPorId: recepcionista.id,
      },
    ]);
    expect(await turnoEnLaAgenda()).toMatchObject({
      codigo,
      cancha: { nombre: 'Cancha 2' },
    });
  });

  it('la cancha anterior queda libre en ese horario y la nueva ocupada', async () => {
    const codigo = await reservarEn();
    expect((await estadoEnElMapa('19:00')).get(cancha(1))).toBe('OCUPADO');

    await reubicar(codigo, { canchaId: cancha(2), motivo: MOTIVO }).expect(200);

    const mapa = await estadoEnElMapa('19:00');
    expect(mapa.get(cancha(1))).toBe('DISPONIBLE');
    expect(mapa.get(cancha(2))).toBe('OCUPADO');
  });

  it('si la cancha anterior estaba bloqueada, sigue bloqueada al reubicar', async () => {
    const codigo = await reservarEn();
    await bloquear(cancha(1), '19:00', '20:00');

    await reubicar(codigo, { canchaId: cancha(2), motivo: MOTIVO }).expect(200);

    expect((await estadoEnElMapa('19:00')).get(cancha(1))).toBe(
      'MANTENIMIENTO',
    );
  });

  it('el titular ve en su ticket la cancha nueva, la anterior y el motivo, y le llega un aviso', async () => {
    const codigo = await reservarEn();
    expect((await suReserva(codigo)).reubicacion).toBeNull();
    await ahora('18:30');

    await reubicar(codigo, { canchaId: cancha(2), motivo: MOTIVO }).expect(200);

    expect(await suReserva(codigo)).toMatchObject({
      cancha: { nombre: 'Cancha 2' },
      reubicacion: {
        canchaAnterior: 'Cancha 1',
        reubicadaEn: e.momento.toISOString(),
        motivo: MOTIVO,
      },
    });
    expect(
      await e.prisma.aviso.findMany({ where: { tipo: 'RESERVA_REUBICADA' } }),
    ).toMatchObject([{ destinatarioId: e.titularId, referencia: codigo }]);
  });

  it('si se reubica dos veces, el ticket muestra solo la última', async () => {
    const [tercera] = await crearCanchas({ nombre: 'Cancha 3' });
    const codigo = await reservarEn();
    await reubicar(codigo, { canchaId: cancha(2), motivo: MOTIVO }).expect(200);
    await ahora('18:40');

    await reubicar(codigo, {
      canchaId: tercera,
      motivo: 'También falló la Cancha 2.',
    }).expect(200);

    const { reubicacion, cancha: actual } = await suReserva(codigo);
    expect(actual.nombre).toBe('Cancha 3');
    expect(reubicacion).toMatchObject({
      canchaAnterior: 'Cancha 2',
      motivo: 'También falló la Cancha 2.',
    });
    expect(await reubicacionesGuardadas(codigo)).toHaveLength(2);
  });

  it('cada reubicación entra al historial con la cancha anterior, la nueva, el motivo y quién; la separación sigue en su cancha original', async () => {
    const codigo = await reservarEn();
    await reubicar(codigo, { canchaId: cancha(2), motivo: MOTIVO }).expect(200);

    expect(await historial('REUBICACION')).toMatchObject([
      {
        importante: false,
        sujeto: `Reserva ${codigo}`,
        accion: 'REUBICACION',
        detalle: expect.arrayContaining([
          { campo: 'Cancha', antes: 'Cancha 1', despues: 'Cancha 2' },
          { campo: 'Motivo', antes: null, despues: MOTIVO },
        ]),
      },
    ]);
    expect(await historial('SEPARACION')).toMatchObject([
      {
        detalle: expect.arrayContaining([
          { campo: 'Cancha', antes: null, despues: 'Cancha 1' },
        ]),
      },
    ]);
  });

  it('un turno que ya empezó se reubica hasta que termina', async () => {
    const codigo = await reservarEn();
    await ahora('19:30');

    await reubicar(codigo, { canchaId: cancha(2), motivo: MOTIVO }).expect(200);
    await ahora('20:00');

    expect((await opciones(codigo).expect(409)).body.message).toBe(
      'El turno ya terminó: ya no se puede reubicar la reserva.',
    );
    expect((await fila(codigo)).canchaId).toBe(cancha(2));
  });

  it('una reserva en juego ya no se reubica', async () => {
    const codigo = await reservarEn();
    await ahora('19:05');
    await checkIn(codigo, { monto: '40.00', metodo: 'EFECTIVO' }).expect(200);
    await ahora('19:30');

    expect((await opciones(codigo).expect(409)).body.message).toBe(
      'La reserva está en juego. Solo se reubica una reserva pendiente de pago o confirmada.',
    );
    await reubicar(codigo, { canchaId: cancha(2), motivo: MOTIVO }).expect(409);
    expect((await fila(codigo)).canchaId).toBe(cancha(1));
  });

  it('administración también puede consultar opciones y reubicar una reserva', async () => {
    const codigo = await reservarEn();
    const admin = await e.prisma.usuario.findFirstOrThrow({
      where: { rol: 'ADMINISTRADOR' },
    });

    expect(
      (await opciones(codigo, e.local.administrador).expect(200)).body.canchas,
    ).toHaveLength(1);
    await reubicar(
      codigo,
      { canchaId: cancha(2), motivo: MOTIVO },
      e.local.administrador,
    ).expect(200);

    expect((await fila(codigo)).canchaId).toBe(cancha(2));
    expect(await reubicacionesGuardadas(codigo)).toMatchObject([
      { canchaAnterior: 'Cancha 1', canchaNueva: 'Cancha 2', reubicadaPorId: admin.id },
    ]);
  });

  it('una pendiente de pago se reubica y conserva su vencimiento', async () => {
    const codigo = await reservarPendiente(await cookieDelTitular(), cancha(1));
    const antes = await fila(codigo);

    await reubicar(codigo, { canchaId: cancha(2), motivo: MOTIVO }).expect(200);

    expect(await fila(codigo)).toMatchObject({
      estado: 'PENDIENTE_DE_PAGO',
      venceEn: antes.venceEn,
      canchaId: cancha(2),
    });
  });

  it('una pendiente vencida que ocupaba la cancha de destino se expira y su titular recibe el aviso', async () => {
    const cookieDelOtro = await unJugador();
    const otro = await e.prisma.usuario.findFirstOrThrow({
      where: { rol: 'JUGADOR', id: { not: e.titularId } },
    });
    const vencida = await reservarPendiente(cookieDelOtro, cancha(2));
    const codigo = await reservarEn();
    await ahora('19:10');

    expect((await opciones(codigo).expect(200)).body.canchas).toHaveLength(1);
    await reubicar(codigo, { canchaId: cancha(2), motivo: MOTIVO }).expect(200);

    expect(await fila(vencida)).toMatchObject({
      estado: 'EXPIRADA',
      expiradaEn: enLima('19:10'),
    });
    expect(
      await e.prisma.aviso.findMany({ where: { tipo: 'RESERVA_VENCIDA' } }),
    ).toMatchObject([{ destinatarioId: otro.id, referencia: vencida }]);
  });
});
