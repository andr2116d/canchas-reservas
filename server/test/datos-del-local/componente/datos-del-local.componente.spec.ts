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

  const definir = (
    datos: object,
    cookie = administrador,
    versionLeida: number | null = null,
  ) =>
    componente
      .api()
      .put('/api/datos-del-local')
      .set('Cookie', cookie)
      .send({ ...datos, versionLeida });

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
        'horarioDeOficina',
        'razonSocial',
        'ruc',
        'version',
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
        horarioDeOficina: { dias: [], abre: '', cierra: '' },
      }).expect(400);

      expect(Object.keys(body.errores).sort()).toEqual([
        'correo',
        'direccion',
        'distrito',
        'horarioDeOficina',
        'razonSocial',
        'ruc',
      ]);
      expect(body.mensaje).toBe('Revisa los datos marcados.');
    });

    it('pide el horario de oficina y lo valida como objeto', async () => {
      const { horarioDeOficina: _horario, ...sinHorario } = unosDatosDelLocal();

      const sinElHorario = await definir(sinHorario).expect(400);
      const comoTexto = await definir({
        ...sinHorario,
        horarioDeOficina: 'L-V 8 a 4',
      }).expect(400);

      expect(sinElHorario.body.errores).toHaveProperty('horarioDeOficina');
      expect(comoTexto.body.mensaje).toBe('Revisa los datos marcados.');
    });

    it('un cierre antes de la apertura no se guarda', async () => {
      const { body } = await definir(
        unosDatosDelLocal({
          horarioDeOficina: { dias: ['LUNES'], abre: '16:00', cierra: '08:00' },
        }),
      ).expect(400);

      expect(body.errores).toEqual({
        horarioDeOficina: 'El cierre debe ser después de la apertura.',
      });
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
