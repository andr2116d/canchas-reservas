import { unosDatosDelLocal } from '../../../../test/datos-del-local/fabricas/datos-del-local-validos';
import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import { DatosDelLocal } from './datos-del-local';

describe('DatosDelLocal', () => {
  it('lee todos los datos y deja el correo en minúscula', () => {
    const datos = DatosDelLocal.crear(
      unosDatosDelLocal({ correo: 'Contacto@LaPrevia.pe' }),
    );

    expect(datos.plano()).toEqual({
      razonSocial: 'Inversiones La Previa S.A.C.',
      ruc: '20131312955',
      direccion: 'Av. América Sur 1234',
      distrito: 'VICTOR_LARCO_HERRERA',
      celular: '987654321',
      fijo: null,
      correo: 'contacto@laprevia.pe',
      horarioDeOficina: {
        dias: ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES'],
        abre: '08:00',
        cierra: '16:00',
      },
    });
  });

  it('arma la dirección completa con el distrito, la provincia y la región', () => {
    const datos = DatosDelLocal.crear(unosDatosDelLocal());

    expect(datos.direccionCompleta()).toBe(
      'Av. América Sur 1234, Víctor Larco Herrera, Trujillo, La Libertad',
    );
  });

  it('acepta solo el fijo, sin celular', () => {
    const datos = DatosDelLocal.crear(
      unosDatosDelLocal({ celular: '', fijo: '044123456' }),
    );

    expect(datos.plano()).toMatchObject({ celular: null, fijo: '044123456' });
  });

  it('pide al menos un teléfono', () => {
    expect(() =>
      DatosDelLocal.crear(unosDatosDelLocal({ celular: ' ', fijo: '' })),
    ).toThrow(
      expect.objectContaining({
        errores: { celular: 'Ingresa al menos un teléfono: celular o fijo.' },
      }),
    );
  });

  it('reúne en una sola respuesta los errores de cada campo', () => {
    let error: unknown;
    try {
      DatosDelLocal.crear({
        razonSocial: '',
        ruc: '123',
        direccion: '',
        distrito: 'LIMA',
        celular: '123',
        fijo: '944',
        correo: 'x',
        horarioDeOficina: { dias: [], abre: '16:00', cierra: '08:00' },
      });
    } catch (e) {
      error = e;
    }

    expect(error).toBeInstanceOf(ReglaInvalidaError);
    expect(Object.keys((error as ReglaInvalidaError).errores).sort()).toEqual([
      'celular',
      'correo',
      'direccion',
      'distrito',
      'fijo',
      'horarioDeOficina',
      'razonSocial',
      'ruc',
    ]);
  });

  it('dice qué campos cambiaron respecto de la versión anterior', () => {
    const anterior = DatosDelLocal.crear(unosDatosDelLocal());
    const nuevo = DatosDelLocal.crear(
      unosDatosDelLocal({ ruc: '10467793549', fijo: '044123456' }),
    );

    expect(nuevo.camposQueCambian(anterior)).toEqual(['ruc', 'fijo']);
    expect(nuevo.camposQueCambian(nuevo)).toEqual([]);
  });

  it('un cambio en el horario de oficina cuenta como cambio', () => {
    const anterior = DatosDelLocal.crear(unosDatosDelLocal());
    const nuevo = DatosDelLocal.crear(
      unosDatosDelLocal({
        horarioDeOficina: { dias: ['LUNES'], abre: '08:00', cierra: '16:00' },
      }),
    );

    expect(nuevo.camposQueCambian(anterior)).toEqual(['horarioDeOficina']);
  });

  it('en la primera versión cambian todos los campos con valor', () => {
    expect(
      DatosDelLocal.crear(unosDatosDelLocal()).camposQueCambian(undefined),
    ).toEqual([
      'razonSocial',
      'ruc',
      'direccion',
      'distrito',
      'celular',
      'correo',
      'horarioDeOficina',
    ]);
  });

  it('se reconstruye desde lo guardado sin volver a validar', () => {
    const plano = DatosDelLocal.crear(unosDatosDelLocal()).plano();

    expect(DatosDelLocal.restaurar(plano).plano()).toEqual(plano);
  });
});
