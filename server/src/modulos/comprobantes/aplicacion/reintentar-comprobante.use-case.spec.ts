import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import {
  ConflictoError,
  NoEncontradoError,
} from '../../../compartido/dominio/dominio.error';
import type {
  ComprobantePorEnviar,
  Comprobantes,
  RespuestaGuardada,
  ResultadoDeReapertura,
} from './comprobantes.port';
import { ReintentarComprobanteUseCase } from './reintentar-comprobante.use-case';
import type { RespuestaDeSunat, Sunat } from './sunat.port';

const COMPROBANTE: ComprobantePorEnviar = {
  id: 21,
  tipo: 'BOLETA',
  serie: 'B001',
  numero: 14,
  datosDelLocalId: 3,
  xml: '<Invoice />',
};

function armar(
  opciones: {
    reapertura?: ResultadoDeReapertura;
    respuestaSunat?: RespuestaDeSunat;
    conSunat?: boolean;
  } = {},
) {
  const reloj = new RelojDePrueba();
  const anotadas: { id: number; respuesta: RespuestaGuardada }[] = [];
  const enviados: string[] = [];

  const comprobantes: Pick<
    Comprobantes,
    'reabrirParaEnvio' | 'anotarRespuesta'
  > = {
    reabrirParaEnvio: () =>
      Promise.resolve(
        opciones.reapertura ?? { tipo: 'LISTO', comprobante: COMPROBANTE },
      ),
    anotarRespuesta: (id, respuesta) => {
      anotadas.push({ id, respuesta });
      return Promise.resolve();
    },
  };

  const sunat: Pick<Sunat, 'enviar'> | null =
    opciones.conSunat === false
      ? null
      : {
          enviar: (archivo: string) => {
            enviados.push(archivo);
            return Promise.resolve(
              opciones.respuestaSunat ?? {
                tipo: 'ACEPTADO',
                codigo: '0',
                descripcion: 'Aceptado',
                observaciones: [],
                cdr: '<cdr />',
              },
            );
          },
        };

  const caso = new ReintentarComprobanteUseCase({
    comprobantes,
    sunat,
    emisor: {
      deLaVersion: () =>
        Promise.resolve({
          ruc: '20123456789',
          razonSocial: 'La Previa SAC',
          direccion: 'Av. Prueba 123',
          distrito: 'Trujillo',
          ubigeo: '130101',
        }),
    },
    reloj,
  });

  return { caso, anotadas, enviados };
}

describe('ReintentarComprobanteUseCase', () => {
  it('reabre un comprobante rechazado, lo reenvía a SUNAT y anota la aceptación', async () => {
    const { caso, anotadas, enviados } = armar();

    const resultado = await caso.ejecutar(21, 5);

    expect(enviados).toEqual(['20123456789-03-B001-14']);
    expect(resultado).toEqual({
      id: 21,
      estado: 'ACEPTADO',
      codigo: '0',
      mensaje: 'Aceptado',
    });
    expect(anotadas).toEqual([
      {
        id: 21,
        respuesta: {
          estado: 'ACEPTADO',
          codigo: '0',
          mensaje: 'Aceptado',
          cdr: '<cdr />',
        },
      },
    ]);
  });

  it('si SUNAT vuelve a rechazarlo, guarda el rechazo y devuelve el motivo', async () => {
    const { caso, anotadas } = armar({
      respuestaSunat: {
        tipo: 'RECHAZADO',
        codigo: '2324',
        descripcion: 'El RUC del emisor no está activo.',
        cdr: '<cdr-rechazo />',
      },
    });

    const resultado = await caso.ejecutar(21, 5);

    expect(resultado).toEqual({
      id: 21,
      estado: 'RECHAZADO',
      codigo: '2324',
      mensaje: 'El RUC del emisor no está activo.',
    });
    expect(anotadas[0]?.respuesta.estado).toBe('RECHAZADO');
  });

  it('si hay una excepción de red de SUNAT, lo deja POR_ENVIAR con el mensaje', async () => {
    const { caso, anotadas } = armar({
      respuestaSunat: {
        tipo: 'EXCEPCION',
        descripcion: 'SUNAT no respondió a tiempo.',
      },
    });

    const resultado = await caso.ejecutar(21, 5);

    expect(resultado).toEqual({
      id: 21,
      estado: 'POR_ENVIAR',
      codigo: null,
      mensaje: 'SUNAT no respondió a tiempo.',
    });
    expect(anotadas[0]?.respuesta.estado).toBe('POR_ENVIAR');
  });

  it('falla si SUNAT no está habilitado en el entorno', async () => {
    const { caso } = armar({ conSunat: false });

    await expect(caso.ejecutar(21, 5)).rejects.toBeInstanceOf(ConflictoError);
  });

  it('responde no encontrado o conflicto según el estado del comprobante', async () => {
    await expect(
      armar({ reapertura: { tipo: 'NO_ENCONTRADO' } }).caso.ejecutar(99, 5),
    ).rejects.toBeInstanceOf(NoEncontradoError);
    await expect(
      armar({ reapertura: { tipo: 'NO_REINTENTABLE' } }).caso.ejecutar(21, 5),
    ).rejects.toBeInstanceOf(ConflictoError);
  });
});
