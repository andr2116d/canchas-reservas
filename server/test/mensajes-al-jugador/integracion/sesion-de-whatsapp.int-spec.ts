import type { NestExpressApplication } from '@nestjs/platform-express';
import { CIFRADOR } from '../../../src/compartido/aplicacion/cifrador.port';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { PrismaAlmacenDeLaSesion } from '../../../src/modulos/mensajes-al-jugador/infraestructura/whatsapp/baileys/prisma-almacen-de-la-sesion';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';

describe('Sesión de WhatsApp en la base', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let almacen: PrismaAlmacenDeLaSesion;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await prisma.sesionDeWhatsapp.deleteMany();
    almacen = new PrismaAlmacenDeLaSesion(prisma, app.get(CIFRADOR));
  });
  afterEach(() => app.close());

  it('guarda cada clave cifrada y la vuelve a leer', async () => {
    await almacen.guardar(new Map([['creds', '{"registered":true}']]));

    const fila = await prisma.sesionDeWhatsapp.findUniqueOrThrow({
      where: { clave: 'creds' },
    });
    expect(fila.valorCifrado).toMatch(/^v2:/);
    expect(fila.valorCifrado).not.toContain('registered');
    expect(await almacen.leer(['creds', 'otra'])).toEqual(
      new Map([['creds', '{"registered":true}']]),
    );
  });

  it('reemplaza, borra con null y borra todo al desvincular', async () => {
    await almacen.guardar(
      new Map([
        ['a', '1'],
        ['b', '2'],
      ]),
    );

    await almacen.guardar(
      new Map([
        ['a', '3'],
        ['b', null],
      ]),
    );
    expect(await almacen.leer(['a', 'b'])).toEqual(new Map([['a', '3']]));

    await almacen.borrarTodo();
    expect(await prisma.sesionDeWhatsapp.count()).toBe(0);
  });

  it('la base no acepta una sesión sin cifrar', async () => {
    await expect(
      prisma.sesionDeWhatsapp.create({
        data: { clave: 'x', valorCifrado: '{}' },
      }),
    ).rejects.toThrow();
  });
});
