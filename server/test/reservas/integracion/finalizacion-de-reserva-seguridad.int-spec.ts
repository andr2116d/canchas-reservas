import { usarEscenarioDeAusencias } from '../fabricas/escenario-de-ausencias';

describe('Finalización del turno: seguridad', () => {
  const { e, api, checkIn, fila, ahora, reservar, unJugador } =
    usarEscenarioDeAusencias();

  const ruta = (codigo: string) =>
    `/api/recepcion/reservas/${codigo}/finalizacion`;
  const finalizar = (
    codigo: string,
    datos: object = {},
    cookie = e.recepcion,
  ) => api().post(ruta(codigo)).set('Cookie', cookie).send(datos);

  async function enJuego() {
    const codigo = await reservar();
    await ahora('18:50');
    await checkIn(codigo, { monto: '40.00', metodo: 'EFECTIVO' }).expect(200);
    await ahora('20:25');
    return codigo;
  }

  it('rechaza sin sesión, al jugador y a administración', async () => {
    const codigo = await enJuego();
    const jugador = await unJugador();

    await api().get(ruta(codigo)).expect(401);
    await api().post(ruta(codigo)).send({}).expect(401);
    await api().get(ruta(codigo)).set('Cookie', jugador).expect(403);
    await finalizar(codigo, {}, jugador).expect(403);
    await finalizar(codigo, {}, e.local.administrador).expect(403);
    expect((await fila(codigo)).estado).toBe('EN_JUEGO');
  });

  it('rechaza campos de más, horas sin zona horaria y texto hostil', async () => {
    const codigo = await enJuego();

    await finalizar(codigo, { estado: 'FINALIZADA' }).expect(400);
    const sinZona = await finalizar(codigo, {
      finReal: `${e.fecha}T20:05:00`,
    }).expect(400);
    expect(sinZona.body.errores.finReal).toBe(
      'La hora real debe incluir la zona horaria.',
    );
    await finalizar(codigo, { finReal: 'ayer\u0000' }).expect(400);
    await finalizar(codigo, { finReal: null }).expect(400);
    expect((await fila(codigo)).estado).toBe('EN_JUEGO');
  });

  it('un código inválido, desconocido o enorme responde que no existe', async () => {
    await api()
      .get(ruta('codigo-invalido'))
      .set('Cookie', e.recepcion)
      .expect(404);
    await finalizar('ZZZZZZ').expect(404);
    await finalizar('A'.repeat(500)).expect(404);
  });

  it('el autor es quien tiene la sesión, no lo que llegue en el cuerpo', async () => {
    const codigo = await enJuego();

    await finalizar(codigo, { finalizadaPorId: 1 }).expect(400);
    await finalizar(codigo).expect(201);

    const recepcionista = await e.prisma.usuario.findFirstOrThrow({
      where: { rol: 'RECEPCIONISTA' },
    });
    expect((await fila(codigo)).finalizadaPorId).toBe(recepcionista.id);
  });
});
