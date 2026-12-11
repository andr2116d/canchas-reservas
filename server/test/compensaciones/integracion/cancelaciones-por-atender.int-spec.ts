import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeRecepcionista } from '../../compartido/soporte/sesiones-de-prueba';
import { unJugadorValido } from '../../usuarios/fabricas/datos-registro-jugador';
import { escenarioDeCancelacion } from '../../reservas/fabricas/reserva-para-cancelar';
import { guardarReserva } from '../../reservas/fabricas/reserva-de-prueba';
import { VERSION_LEGAL_DEL_REGISTRO } from '../../../src/modulos/usuarios/dominio/aceptacion-legal-registro';

const HORA = 3_600_000;

describe('Cancelaciones por atender', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let e: Awaited<ReturnType<typeof escenarioDeCancelacion>>;
  let recepcion: string;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    e = await escenarioDeCancelacion(app, prisma);
    recepcion = await sesionDeRecepcionista(app, e.local.administrador);
  });
  afterEach(() => app.close());

  const api = () => request(app.getHttpServer());
  const bloquear = (
    canchaId: number,
    desdeHoras: number,
    horas: number,
    tipo: 'EMERGENCIA' | 'PROGRAMADO' = 'EMERGENCIA',
  ) =>
    prisma.bloqueoDeCancha.create({
      data: {
        canchaId,
        tipo,
        motivo: 'Se rompió la malla del arco.',
        inicio: new Date(Date.now() + desdeHoras * HORA),
        fin: new Date(Date.now() + (desdeHoras + horas) * HORA),
        creadoPorId: e.titularId,
      },
    });

  it('lista las reservas por jugar que se cruzan con una emergencia, con el motivo para el personal', async () => {
    const afectada = await e.reservaEn(5);
    await e.reservaEn(30);
    await bloquear(e.local.canchas[0].id, 4, 2);
    await bloquear(e.local.canchas[0].id, 29, 2, 'PROGRAMADO');

    const { body } = await api()
      .get('/api/compensaciones/emergencias')
      .set('Cookie', recepcion)
      .expect(200);

    expect(body.afectadas).toHaveLength(1);
    expect(body.afectadas[0]).toMatchObject({
      codigo: afectada.codigo,
      estado: 'CONFIRMADA',
      bloqueo: { motivo: 'Se rompió la malla del arco.' },
    });
    expect(body.afectadas[0]).toHaveProperty('cliente.nombre');
  });

  it('una emergencia liberada antes del turno ya no lo afecta, y una cancelada ya no aparece', async () => {
    const reserva = await e.reservaEn(5);
    const bloqueo = await bloquear(e.local.canchas[0].id, 1, 10);
    await prisma.bloqueoDeCancha.update({
      where: { id: bloqueo.id },
      data: { liberadoEn: new Date(Date.now() + 2 * HORA) },
    });
    const otra = await e.reservaEn(20);
    await bloquear(e.local.canchas[0].id, 19, 3);
    await api()
      .post(`/api/recepcion/reservas/${otra.codigo}/cancelacion`)
      .set('Cookie', recepcion)
      .send({ motivo: 'A_PEDIDO_DEL_CLIENTE', totalADevolver: '0.00' })
      .expect(200);

    const { body } = await api()
      .get('/api/compensaciones/emergencias')
      .set('Cookie', recepcion)
      .expect(200);

    expect(
      body.afectadas.map((r: { codigo: string }) => r.codigo),
    ).not.toContain(reserva.codigo);
    expect(body.afectadas).toEqual([]);
  });

  it('busca al cliente por documento o por celular y trae sus reservas por jugar', async () => {
    const reserva = await e.reservaEn(30);
    const { numeroDocumento, celular } = unJugadorValido({
      correo: 'jugador.1@gmail.com',
      numeroDocumento: '40000001',
    });

    const porDocumento = await api()
      .post('/api/compensaciones/clientes')
      .set('Cookie', recepcion)
      .send({ tipoDocumento: 'DNI', numeroDocumento })
      .expect(200);
    const porCelular = await api()
      .post('/api/compensaciones/clientes')
      .set('Cookie', e.local.administrador)
      .send({ celular })
      .expect(200);

    expect(porDocumento.body.clientes).toHaveLength(1);
    expect(
      porDocumento.body.clientes[0].proximas.map(
        (r: { codigo: string }) => r.codigo,
      ),
    ).toEqual([reserva.codigo]);
    expect(porCelular.body.clientes[0].cliente.numeroDocumento).toBe(
      numeroDocumento,
    );
  });

  it('con la ficha sin cuenta y la cuenta web del mismo documento, trae las dos con sus propias reservas', async () => {
    const documento = '83417356';
    const ficha = await api()
      .post('/api/recepcion/clientes')
      .set('Cookie', recepcion)
      .send({
        nombres: 'Ana',
        apellidos: 'Ramos Vega',
        tipoDocumento: 'DNI',
        numeroDocumento: documento,
        fechaNacimiento: '1993-05-14',
        celular: '921345678',
        versionDelAviso: VERSION_LEGAL_DEL_REGISTRO,
      })
      .expect(201);
    await api()
      .post('/api/jugadores')
      .send(
        unJugadorValido({
          numeroDocumento: documento,
          correo: 'ana.ramos@example.test',
        }),
      )
      .expect(201);
    const cuentaWeb = await prisma.usuario.findFirstOrThrow({
      where: { rol: 'JUGADOR', contrasenaHash: { not: null } },
      orderBy: { id: 'desc' },
    });
    const reservaEn = (horas: number, titularId: number) =>
      guardarReserva(prisma, {
        canchaId: e.local.canchas[0].id,
        inicio: new Date(Date.now() + horas * HORA).toISOString(),
        titularId,
      });
    const enRecepcion = await reservaEn(30, Number(ficha.body.cliente.id));
    const web = await reservaEn(32, cuentaWeb.id);

    const { body } = await api()
      .post('/api/compensaciones/clientes')
      .set('Cookie', recepcion)
      .send({ tipoDocumento: 'DNI', numeroDocumento: documento })
      .expect(200);

    const codigos = (tieneCuenta: boolean) =>
      (
        body.clientes as {
          cliente: { tieneCuenta: boolean };
          proximas: { codigo: string }[];
        }[]
      )
        .filter(({ cliente }) => cliente.tieneCuenta === tieneCuenta)
        .map(({ proximas }) => proximas.map(({ codigo }) => codigo));
    expect(body.clientes).toHaveLength(2);
    expect(codigos(true)).toEqual([[web.codigo]]);
    expect(codigos(false)).toEqual([[enRecepcion.codigo]]);
    expect(JSON.stringify(body)).not.toMatch(/"id"/);
  });

  it('una búsqueda con documento y celular a la vez, o sin datos, responde 400 con su motivo', async () => {
    const ambos = await api()
      .post('/api/compensaciones/clientes')
      .set('Cookie', recepcion)
      .send({
        tipoDocumento: 'DNI',
        numeroDocumento: '40000001',
        celular: '987654321',
      })
      .expect(400);
    await api()
      .post('/api/compensaciones/clientes')
      .set('Cookie', e.jugador)
      .send({ celular: '987654321' })
      .expect(403);

    expect(ambos.body.errores.numeroDocumento).toBe(
      'Busca por documento o por celular.',
    );
  });
});
