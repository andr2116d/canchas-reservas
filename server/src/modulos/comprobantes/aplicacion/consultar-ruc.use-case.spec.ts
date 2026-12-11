import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import type { ConsultaDeRuc, RucConsultado } from './consulta-de-ruc.port';
import { ConsultarRucUseCase } from './consultar-ruc.use-case';

function consultaQueDevuelve(respuesta: RucConsultado) {
  const consultados: string[] = [];
  const puerto: ConsultaDeRuc = {
    consultar: (ruc) => {
      consultados.push(ruc);
      return Promise.resolve(respuesta);
    },
  };
  return { caso: new ConsultarRucUseCase(puerto), consultados };
}

describe('ConsultarRucUseCase', () => {
  it('devuelve razón social, dirección y condición de un RUC activo', async () => {
    const { caso, consultados } = consultaQueDevuelve({
      tipo: 'encontrado',
      razonSocial: '  DEPORTES DEL NORTE S.A.C.  ',
      direccion: '  AV. LARCO 450, TRUJILLO  ',
      estado: 'ACTIVO',
      condicion: 'HABIDO',
    });

    const resultado = await caso.ejecutar(' 20131312955 ');

    expect(consultados).toEqual(['20131312955']);
    expect(resultado).toEqual({
      tipo: 'encontrado',
      razonSocial: 'DEPORTES DEL NORTE S.A.C.',
      direccion: 'AV. LARCO 450, TRUJILLO',
      condicion: 'HABIDO',
    });
  });

  it('tolera dirección nula o guion en RUC 10 y signos raros de SUNAT sin romper la factura', async () => {
    const { caso } = consultaQueDevuelve({
      tipo: 'encontrado',
      razonSocial: 'LA CASA DEL "CAFE" S.A.C.',
      direccion: '-',
      estado: ' activo ',
      condicion: 'NO HABIDO',
    });

    const resultado = await caso.ejecutar('10609940463');

    expect(resultado).toEqual({
      tipo: 'encontrado',
      razonSocial: 'LA CASA DEL CAFE S.A.C.',
      direccion: null,
      condicion: 'NO HABIDO',
    });
  });

  it('marca como inactivo un RUC cuyo estado en SUNAT no es ACTIVO', async () => {
    const { caso } = consultaQueDevuelve({
      tipo: 'encontrado',
      razonSocial: 'EMPRESA CERRADA S.A.C.',
      direccion: 'JR. PIZARRO 123',
      estado: 'BAJA DEFINITIVA',
      condicion: 'NO HABIDO',
    });

    expect(await caso.ejecutar('20131312955')).toEqual({
      tipo: 'inactivo',
      estado: 'BAJA DEFINITIVA',
    });
  });

  it('propaga no-encontrado y no-disponible', async () => {
    expect(
      await consultaQueDevuelve({ tipo: 'no-encontrado' }).caso.ejecutar(
        '20131312955',
      ),
    ).toEqual({ tipo: 'no-encontrado' });
    expect(
      await consultaQueDevuelve({ tipo: 'no-disponible' }).caso.ejecutar(
        '20131312955',
      ),
    ).toEqual({ tipo: 'no-disponible' });
  });

  it('rechaza un RUC inválido sin consultar afuera', async () => {
    const { caso, consultados } = consultaQueDevuelve({
      tipo: 'no-disponible',
    });

    await expect(caso.ejecutar('20131312956')).rejects.toThrow(
      ReglaInvalidaError,
    );
    expect(consultados).toEqual([]);
  });

  it('si la razón social devuelta no sirve para facturar, responde no-disponible', async () => {
    const { caso } = consultaQueDevuelve({
      tipo: 'encontrado',
      razonSocial: '---',
      direccion: null,
      estado: 'ACTIVO',
      condicion: 'HABIDO',
    });

    expect(await caso.ejecutar('20131312955')).toEqual({
      tipo: 'no-disponible',
    });
  });
});
