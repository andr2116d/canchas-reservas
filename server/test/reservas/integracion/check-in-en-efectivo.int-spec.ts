import { subirEvidenciaDePrueba } from '../../compartido/soporte/evidencia-de-prueba';
import { usarEscenarioDeAusencias } from '../fabricas/escenario-de-ausencias';

describe('Check-in con el saldo en efectivo', () => {
  const { e, api, checkIn, turnoEnLaAgenda, fila, ahora } =
    usarEscenarioDeAusencias();

  /** Un turno de S/ 80 con S/ 50.25 pagados por Plin: quedan S/ 29.75, que no se dan en monedas. */
  async function reservarConCentimosSueltos() {
    const ev = await subirEvidenciaDePrueba(e.app, e.recepcion);
    const { body } = await api()
      .post('/api/recepcion/reservas')
      .set('Cookie', e.recepcion)
      .send({
        titularId: e.titularId,
        canchaId: e.local.canchas[0].id,
        fecha: e.fecha,
        desde: '19:00',
        precio: '80.00',
        adelanto: '40.00',
        cobro: {
          monto: '50.25',
          metodo: 'PLIN',
          numeroOperacion: 'PLIN4471',
          evidenciaId: ev.id,
        },
      })
      .expect(201);
    return String(body.codigo);
  }

  it('cobra S/ 29.70 por un saldo de S/ 29.75, deja la reserva pagada y la caja espera lo recibido', async () => {
    const codigo = await reservarConCentimosSueltos();
    await ahora('18:40');

    const exacto = await checkIn(codigo, {
      metodo: 'EFECTIVO',
      monto: '29.75',
    }).expect(400);
    await checkIn(codigo, { metodo: 'EFECTIVO', monto: '29.70' }).expect(200);

    expect(exacto.body.errores.monto).toBe(
      'En efectivo se cobran S/ 29.70: no hay monedas de 1 ni de 5 céntimos.',
    );
    const saldo = (await fila(codigo)).pagos.find(
      ({ concepto }) => concepto === 'SALDO',
    );
    expect(saldo?.monto.toFixed(2)).toBe('29.75');
    expect(saldo?.redondeo.toFixed(2)).toBe('0.05');
    expect((await turnoEnLaAgenda()).saldo).toBe('0.00');
    const caja = await api()
      .get('/api/recepcion/caja')
      .set('Cookie', e.recepcion)
      .expect(200);
    expect(caja.body.efectivoEsperado).toBe(2970);
  });

  it('con Yape cobra los céntimos exactos, sin redondeo', async () => {
    const codigo = await reservarConCentimosSueltos();
    await ahora('18:40');
    const ev = await subirEvidenciaDePrueba(e.app, e.recepcion);

    await checkIn(codigo, {
      metodo: 'YAPE',
      monto: '29.75',
      numeroOperacion: '10203040',
      evidenciaId: ev.id,
    }).expect(200);

    const saldo = (await fila(codigo)).pagos.find(
      ({ concepto }) => concepto === 'SALDO',
    );
    expect(saldo?.monto.toFixed(2)).toBe('29.75');
    expect(saldo?.redondeo.toFixed(2)).toBe('0.00');
  });
});
