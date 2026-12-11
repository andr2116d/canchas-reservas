import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../src/compartido/aplicacion/cifrador.port';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { dentroDe } from '../../compartido/soporte/fechas-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { unBloqueoValido } from '../fabricas/datos-bloqueo';
import { escenarioDeCancelacion } from '../../reservas/fabricas/reserva-para-cancelar';
import { guardarReserva } from '../../reservas/fabricas/reserva-de-prueba';

const MOTIVO_INTERNO = 'Cortocircuito en tablero eléctrico del poste 3';

describe('Aviso por emergencia en cancha', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let escenario: Awaited<ReturnType<typeof escenarioDeCancelacion>>;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    escenario = await escenarioDeCancelacion(app, prisma);
  });
  afterEach(() => app.close());

  const api = () => request(app.getHttpServer());

  const crearReservaEnDosDias = () => {
    const fecha = dentroDe(2);
    return {
      fecha,
      reserva: guardarReserva(prisma, {
        canchaId: escenario.local.canchas[0].id,
        inicio: new Date(`${fecha}T19:00:00.000-05:00`).toISOString(),
        estado: 'CONFIRMADA',
        titularId: escenario.titularId,
      }),
    };
  };

  const bloqueoSobre = (
    fecha: string,
    tipo: 'EMERGENCIA' | 'PROGRAMADO' = 'EMERGENCIA',
  ) =>
    unBloqueoValido({
      canchaIds: [escenario.local.canchas[0].id],
      tipo,
      motivo: MOTIVO_INTERNO,
      desdeFecha: fecha,
      desdeHora: '18:00',
      hastaFecha: fecha,
      hastaHora: '21:00',
    });

  it('avisa por campana, correo y WhatsApp sin exponer el motivo interno del mantenimiento', async () => {
    const { fecha, reserva: promesaReserva } = crearReservaEnDosDias();
    const reserva = await promesaReserva;

    const respuesta = await api()
      .post('/api/bloqueos')
      .set('Cookie', escenario.local.administrador)
      .send(bloqueoSobre(fecha, 'EMERGENCIA'))
      .expect(201);

    expect(respuesta.body.reservasAfectadas).toHaveLength(1);

    const { body: avisos } = await api()
      .get('/api/avisos')
      .set('Cookie', escenario.jugador)
      .expect(200);
    expect(avisos.avisos).toEqual([
      expect.objectContaining({
        tipo: 'RESERVA_AFECTADA_POR_EMERGENCIA',
        referencia: reserva.codigo,
      }),
    ]);

    const cifrador = app.get<Cifrador>(CIFRADOR);
    const correos = await prisma.correoSaliente.findMany();
    expect(correos).toHaveLength(1);
    expect(correos[0].asunto).toBe(
      `Tu reserva ${reserva.codigo} fue afectada por una emergencia`,
    );
    const texto = cifrador.descifrar(correos[0].textoCifrado);
    const html = cifrador.descifrar(correos[0].htmlCifrado);
    expect(texto).toContain('devolución del 100 %');
    expect(texto).toContain('reprogramación sin costo');
    expect(texto).toContain('crédito');
    expect(texto).not.toContain(MOTIVO_INTERNO);
    expect(html).not.toContain(MOTIVO_INTERNO);

    const whatsapps = await prisma.whatsappSaliente.findMany();
    expect(whatsapps).toHaveLength(1);
    expect(whatsapps[0].plantilla).toBe('laprevia_novedad_de_reserva');
    expect(whatsapps[0].estado).toBe('ENVIADO');
    const parametros = cifrador.descifrar(
      whatsapps[0].parametrosCifrados,
      'whatsapp_saliente.parametros_cifrados',
    );
    expect(parametros).toContain(reserva.codigo);
    expect(parametros).not.toContain(MOTIVO_INTERNO);
  });

  it('si el jugador apagó WhatsApp solo manda correo y campana', async () => {
    await api()
      .put('/api/cuenta/avisos-por-whatsapp')
      .set('Cookie', escenario.jugador)
      .send({ acepta: false })
      .expect(204);
    const { fecha, reserva: promesaReserva } = crearReservaEnDosDias();
    const reserva = await promesaReserva;

    await api()
      .post('/api/bloqueos')
      .set('Cookie', escenario.local.administrador)
      .send(bloqueoSobre(fecha, 'EMERGENCIA'))
      .expect(201);

    const correos = await prisma.correoSaliente.findMany();
    expect(correos).toHaveLength(1);
    expect(correos[0].asunto).toBe(
      `Tu reserva ${reserva.codigo} fue afectada por una emergencia`,
    );
    expect(await prisma.whatsappSaliente.count()).toBe(0);
  });

  it('un bloqueo programado que choca con reservas se rechaza y no envía ningún aviso', async () => {
    const { fecha, reserva: promesaReserva } = crearReservaEnDosDias();
    await promesaReserva;

    await api()
      .post('/api/bloqueos')
      .set('Cookie', escenario.local.administrador)
      .send(bloqueoSobre(fecha, 'PROGRAMADO'))
      .expect(409);

    expect(await prisma.aviso.count()).toBe(0);
    expect(await prisma.correoSaliente.count()).toBe(0);
    expect(await prisma.whatsappSaliente.count()).toBe(0);
  });

  it('un jugador no puede crear bloqueos de emergencia ni disparar avisos', async () => {
    const { fecha, reserva: promesaReserva } = crearReservaEnDosDias();
    await promesaReserva;

    await api()
      .post('/api/bloqueos')
      .set('Cookie', escenario.jugador)
      .send(bloqueoSobre(fecha, 'EMERGENCIA'))
      .expect(403);

    expect(await prisma.bloqueoDeCancha.count()).toBe(0);
    expect(await prisma.aviso.count()).toBe(0);
    expect(await prisma.correoSaliente.count()).toBe(0);
  });
});
