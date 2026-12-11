import { usarEscenarioDeReubicaciones } from '../fabricas/escenario-de-reubicaciones';

describe('Reubicar una reserva: el registro y los horarios que cambiaron', () => {
  const {
    e,
    MOTIVO,
    api,
    reservarEn,
    reservarPendiente,
    cookieDelTitular,
    opciones,
    reubicar,
    reubicacionesGuardadas,
    historial,
    checkIn,
    marcar,
    corregir,
    ahora,
    enLima,
  } = usarEscenarioDeReubicaciones();
  const cancha = (n: number) => e.local.canchas[n - 1].id;
  const canchaDe = async (accion: string) =>
    (await historial(accion))[0].detalle.find(
      ({ campo }: { campo: string }) => campo === 'Cancha',
    );

  async function cancelarPorFalla(codigo: string) {
    await api()
      .post(`/api/recepcion/reservas/${codigo}/cancelacion`)
      .set('Cookie', e.recepcion)
      .send({
        motivo: 'FALLA_DEL_LOCAL',
        descripcion: 'Se rompió el arco de la cancha.',
        forma: 'CREDITO',
        totalADevolver: '40.00',
      })
      .expect(200);
  }

  it('la separación y la cancelación muestran la cancha que tenía la reserva en cada momento', async () => {
    const codigo = await reservarEn();
    await ahora('18:40');
    await reubicar(codigo, { canchaId: cancha(2), motivo: MOTIVO }).expect(200);
    await ahora('18:50');

    await cancelarPorFalla(codigo);

    expect(await canchaDe('SEPARACION')).toMatchObject({
      despues: 'Cancha 1',
    });
    expect(await canchaDe('CANCELACION')).toMatchObject({
      despues: 'Cancha 2',
    });
    expect(await historial('REUBICACION')).toMatchObject([
      {
        detalle: expect.arrayContaining([
          { campo: 'Cancha', antes: 'Cancha 1', despues: 'Cancha 2' },
        ]),
      },
    ]);
  });

  it('el check-in muestra la cancha reubicada y ya no deja volver a reubicar en juego', async () => {
    const codigo = await reservarEn();
    await ahora('18:55');
    await reubicar(codigo, { canchaId: cancha(2), motivo: MOTIVO }).expect(200);
    await ahora('19:05');
    await checkIn(codigo, { monto: '40.00', metodo: 'EFECTIVO' }).expect(200);
    await ahora('19:30');

    await reubicar(codigo, { canchaId: cancha(1), motivo: MOTIVO }).expect(409);

    expect(await canchaDe('SEPARACION')).toMatchObject({ despues: 'Cancha 1' });
    expect(await canchaDe('CHECK_IN')).toMatchObject({ despues: 'Cancha 2' });
  });

  it('la ausencia muestra la cancha en que se marcó, aunque después se reubique', async () => {
    const codigo = await reservarEn();
    await ahora('19:20');
    await marcar(codigo).expect(200);
    await ahora('19:30');
    await corregir(codigo).expect(200);
    await ahora('19:35');

    await reubicar(codigo, { canchaId: cancha(2), motivo: MOTIVO }).expect(200);

    expect(await canchaDe('AUSENCIA')).toMatchObject({ despues: 'Cancha 1' });
  });

  it('la expiración muestra la cancha que tenía cuando venció', async () => {
    const codigo = await reservarPendiente(await cookieDelTitular(), cancha(1));
    await reubicar(codigo, { canchaId: cancha(2), motivo: MOTIVO }).expect(200);

    await e.prisma.reserva.update({
      where: { codigo },
      data: { estado: 'EXPIRADA', expiradaEn: enLima('18:20') },
    });
    expect(await canchaDe('EXPIRACION')).toMatchObject({ despues: 'Cancha 1' });

    await e.prisma.reserva.update({
      where: { codigo },
      data: { expiradaEn: enLima('18:50') },
    });
    expect(await canchaDe('EXPIRACION')).toMatchObject({ despues: 'Cancha 2' });
  });

  it('una reubicación guardada no se edita ni se borra', async () => {
    const codigo = await reservarEn();
    await reubicar(codigo, { canchaId: cancha(2), motivo: MOTIVO }).expect(200);

    await expect(
      e.prisma
        .$executeRaw`UPDATE reubicacion_de_reserva SET motivo = 'Otro motivo cualquiera'`,
    ).rejects.toThrow('Una reubicación no se edita ni se borra.');
    await expect(e.prisma.reubicacionDeReserva.deleteMany()).rejects.toThrow(
      'Una reubicación no se edita ni se borra.',
    );
    expect(await reubicacionesGuardadas(codigo)).toMatchObject([
      { motivo: MOTIVO },
    ]);
  });

  it('una reserva hecha con un horario que ya cambió se sigue reubicando, porque se compara su rango exacto', async () => {
    const codigo = await reservarEn();
    // Con turnos de dos horas la cuadrícula pasa a 16–18, 18–20 y 20–22: el de 19–20 ya no existe.
    await e.local.guardar('put', '/api/tarifas/FUTBOL_5', {
      precioDia: '120',
      precioNoche: '160',
      duracionDelTurno: '2',
      ofreceTurnoCorto: false,
    });

    const { body } = await opciones(codigo).expect(200);

    expect(body.canchas).toEqual([
      { id: cancha(2), nombre: 'Cancha 2', tieneIluminacion: true },
    ]);
    await reubicar(codigo, { canchaId: cancha(2), motivo: MOTIVO }).expect(200);
    expect(
      (await e.prisma.reserva.findUniqueOrThrow({ where: { codigo } }))
        .canchaId,
    ).toBe(cancha(2));
  });
});
