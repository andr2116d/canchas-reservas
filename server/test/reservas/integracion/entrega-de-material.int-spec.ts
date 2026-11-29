import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { RELOJ } from '../../../src/compartido/aplicacion/reloj.port';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeRecepcionista } from '../../compartido/soporte/sesiones-de-prueba';
import { enLima } from '../fabricas/local-de-reservas';
import { MANANA, prepararElLocal, unJugadorMas } from '../fabricas/local-listo';

describe('Entrega de material en reserva', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let local: Awaited<ReturnType<typeof prepararElLocal>>;
  let recepcion: string;
  let jugadorCookie: string;
  let momento: Date;
  let fecha: string;
  let titularId: number;
  let adicionalId: number;

  const api = () => request(app.getHttpServer());
  const consultar = (codigo: string, cookie = recepcion) =>
    api()
      .get(`/api/recepcion/reservas/${codigo}/material`)
      .set('Cookie', cookie);
  const entregar = (codigo: string, body: object, cookie = recepcion) =>
    api()
      .post(`/api/recepcion/reservas/${codigo}/material/entregas`)
      .set('Cookie', cookie)
      .send(body);
  const quitar = (codigo: string, id: number, cookie = recepcion) =>
    api()
      .delete(`/api/recepcion/reservas/${codigo}/material/entregas/${id}`)
      .set('Cookie', cookie);

  async function crearReservaConfirmada() {
    const { body } = await api()
      .post('/api/recepcion/reservas')
      .set('Cookie', recepcion)
      .send({
        titularId,
        canchaId: local.canchas[0].id,
        fecha,
        desde: '19:00',
        precio: '80.00',
        adelanto: '40.00',
        cobro: { monto: '40.00', metodo: 'EFECTIVO' },
      })
      .expect(201);
    return String(body.codigo);
  }

  async function pasarAEnJuego(codigo: string) {
    momento = enLima(fecha, '18:55');
    await api()
      .post(`/api/recepcion/reservas/${codigo}/check-in`)
      .set('Cookie', recepcion)
      .send({ monto: '40.00', metodo: 'EFECTIVO' })
      .expect(200);
  }

  beforeEach(async () => {
    fecha = MANANA();
    momento = enLima(fecha, '18:45');
    ({ app, prisma } = await crearAppDePrueba((modulo) =>
      modulo.overrideProvider(RELOJ).useValue({ ahora: () => momento }),
    ));
    await limpiarTablas(prisma);
    local = await prepararElLocal(app);
    recepcion = await sesionDeRecepcionista(app, local.administrador);
    jugadorCookie = await unJugadorMas(app, 1);
    titularId = (
      await prisma.usuario.findFirstOrThrow({ where: { rol: 'JUGADOR' } })
    ).id;
    const adicional = await api()
      .post('/api/adicionales')
      .set('Cookie', local.administrador)
      .send({ nombre: 'Chalecos', precio: '15.00' })
      .expect(201);
    adicionalId = Number(adicional.body.id);
  });

  afterEach(() => app.close());

  it('restringe el acceso solo al permiso de recepción', async () => {
    const codigo = await crearReservaConfirmada();
    await api().get(`/api/recepcion/reservas/${codigo}/material`).expect(401);
    await consultar(codigo, jugadorCookie).expect(403);
    await consultar(codigo, local.administrador).expect(403);
    await consultar(codigo, recepcion).expect(200);
  });

  it('solo permite entregar cuando la reserva está EN_JUEGO', async () => {
    const codigo = await crearReservaConfirmada();
    const respuesta = await entregar(codigo, {
      adicionalId,
      cantidadEntregada: 4,
    }).expect(409);
    expect(respuesta.body.message).toContain('en juego');
  });

  it('registra, corrige y quita entregas con trazabilidad y protege el catálogo', async () => {
    const codigo = await crearReservaConfirmada();
    await pasarAEnJuego(codigo);

    await entregar(codigo, { adicionalId, cantidadEntregada: 4 }).expect(200);
    await entregar(codigo, { adicionalId, cantidadEntregada: 6 }).expect(200);

    // No se puede eliminar del catálogo un adicional ya entregado.
    await api()
      .delete(`/api/adicionales/${adicionalId}`)
      .set('Cookie', local.administrador)
      .expect(409);

    // Si se desactiva en catálogo, aún permite corregir su cantidad en el turno activo.
    await api()
      .post(`/api/adicionales/${adicionalId}/desactivacion`)
      .set('Cookie', local.administrador)
      .expect(204);
    await entregar(codigo, { adicionalId, cantidadEntregada: 3 }).expect(200);

    const trasQuitar = await quitar(codigo, adicionalId).expect(200);
    expect(trasQuitar.body).toEqual([]);

    const cambios = await prisma.cambioDeMaterialEntregado.findMany({
      orderBy: { id: 'asc' },
    });
    expect(
      cambios.map((c) => [c.accion, c.cantidadAnterior, c.cantidadNueva]),
    ).toEqual([
      ['ALTA', null, 4],
      ['EDICION', 4, 6],
      ['EDICION', 6, 3],
      ['RETIRO', 3, null],
    ]);

    const historial = await api()
      .get('/api/historial')
      .set('Cookie', local.administrador)
      .query({ categoria: 'RESERVAS' })
      .expect(200);
    const deMaterial = (
      historial.body.registros as Array<{
        accion: string;
        sujeto: string;
        autor: { nombre: string } | null;
        ocurridoEn: string;
        detalle: Array<{
          campo: string;
          antes: string | null;
          despues: string;
        }>;
      }>
    ).filter((r) =>
      [
        'ENTREGA_DE_MATERIAL',
        'CORRECCION_DE_MATERIAL',
        'RETIRO_DE_MATERIAL',
      ].includes(r.accion),
    );
    expect(deMaterial).toHaveLength(4);
    expect(deMaterial[0].sujeto).toBe(`Reserva ${codigo}`);
    expect(deMaterial[0].autor?.nombre).toBeTruthy();
    expect(deMaterial[0].ocurridoEn).toBeTruthy();
    expect(deMaterial.map((r) => [r.accion, r.detalle])).toEqual([
      [
        'RETIRO_DE_MATERIAL',
        [
          { campo: 'Material', antes: null, despues: 'Chalecos' },
          { campo: 'Cantidad', antes: '3', despues: 'Retirado' },
        ],
      ],
      [
        'CORRECCION_DE_MATERIAL',
        [
          { campo: 'Material', antes: null, despues: 'Chalecos' },
          { campo: 'Cantidad', antes: '6', despues: '3' },
        ],
      ],
      [
        'CORRECCION_DE_MATERIAL',
        [
          { campo: 'Material', antes: null, despues: 'Chalecos' },
          { campo: 'Cantidad', antes: '4', despues: '6' },
        ],
      ],
      [
        'ENTREGA_DE_MATERIAL',
        [
          { campo: 'Material', antes: null, despues: 'Chalecos' },
          { campo: 'Cantidad', antes: null, despues: '4' },
        ],
      ],
    ]);
  });

  it('acepta el límite 99 y rechaza 0, 100, cantidad omitida o adicional desactivado', async () => {
    const codigo = await crearReservaConfirmada();
    await pasarAEnJuego(codigo);

    await entregar(codigo, { adicionalId, cantidadEntregada: 0 }).expect(400);
    await entregar(codigo, { adicionalId, cantidadEntregada: 100 }).expect(400);
    await entregar(codigo, { adicionalId }).expect(400);

    const limite = await entregar(codigo, {
      adicionalId,
      cantidadEntregada: 99,
    }).expect(200);
    expect(limite.body[0].cantidadEntregada).toBe(99);

    const otro = await api()
      .post('/api/adicionales')
      .set('Cookie', local.administrador)
      .send({ nombre: 'Conos de entrenamiento', precio: '40.00' })
      .expect(201);
    const otroId = Number(otro.body.id);

    await api()
      .post(`/api/adicionales/${otroId}/desactivacion`)
      .set('Cookie', local.administrador)
      .expect(204);

    await entregar(codigo, {
      adicionalId: otroId,
      cantidadEntregada: 2,
    }).expect(409);
  });
});
