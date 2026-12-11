import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { RELOJ } from '../../../src/compartido/aplicacion/reloj.port';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { subirEvidenciaDePrueba } from '../../compartido/soporte/evidencia-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeRecepcionista } from '../../compartido/soporte/sesiones-de-prueba';
import { enLima } from '../fabricas/local-de-reservas';
import { MANANA, prepararElLocal, unJugadorMas } from '../fabricas/local-listo';

describe('Cobro de material en recepción', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let recepcion: string;
  let admin: string;
  let fecha: string;
  let codigo: string;
  let adicionalId: number;

  const api = () => request(app.getHttpServer());
  const material = (operacion: string, datos: object) =>
    api()
      .post(`/api/recepcion/reservas/${codigo}/material/${operacion}`)
      .set('Cookie', recepcion)
      .send(datos);
  const reserva = () =>
    prisma.reserva.findUniqueOrThrow({
      where: { codigo },
      include: {
        pagos: { orderBy: { id: 'asc' } },
        devolucionDeMaterial: true,
      },
    });

  beforeEach(async () => {
    fecha = MANANA();
    let ahora = enLima(fecha, '18:45');
    ({ app, prisma } = await crearAppDePrueba((modulo) =>
      modulo.overrideProvider(RELOJ).useValue({ ahora: () => ahora }),
    ));
    await limpiarTablas(prisma);
    const local = await prepararElLocal(app);
    admin = local.administrador;
    recepcion = await sesionDeRecepcionista(app, admin);
    await unJugadorMas(app, 1);
    const titular = await prisma.usuario.findFirstOrThrow({
      where: { rol: 'JUGADOR' },
    });
    const adicional = await api()
      .post('/api/adicionales')
      .set('Cookie', admin)
      .send({ nombre: 'Conos de entrenamiento', precio: '15.00' })
      .expect(201);
    adicionalId = Number(adicional.body.id);
    const evAdelanto = await subirEvidenciaDePrueba(app, recepcion);
    const creada = await api()
      .post('/api/recepcion/reservas')
      .set('Cookie', recepcion)
      .send({
        titularId: titular.id,
        canchaId: local.canchas[0].id,
        fecha,
        desde: '19:00',
        precio: '80.00',
        adelanto: '40.00',
        cobro: {
          monto: '40.00',
          metodo: 'YAPE',
          numeroOperacion: '40160001',
          evidenciaId: evAdelanto.id,
        },
      })
      .expect(201);
    codigo = String(creada.body.codigo);
    ahora = enLima(fecha, '18:55');
    await api()
      .post(`/api/recepcion/reservas/${codigo}/check-in`)
      .set('Cookie', recepcion)
      .send({ monto: '40.00', metodo: 'EFECTIVO' })
      .expect(200);
    await material('entregas', { adicionalId, cantidadEntregada: 2 }).expect(
      200,
    );
  });

  afterEach(() => app.close());

  const devolver = (decisionDelCargo: string) =>
    material('devolucion', {
      decisionDelCargo,
      materiales: [{ adicionalId, devueltasEnBuenEstado: 1 }],
    });
  const cobrar = (datos: object) => material('cobro', datos);

  it('valida importe y operación y registra un único movimiento con dos intentos simultáneos', async () => {
    await devolver('ACEPTADO').expect(201);
    await cobrar({ monto: '14.99', metodo: 'EFECTIVO' }).expect(400);
    await cobrar({ monto: '15.01', metodo: 'EFECTIVO' }).expect(400);
    await cobrar({ monto: '15.00', metodo: 'YAPE' }).expect(400);
    await cobrar({ monto: '15.00', metodo: 'PLIN' }).expect(400);
    const evDup = await subirEvidenciaDePrueba(app, recepcion);
    await cobrar({
      monto: '15.00',
      metodo: 'PLIN',
      numeroOperacion: ' 40160001 ',
      evidenciaId: evDup.id,
    }).expect(409);
    const antes = await reserva();
    expect(antes.pagos.map(({ concepto }) => concepto)).toEqual([
      'ADELANTO',
      'SALDO',
    ]);
    expect(antes.devolucionDeMaterial?.estadoDelCargo).toBe('PENDIENTE');

    const evMaterial = await subirEvidenciaDePrueba(app, recepcion);
    const datos = {
      monto: '15.00',
      metodo: 'YAPE',
      numeroOperacion: '15160002',
      evidenciaId: evMaterial.id,
    };
    const respuestas = await Promise.all([cobrar(datos), cobrar(datos)]);
    expect(
      respuestas.map(({ status }) => status).sort((a, b) => a - b),
    ).toEqual([201, 409]);
    expect(respuestas.find(({ status }) => status === 201)?.body).toMatchObject(
      {
        estadoDelCargo: 'COBRADO',
        total: '15.00',
        decisionDelCargo: 'ACEPTADO',
      },
    );
    const despues = await reserva();
    expect(despues.devolucionDeMaterial?.estadoDelCargo).toBe('COBRADO');
    expect(
      despues.pagos.map(({ concepto, monto }) => [concepto, monto.toFixed(2)]),
    ).toEqual([
      ['ADELANTO', '40.00'],
      ['SALDO', '40.00'],
      ['MATERIAL', '15.00'],
    ]);
    expect(despues.pagos[2].numeroOperacion).toBe('15160002');
    const agenda = await api()
      .get('/api/agenda')
      .query({ fecha })
      .set('Cookie', recepcion)
      .expect(200);
    expect(agenda.body.turnos).toEqual([
      expect.objectContaining({
        codigo,
        pagado: '80.00',
        saldo: '0.00',
        acciones: expect.arrayContaining(['GESTIONAR_MATERIAL']),
      }),
    ]);
    const agendaDeAdministracion = await api()
      .get('/api/agenda')
      .query({ fecha })
      .set('Cookie', admin)
      .expect(200);
    expect(agendaDeAdministracion.body.turnos[0].acciones).not.toContain(
      'GESTIONAR_MATERIAL',
    );
    const historial = await api()
      .get('/api/historial')
      .set('Cookie', admin)
      .query({
        categoria: 'RESERVAS',
        accion: 'COBRO_DE_MATERIAL',
        soloImportantes: true,
      })
      .expect(200);
    expect(historial.body.registros).toEqual([
      expect.objectContaining({
        accion: 'COBRO_DE_MATERIAL',
        importante: true,
        sujeto: `Reserva ${codigo}`,
        detalle: expect.arrayContaining([
          expect.objectContaining({ despues: 'S/ 15.00' }),
        ]),
      }),
    ]);
  });

  it('deja pendiente el cargo rechazado y conserva los pagos de cancha', async () => {
    await devolver('RECHAZADO').expect(201);
    await cobrar({ monto: '15.00', metodo: 'EFECTIVO' }).expect(409);
    const guardada = await reserva();
    expect(guardada.devolucionDeMaterial).toMatchObject({
      estadoDelCargo: 'PENDIENTE',
      decisionDelCargo: 'RECHAZADO',
    });
    expect(guardada.pagos.map(({ concepto }) => concepto)).toEqual([
      'ADELANTO',
      'SALDO',
    ]);
  });
});
