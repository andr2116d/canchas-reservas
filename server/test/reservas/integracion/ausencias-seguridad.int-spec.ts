import {
  MOTIVO,
  usarEscenarioDeAusencias,
} from '../fabricas/escenario-de-ausencias';

describe('Ausencia de reserva: concurrencia y seguridad', () => {
  const {
    e,
    api,
    ruta,
    consultar,
    marcar,
    corregir,
    checkIn,
    fila,
    ahora,
    reservar,
    unJugador,
    enLima,
  } = usarEscenarioDeAusencias();

  it('el check-in tardío y una nueva marca a la vez dejan solo la primera', async () => {
    const codigo = await reservar();
    await ahora('19:20');
    await marcar(codigo).expect(200);
    await corregir(codigo).expect(200);

    const [entrada, ausencia] = await Promise.all([
      checkIn(codigo, { monto: '40.00', metodo: 'EFECTIVO' }),
      marcar(codigo),
    ]);

    const { estado, pagos } = await fila(codigo);
    const [gano, perdio, mensaje] =
      estado === 'EN_JUEGO'
        ? [entrada, ausencia, 'La reserva está en juego']
        : [ausencia, entrada, 'La reserva está ausente'];
    expect(['EN_JUEGO', 'AUSENTE']).toContain(estado);
    expect(gano.status).toBe(200);
    expect(perdio.status).toBe(409);
    expect(perdio.body.message).toContain(mensaje);
    expect(pagos.filter(({ concepto }) => concepto === 'SALDO')).toHaveLength(
      estado === 'EN_JUEGO' ? 1 : 0,
    );
  });

  it('rechaza sin sesión, al jugador, campos extra y códigos inválidos', async () => {
    const codigo = await reservar();
    const jugador = await unJugador();
    await ahora('19:20');

    await api().post(ruta(codigo)).send({}).expect(401);
    await marcar(codigo, jugador).expect(403);
    await consultar(codigo, jugador).expect(403);
    await corregir(codigo, { motivo: MOTIVO }, jugador).expect(403);
    await corregir(codigo, { motivo: MOTIVO, estado: 'CONFIRMADA' }).expect(
      400,
    );
    await consultar('codigo-invalido').expect(404);
    await marcar('ZZZZZZ').expect(404);
    expect((await fila(codigo)).ausencias).toHaveLength(0);
  });

  it('solo marca reservas confirmadas y rechaza cada otro estado con su motivo', async () => {
    const codigo = await reservar();
    await ahora('19:20');

    for (const estado of [
      'PENDIENTE_DE_PAGO',
      'PENDIENTE_DE_VALIDACION',
      'EN_JUEGO',
      'CANCELADA',
      'EXPIRADA',
      'FINALIZADA',
    ] as const) {
      await e.prisma.reserva.update({
        where: { codigo },
        data: {
          estado,
          venceEn: estado === 'PENDIENTE_DE_PAGO' ? enLima('23:00') : null,
        },
      });
      expect((await marcar(codigo).expect(409)).body.message).toContain(
        'Solo se puede marcar como ausente una reserva confirmada',
      );
    }
    expect((await fila(codigo)).ausencias).toHaveLength(0);
  });
});
