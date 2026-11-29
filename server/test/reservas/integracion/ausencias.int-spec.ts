import {
  MOTIVO,
  usarEscenarioDeAusencias,
} from '../fabricas/escenario-de-ausencias';

describe('Ausencia de reserva', () => {
  const {
    e,
    consultar,
    marcar,
    corregir,
    checkIn,
    turnoEnLaAgenda,
    fila,
    historial,
    ahora,
    reservar,
    enLima,
  } = usarEscenarioDeAusencias();

  it('se habilita al terminar la tolerancia: antes no aparece y el server dice desde qué hora', async () => {
    const codigo = await reservar();
    await ahora('19:15');
    expect(await turnoEnLaAgenda()).toMatchObject({ sinLlegar: false });
    expect((await turnoEnLaAgenda()).acciones).not.toContain('MARCAR_AUSENTE');
    expect((await marcar(codigo).expect(409)).body.message).toContain(
      'desde las 19:15',
    );

    e.momento = new Date(e.momento.getTime() + 1);
    for (const cookie of [e.recepcion, e.local.administrador])
      expect(await turnoEnLaAgenda(cookie)).toMatchObject({
        estado: 'CONFIRMADA',
        sinLlegar: true,
        acciones: expect.arrayContaining(['MARCAR_AUSENTE']),
      });
    expect((await consultar(codigo).expect(200)).body).toMatchObject({
      tipo: 'por-marcar',
      codigo,
      pagado: '40.00',
    });
    // El sistema no la marca solo.
    expect((await fila(codigo)).estado).toBe('CONFIRMADA');
  });

  it('lo pagado que muestra es el del turno: un cobro de material va aparte', async () => {
    const codigo = await reservar();
    const { id, titularId } = await fila(codigo);
    await e.prisma.pago.create({
      data: {
        reservaId: id,
        concepto: 'MATERIAL',
        monto: '35.00',
        metodo: 'EFECTIVO',
        registradoPorId: titularId,
        registradoEn: new Date(),
      },
    });
    await ahora('19:20');

    expect((await consultar(codigo).expect(200)).body).toMatchObject({
      pagado: '40.00',
    });
  });

  it('marca la ausencia sin cobrar, bloquea el check-in, avisa al titular y deja un registro importante', async () => {
    const codigo = await reservar();
    await ahora('19:20');

    const { body } = await marcar(codigo).expect(200);

    expect(body).toMatchObject({ tipo: 'marcada', codigo });
    const guardada = await fila(codigo);
    expect(guardada.estado).toBe('AUSENTE');
    expect(guardada.pagos.map(({ concepto }) => concepto)).toEqual([
      'ADELANTO',
    ]);
    expect(guardada.ausencias).toMatchObject([
      { marcadaEn: enLima('19:20'), corregidaEn: null },
    ]);
    expect((await checkIn(codigo).expect(409)).body.message).toContain(
      'La reserva está ausente',
    );
    expect(
      await e.prisma.aviso.findMany({ where: { tipo: 'RESERVA_AUSENTE' } }),
    ).toMatchObject([{ destinatarioId: e.titularId, referencia: codigo }]);
    expect(await historial('AUSENCIA')).toMatchObject([
      { importante: true, sujeto: `Reserva ${codigo}`, accion: 'AUSENCIA' },
    ]);
    expect(await turnoEnLaAgenda()).toMatchObject({
      estado: 'AUSENTE',
      acciones: [],
    });
    expect((await turnoEnLaAgenda(e.local.administrador)).acciones).toEqual([
      'CORREGIR_AUSENCIA',
    ]);
  });

  it('dos marcas a la vez dejan una sola ausencia y un solo aviso', async () => {
    const codigo = await reservar();
    await ahora('19:20');

    const [a, b] = await Promise.all([
      marcar(codigo).expect(200),
      marcar(codigo, e.local.administrador).expect(200),
    ]);

    expect([a.body.tipo, b.body.tipo]).toEqual(
      expect.arrayContaining(['marcada', 'ya-marcada']),
    );
    expect(a.body.marcadaEn).toBe(b.body.marcadaEn);
    expect((await fila(codigo)).ausencias).toHaveLength(1);
    expect(
      await e.prisma.aviso.count({ where: { tipo: 'RESERVA_AUSENTE' } }),
    ).toBe(1);
  });

  it('administración corrige con motivo, la reserva vuelve a confirmada y recepción hace el check-in tarde', async () => {
    const codigo = await reservar();
    await ahora('19:20');
    await marcar(codigo).expect(200);

    await corregir(codigo, { motivo: MOTIVO }, e.recepcion).expect(403);
    expect(
      (await corregir(codigo, { motivo: 'Corto' }).expect(400)).body.errores,
    ).toEqual({ motivo: 'Escribe un motivo de 10 a 300 caracteres.' });
    await ahora('19:30');
    expect((await corregir(codigo).expect(200)).body).toMatchObject({
      tipo: 'corregida',
      codigo,
    });

    expect((await fila(codigo)).ausencias).toMatchObject([
      { corregidaEn: enLima('19:30'), motivoDeCorreccion: MOTIVO },
    ]);
    expect((await corregir(codigo).expect(409)).body.message).toContain(
      'Solo se corrige una reserva marcada como ausente',
    );
    expect(await historial('CORRECCION_DE_AUSENCIA')).toMatchObject([
      {
        importante: true,
        sujeto: `Reserva ${codigo}`,
        detalle: expect.arrayContaining([
          { campo: 'Motivo', antes: null, despues: MOTIVO },
        ]),
      },
    ]);
    expect((await turnoEnLaAgenda()).acciones).toEqual(
      expect.arrayContaining(['CHECK_IN', 'MARCAR_AUSENTE']),
    );
    await checkIn(codigo, { monto: '40.00', metodo: 'EFECTIVO' }).expect(200);
    expect((await fila(codigo)).estado).toBe('EN_JUEGO');
  });

  it('el check-in tardío tras una corrección se cierra cuando termina el turno', async () => {
    const codigo = await reservar();
    await ahora('19:20');
    await marcar(codigo).expect(200);
    await corregir(codigo).expect(200);
    await ahora('20:00');

    expect((await turnoEnLaAgenda()).acciones).not.toContain('CHECK_IN');
    expect((await checkIn(codigo).expect(409)).body.message).toContain(
      'ya terminó',
    );
  });

  it('una reserva corregida se puede volver a marcar y el historial guarda cada ciclo', async () => {
    const codigo = await reservar();
    await ahora('19:20');
    await marcar(codigo).expect(200);
    await corregir(codigo).expect(200);
    await ahora('19:40');

    expect((await marcar(codigo).expect(200)).body.tipo).toBe('marcada');

    expect((await fila(codigo)).ausencias).toHaveLength(2);
    expect(await historial('AUSENCIA')).toHaveLength(2);
    expect(
      await e.prisma.aviso.count({ where: { tipo: 'RESERVA_AUSENTE' } }),
    ).toBe(2);
  });
});
