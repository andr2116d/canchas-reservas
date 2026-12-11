import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { RELOJ } from '../../../src/compartido/aplicacion/reloj.port';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeRecepcionista } from '../../compartido/soporte/sesiones-de-prueba';
import { enLima } from '../fabricas/local-de-reservas';
import {
  MANANA,
  prepararElLocal,
  unJugadorMas,
} from '../fabricas/local-listo';

describe('Quitar los últimos turnos en recepción', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let local: Awaited<ReturnType<typeof prepararElLocal>>;
  let recepcion: string;
  let momento: Date;
  let fecha: string;
  let titularId: number;

  const api = () => request(app.getHttpServer());
  const ahora = (iso: Date) => {
    momento = iso;
  };

  async function guardarReglaDeProduccion() {
    const actual = await api()
      .get('/api/cancelacion/regla')
      .set('Cookie', local.administrador)
      .expect(200);
    await api()
      .put('/api/cancelacion/regla')
      .set('Cookie', local.administrador)
      .send({
        versionLeida: actual.body.vigente?.version ?? null,
        rangos: [
          { desdeHoras: '24', porcentaje: '100', ofreceCredito: true },
          { desdeHoras: '6', porcentaje: '50', ofreceCredito: false },
          { desdeHoras: '0', porcentaje: '0', ofreceCredito: false },
        ],
      })
      .expect(200);
  }

  async function reservar(opciones: {
    turnos: number;
    montoCobrado: string;
    desde?: string;
    dia?: string;
    precioPorHora?: number;
  }) {
    const { turnos, montoCobrado, desde = '18:00', dia = fecha, precioPorHora = 80 } = opciones;
    const { body } = await api()
      .post('/api/recepcion/reservas')
      .set('Cookie', recepcion)
      .send({
        titularId,
        canchaId: local.canchas[0].id,
        fecha: dia,
        desde,
        turnos,
        precio: (turnos * precioPorHora).toFixed(2),
        adelanto: ((turnos * precioPorHora) / 2).toFixed(2),
        cobro: { monto: montoCobrado, metodo: 'EFECTIVO' },
      })
      .expect(201);
    return String(body.codigo);
  }

  beforeEach(async () => {
    fecha = MANANA();
    ahora(enLima(fecha, '17:40'));
    ({ app, prisma } = await crearAppDePrueba((modulo) =>
      modulo.overrideProvider(RELOJ).useValue({ ahora: () => momento }),
    ));
    await limpiarTablas(prisma);
    local = await prepararElLocal(app);
    await guardarReglaDeProduccion();
    recepcion = await sesionDeRecepcionista(app, local.administrador);
    await unJugadorMas(app, 1);
    titularId = (
      await prisma.usuario.findFirstOrThrow({ where: { rol: 'JUGADOR' } })
    ).id;
  });

  afterEach(() => app.close());

  it('en confirmada retiene según regla, libera las horas quitadas y ajusta el saldo del check-in y del historial', async () => {
    const codigo = await reservar({ turnos: 4, montoCobrado: '160.00' }); // 18:00-22:00, precio 320, adelanto 160

    const prevision = await api()
      .get(`/api/recepcion/reservas/${codigo}/quitar-turnos`)
      .set('Cookie', recepcion)
      .query({ cantidad: 2 })
      .expect(200);
    expect(prevision.body).toMatchObject({
      cantidad: 2,
      maximoQuitable: 3,
      precioAnterior: '320.00',
      precioNuevo: '160.00',
      retenido: '80.00',
      aDevolver: '0.00',
      saldoRestante: '80.00',
    });

    await api()
      .post(`/api/recepcion/reservas/${codigo}/quitar-turnos`)
      .set('Cookie', recepcion)
      .send({ cantidad: 2, totalADevolver: '0.00', retenido: '80.00' })
      .expect(200);

    // Las horas 20:00-22:00 ya están libres para otro cliente.
    await reservar({ turnos: 2, montoCobrado: '80.00', desde: '20:00' });

    // En check-in, el saldo debe ser exactamente S/ 80.00 (160 nuevo + 80 retenido - 160 pagado).
    const detalleCheckIn = await api()
      .get(`/api/recepcion/reservas/${codigo}/check-in`)
      .set('Cookie', recepcion)
      .expect(200);
    expect(detalleCheckIn.body).toMatchObject({
      tipo: 'listo',
      precio: '160.00',
      pagado: '80.00',
      saldo: '80.00',
    });

    await api()
      .post(`/api/recepcion/reservas/${codigo}/check-in`)
      .set('Cookie', recepcion)
      .send({ monto: '80.00', metodo: 'EFECTIVO' })
      .expect(200);

    // Finaliza sin faltantes de saldo.
    ahora(enLima(fecha, '19:30'));
    const cierre = await api()
      .get(`/api/recepcion/reservas/${codigo}/finalizacion`)
      .set('Cookie', recepcion)
      .expect(200);
    expect(cierre.body.faltantes).toEqual({});

    // La base impide modificar o borrar el recorte.
    const recorte = await prisma.recorteDeReserva.findFirstOrThrow();
    await expect(
      prisma.recorteDeReserva.delete({ where: { id: recorte.id } }),
    ).rejects.toThrow();

    // El historial registra el recorte como importante.
    const historial = await api()
      .get('/api/historial')
      .set('Cookie', local.administrador)
      .query({ categoria: 'RESERVAS', soloImportantes: 'true' })
      .expect(200);
    expect(
      historial.body.registros.find(
        (r: { accion: string; sujeto: string }) =>
          r.accion === 'RECORTE_DE_TURNOS' && r.sujeto === `Reserva ${codigo}`,
      ),
    ).toBeDefined();
  });

  it('en juego exige validar identidad para devolver en el acto o permite dejar pendiente en Por devolver y sale de caja', async () => {
    const codigo = await reservar({ turnos: 3, montoCobrado: '240.00' }); // 18:00-21:00, pagada entera
    await api()
      .post(`/api/recepcion/reservas/${codigo}/check-in`)
      .set('Cookie', recepcion)
      .send({})
      .expect(200);

    ahora(enLima(fecha, '18:30'));
    // Sin identidad validada, rechaza entregar efectivo en el acto.
    await api()
      .post(`/api/recepcion/reservas/${codigo}/quitar-turnos`)
      .set('Cookie', recepcion)
      .send({
        cantidad: 2,
        totalADevolver: '80.00',
        retenido: '80.00',
        forma: 'DINERO',
        entregaEnElActo: { metodo: 'EFECTIVO' },
      })
      .expect(409);

    // Dejando pendiente, aparece en Por devolver y recepción la entrega saliendo de su caja.
    const { body } = await api()
      .post(`/api/recepcion/reservas/${codigo}/quitar-turnos`)
      .set('Cookie', recepcion)
      .send({
        cantidad: 2,
        totalADevolver: '80.00',
        retenido: '80.00',
        forma: 'DINERO',
      })
      .expect(200);
    expect(body).toMatchObject({
      devolucionEnDinero: '80.00',
      entregadoEnElActo: false,
    });

    const pendientes = await api()
      .get('/api/compensaciones')
      .set('Cookie', recepcion)
      .expect(200);
    const pendiente = pendientes.body.porDevolver.find(
      (item: { recorteId?: number }) => item.recorteId === body.recorteId,
    );
    expect(pendiente).toMatchObject({
      codigo,
      importe: '80.00',
      pendiente: '80.00',
    });

    await api()
      .post(`/api/compensaciones/recortes/${body.recorteId}/devoluciones`)
      .set('Cookie', recepcion)
      .send({ monto: '80.00', metodo: 'EFECTIVO' })
      .expect(200);

    const caja = await api()
      .get('/api/recepcion/caja')
      .set('Cookie', recepcion)
      .expect(200);
    // Cobró 240.00 al reservar y devolvió 80.00 → efectivo esperado 160.00 (16000 céntimos).
    expect(caja.body.efectivoEsperado).toBe(16000);
  });

  it('recortar en crédito habilita el saldo al instante y un recorte seguido de cancelación cuadra sin arbitraje', async () => {
    const jugador = await unJugadorMas(app, 2);
    const otroTitular = (
      await prisma.usuario.findFirstOrThrow({
        where: { rol: 'JUGADOR', id: { not: titularId } },
      })
    ).id;
    titularId = otroTitular;

    const diaLejano = new Date(enLima(fecha, '12:00').getTime() + 3 * 86_400_000).toISOString().slice(0, 10);
    const codigoCredito = await reservar({ turnos: 3, montoCobrado: '240.00', dia: diaLejano });
    await api()
      .post(`/api/recepcion/reservas/${codigoCredito}/quitar-turnos`)
      .set('Cookie', recepcion)
      .send({ cantidad: 1, totalADevolver: '80.00', retenido: '0.00', forma: 'CREDITO' })
      .expect(200);
    const miCredito = await api().get('/api/mi-credito').set('Cookie', jugador).expect(200);
    expect(miCredito.body.disponible).toBe('80.00');

    // Día siguiente 16:00–18:00 (2 h tarifa día S/ 60/h, precio 120, adelanto 60): desde hoy 17:40 faltan ~22-23 h (50%).
    const diaSiguiente = new Date(enLima(fecha, '12:00').getTime() + 86_400_000)
      .toISOString()
      .slice(0, 10);
    const codigoMix = await reservar({
      turnos: 2,
      montoCobrado: '120.00',
      desde: '16:00',
      dia: diaSiguiente,
      precioPorHora: 60,
    });

    // Quita 1 turno (17:00–18:00, adelanto 30, 50% → retiene 15, devuelve 45).
    const recorte = await api()
      .post(`/api/recepcion/reservas/${codigoMix}/quitar-turnos`)
      .set('Cookie', recepcion)
      .send({
        cantidad: 1,
        totalADevolver: '45.00',
        retenido: '15.00',
        forma: 'DINERO',
      })
      .expect(200);
    expect(recorte.body.devolucionEnDinero).toBe('45.00');

    // Cancelar el turno restante (16:00–17:00, pagado aplicable 60, adelanto 30, 50% → retiene 15, devuelve 45).
    // Total: retenido 15 + 15 = 30, devuelto 45 + 45 = 90 (exacto sin arbitraje).
    const prevCancel = await api()
      .get(`/api/recepcion/reservas/${codigoMix}/cancelacion`)
      .set('Cookie', recepcion)
      .query({ motivo: 'A_PEDIDO_DEL_CLIENTE' })
      .expect(200);
    expect(prevCancel.body).toMatchObject({
      pagado: '60.00',
      retenido: '15.00',
      totalADevolver: '45.00',
    });
  });
});
