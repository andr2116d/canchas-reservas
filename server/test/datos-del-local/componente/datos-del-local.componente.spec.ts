import { crearComponenteDePrueba } from '../../compartido/soporte/crear-componente-de-prueba';
import { unosDatosDelLocal } from '../fabricas/datos-del-local-validos';

describe('Componente de datos del local', () => {
  let componente: Awaited<ReturnType<typeof crearComponenteDePrueba>>;
  let administrador: string;

  beforeEach(async () => {
    componente = await crearComponenteDePrueba();
    administrador = componente.como('ADMINISTRADOR');
  });
  afterEach(() => componente.app.close());

  const definir = (datos: object, cookie = administrador) =>
    componente
      .api()
      .put('/api/datos-del-local')
      .set('Cookie', cookie)
      .send(datos);

  describe('acceso', () => {
    it.each([
      ['sin sesión', undefined, 401],
      ['un jugador', 'JUGADOR', 403],
      ['recepción', 'RECEPCIONISTA', 403],
    ] as const)(
      '%s no define los datos del local',
      async (_quien, rol, estado) => {
        const peticion = componente
          .api()
          .put('/api/datos-del-local')
          .send(unosDatosDelLocal());
        if (rol) peticion.set('Cookie', componente.como(rol));

        await peticion.expect(estado);
      },
    );

    it('un administrador que aún no completó sus datos no entra', async () => {
      await componente
        .api()
        .get('/api/datos-del-local')
        .set(
          'Cookie',
          componente.como('ADMINISTRADOR', { requiereCompletarDatos: true }),
        )
        .expect(403);
    });
  });

  describe('contrato', () => {
    it('responde la versión guardada con cada dato y quién la guardó, sin cifrados', async () => {
      const { body } = await definir(
        unosDatosDelLocal({ fijo: '044123456' }),
      ).expect(200);

      expect(Object.keys(body.vigente).sort()).toEqual([
        'celular',
        'correo',
        'direccion',
        'distrito',
        'fijo',
        'guardadaEn',
        'guardadaPor',
        'razonSocial',
        'ruc',
      ]);
      expect(body.cambio).toBe(true);
    });

    it('el celular y el fijo pueden no enviarse si llega al menos uno', async () => {
      const { celular: _celular, ...sinCelular } = unosDatosDelLocal({
        fijo: '044123456',
      });

      const { body } = await definir(sinCelular).expect(200);

      expect(body.vigente).toMatchObject({ celular: null, fijo: '044123456' });
    });

    it('reúne en una respuesta el error de cada campo, en español', async () => {
      const { body } = await definir({
        razonSocial: '',
        ruc: '1',
        direccion: '',
        distrito: '',
        celular: '',
        fijo: '',
        correo: '',
      }).expect(400);

      expect(Object.keys(body.errores).sort()).toEqual([
        'correo',
        'direccion',
        'distrito',
        'razonSocial',
        'ruc',
      ]);
      expect(body.mensaje).toBe('Revisa los datos marcados.');
    });

    it('una consulta repetida no cambia nada', async () => {
      await definir(unosDatosDelLocal()).expect(200);

      for (let vez = 0; vez < 3; vez += 1) {
        await componente
          .api()
          .get('/api/datos-del-local')
          .set('Cookie', administrador)
          .expect(200);
      }

      expect(componente.dobles.datosDelLocal.versiones).toHaveLength(1);
    });
  });
});
