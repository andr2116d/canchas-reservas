import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import { EnMemoriaIdentidades } from '../../../../test/usuarios/dobles/en-memoria-identidades';
import {
  ConflictoError,
  NoEncontradoError,
  ReglaInvalidaError,
} from '../../../compartido/dominio/dominio.error';
import { ConsultarIdentidadUseCase } from './consultar-identidad.use-case';
import {
  type DatosDelDocumentoFisico,
  ValidarIdentidadUseCase,
} from './validar-identidad.use-case';

const VALERIA = 7;
const RECEPCIONISTA = 3;

function prepararValidacion() {
  const identidades = new EnMemoriaIdentidades();
  identidades.agregar(VALERIA, 'Valeria', 'Leon Paredes', '45678912');
  const reloj = new RelojDePrueba();
  return {
    identidades,
    reloj,
    validar: new ValidarIdentidadUseCase(identidades, reloj),
    consultar: new ConsultarIdentidadUseCase(identidades),
  };
}

/** Lo que recepción lee del DNI físico de Valeria. */
function delDocumento(
  cambios: Partial<DatosDelDocumentoFisico> = {},
): DatosDelDocumentoFisico {
  return {
    numeroDocumento: '45678912',
    nombres: 'Valeria',
    apellidos: 'León Paredes',
    fechaNacimiento: '1998-05-14',
    ...cambios,
  };
}

async function capturarError(promesa: Promise<unknown>) {
  return promesa.then(
    () => {
      throw new Error('Se esperaba un error');
    },
    (error: unknown) => error,
  );
}

describe('ValidarIdentidadUseCase', () => {
  it('valida la cuenta con los datos del documento físico, quién y cuándo', async () => {
    const { identidades, reloj, validar } = prepararValidacion();

    await validar.ejecutar(VALERIA, delDocumento(), RECEPCIONISTA);

    const validacion = identidades.validaciones.get(VALERIA);
    expect(validacion?.validadaPorId).toBe(RECEPCIONISTA);
    expect(validacion?.validadaEn).toEqual(reloj.ahora());
    expect(validacion?.apellidos.texto).toBe('León Paredes');
    expect(validacion?.fechaNacimiento.fecha).toBe('1998-05-14');
  });

  it('no valida si el número escrito no es el documento de la cuenta', async () => {
    const { identidades, validar } = prepararValidacion();

    const error = await capturarError(
      validar.ejecutar(
        VALERIA,
        delDocumento({ numeroDocumento: '87654321' }),
        RECEPCIONISTA,
      ),
    );

    expect((error as ReglaInvalidaError).errores).toEqual({
      numeroDocumento:
        'No coincide con el documento de la cuenta. Valida solo con el documento de su titular.',
    });
    expect(identidades.validaciones.size).toBe(0);
  });

  it('exige que el documento diga que es mayor de edad', async () => {
    const { validar } = prepararValidacion();

    const error = await capturarError(
      validar.ejecutar(
        VALERIA,
        delDocumento({ fechaNacimiento: '2015-01-01' }),
        RECEPCIONISTA,
      ),
    );

    expect((error as ReglaInvalidaError).errores).toEqual({
      fechaNacimiento: 'Debe tener al menos 18 años.',
    });
  });

  it('una cuenta ya validada no se vuelve a validar', async () => {
    const { validar } = prepararValidacion();
    await validar.ejecutar(VALERIA, delDocumento(), RECEPCIONISTA);

    const error = await capturarError(
      validar.ejecutar(VALERIA, delDocumento(), RECEPCIONISTA),
    );

    expect(error).toBeInstanceOf(ConflictoError);
    expect((error as ConflictoError).message).toBe(
      'La cuenta ya está validada.',
    );
  });

  it('no encuentra una cuenta que no es de jugador o no existe', async () => {
    const { validar } = prepararValidacion();

    const error = await capturarError(
      validar.ejecutar(99, delDocumento(), RECEPCIONISTA),
    );

    expect(error).toBeInstanceOf(NoEncontradoError);
  });
});

describe('ConsultarIdentidadUseCase', () => {
  it('da los nombres, el tipo de documento y si ya se validó, sin el número', async () => {
    const { consultar } = prepararValidacion();

    expect(await consultar.ejecutar(VALERIA)).toEqual({
      nombres: 'Valeria',
      apellidos: 'Leon Paredes',
      tipoDocumento: 'DNI',
      validadaEn: null,
    });
  });
});
