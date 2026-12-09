import { ConsultaDeDniDePrueba } from '../../../../test/usuarios/dobles/consulta-de-dni-de-prueba';
import {
  RESUELTO,
  VerificadorDePrueba,
} from '../../../../test/desafios/dobles/verificador-de-prueba';
import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import type { DocumentoIdentidad } from '../../../compartido/dominio/documento-identidad.value-object';
import { ConsultarDniUseCase } from './consultar-dni.use-case';

const DNI_CON_CUENTA = '11111111';

function prepararConsulta() {
  const registro = new ConsultaDeDniDePrueba();
  registro.registrar('45678912', 'VALERIA', 'LEON', 'DE LA CRUZ');
  const verificador = new VerificadorDePrueba();
  const usuarios = {
    existeConDocumento: (documento: DocumentoIdentidad) =>
      Promise.resolve(documento.numero === DNI_CON_CUENTA),
  };
  const consultar = new ConsultarDniUseCase(registro, verificador, usuarios);
  return { registro, verificador, consultar };
}

async function capturarError(promesa: Promise<unknown>) {
  return promesa.then(
    () => {
      throw new Error('Se esperaba un error');
    },
    (error: unknown) => error,
  );
}

describe('ConsultarDniUseCase', () => {
  it('devuelve los nombres y los apellidos del DNI escritos como nombres', async () => {
    const { consultar } = prepararConsulta();

    const resultado = await consultar.ejecutar('45678912', RESUELTO);

    expect(resultado).toEqual({
      tipo: 'encontrado',
      nombres: 'Valeria',
      apellidos: 'Leon de la Cruz',
    });
  });

  it('dice si el DNI no se encontró o si la consulta no está disponible', async () => {
    const { registro, consultar } = prepararConsulta();

    expect(await consultar.ejecutar('87654321', RESUELTO)).toEqual({
      tipo: 'no-encontrado',
    });
    registro.disponible = false;
    expect(await consultar.ejecutar('45678912', RESUELTO)).toEqual({
      tipo: 'no-disponible',
    });
  });

  it('sin el desafío anti-bots resuelto no consulta el DNI', async () => {
    const { registro, verificador, consultar } = prepararConsulta();
    verificador.acepta = false;

    const error = await capturarError(consultar.ejecutar('45678912', RESUELTO));

    expect(error).toBeInstanceOf(ReglaInvalidaError);
    expect((error as ReglaInvalidaError).errores).toEqual({
      desafio: 'Espera a que termine la verificación y vuelve a intentarlo.',
    });
    expect(registro.consultados).toEqual([]);
  });

  it('rechaza un DNI que no tiene 8 números sin gastar el desafío', async () => {
    const { registro, verificador, consultar } = prepararConsulta();

    const error = await capturarError(consultar.ejecutar('4567A', RESUELTO));

    expect((error as ReglaInvalidaError).errores).toEqual({
      dni: 'El DNI solo debe contener números.',
    });
    expect(verificador.verificadas).toEqual([]);
    expect(registro.consultados).toEqual([]);
  });

  it('avisa que el DNI ya tiene una cuenta sin consultarlo afuera', async () => {
    const { registro, consultar } = prepararConsulta();

    const resultado = await consultar.ejecutar(DNI_CON_CUENTA, RESUELTO);

    expect(resultado).toEqual({ tipo: 'con-cuenta' });
    expect(registro.consultados).toEqual([]);
  });

  it('no da por encontrado un DNI que llega sin nombres o con nombres que no se pueden guardar', async () => {
    const { registro, consultar } = prepararConsulta();
    registro.registrar('22222222', '', 'LEON', 'PAREDES');
    registro.registrar('33333333', 'A'.repeat(81), 'LEON', 'PAREDES');

    for (const dni of ['22222222', '33333333'])
      expect(await consultar.ejecutar(dni, RESUELTO)).toEqual({
        tipo: 'no-encontrado',
      });
  });
});
