import { usarEscenarioDeAusencias } from '../fabricas/escenario-de-ausencias';

describe('Finalización del turno', () => {
  const { e, api, checkIn, fila, ahora, reservar, historial, enLima } =
    usarEscenarioDeAusencias();

  const ruta = (codigo: string) =>
    `/api/recepcion/reservas/${codigo}/finalizacion`;
  const revisar = (codigo: string) =>
    api().get(ruta(codigo)).set('Cookie', e.recepcion);
  const finalizar = (codigo: string, datos: object = {}) =>
    api().post(ruta(codigo)).set('Cookie', e.recepcion).send(datos);

  /** Un turno de 19:00 a 20:00 con el saldo cobrado en el check-in de las 18:50. */
  async function enJuego() {
    const codigo = await reservar();
    await ahora('18:50');
    await checkIn(codigo, { monto: '40.00', metodo: 'EFECTIVO' }).expect(200);
    return codigo;
  }

  it('cierra antes del fin con la hora de la confirmación y conserva el fin programado', async () => {
    const codigo = await enJuego();
    await ahora('19:40');

    expect((await revisar(codigo).expect(200)).body).toMatchObject({
      faltantes: {},
      puedeEditarHora: false,
    });
    await finalizar(codigo).expect(201);

    const reserva = await fila(codigo);
    expect(reserva).toMatchObject({
      estado: 'FINALIZADA',
      finReal: enLima('19:40'),
      finalizadaEn: enLima('19:40'),
      fin: enLima('20:00'),
    });
    expect(reserva.finalizadaPorId).not.toBeNull();
  });

  it('pasado el fin acepta la hora real en que terminaron, entre el check-in y ahora', async () => {
    const codigo = await enJuego();
    await ahora('20:25');

    await finalizar(codigo, { finReal: `${e.fecha}T20:05:00-05:00` }).expect(
      201,
    );

    expect((await fila(codigo)).finReal).toEqual(enLima('20:05'));
  });

  it('no cierra con material entregado sin devolución y dice qué falta', async () => {
    const codigo = await enJuego();
    const adicional = await api()
      .post('/api/adicionales')
      .set('Cookie', e.local.administrador)
      .send({ nombre: 'Chalecos', precio: '15.00' })
      .expect(201);
    await api()
      .post(`/api/recepcion/reservas/${codigo}/material/entregas`)
      .set('Cookie', e.recepcion)
      .send({ adicionalId: Number(adicional.body.id), cantidadEntregada: 2 })
      .expect(200);
    await ahora('19:40');

    const { body } = await finalizar(codigo).expect(409);

    expect(body.errores).toEqual({
      devolucion: 'Falta registrar la devolución del material entregado.',
    });
    expect((await fila(codigo)).estado).toBe('EN_JUEGO');
  });

  it('una finalizada no se vuelve a cerrar ni a hacer check-in', async () => {
    const codigo = await enJuego();
    await ahora('19:40');
    await finalizar(codigo).expect(201);

    expect((await finalizar(codigo).expect(409)).body.message).toBe(
      'La reserva ya se finalizó.',
    );
    await checkIn(codigo).expect(409);
  });

  it('dos cierres a la vez dejan uno solo y un solo registro en el historial', async () => {
    const codigo = await enJuego();
    await ahora('19:40');

    const respuestas = await Promise.all([
      finalizar(codigo),
      finalizar(codigo),
    ]);

    expect(respuestas.map((r) => r.status).sort()).toEqual([201, 409]);
    const registros = await historial('FINALIZACION');
    expect(registros).toHaveLength(1);
    expect(registros[0]).toMatchObject({
      sujeto: `Reserva ${codigo}`,
      importante: false,
    });
    expect(registros[0].autor.id).toBe((await fila(codigo)).finalizadaPorId);
  });
});
