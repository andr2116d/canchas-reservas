import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import {
  ConflictoError,
  NoEncontradoError,
} from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import type {
  DevolucionEnLinea,
  DevolucionesEnLinea,
  ResultadoDeLaDevolucion,
  ResultadoDeReintento,
} from './devoluciones-en-linea.port';
import { ReintentarDevolucionEnLineaUseCase } from './reintentar-devolucion-en-linea.use-case';

const DEVOLUCION: DevolucionEnLinea = {
  id: 15,
  codigoDeReserva: '7K3Q9X',
  titularId: 42,
  codigoDeCargo: 'chr_test_123',
  monto: Monto.desdeCentimos(4000),
};

function armar(
  comportamiento: {
    resultadoDePaso?: 'NO_ENCONTRADA' | 'NO_FALLIDA' | 'EJECUTADA';
    devolver?: () => Promise<{ codigoDeDevolucion: string }>;
  } = {},
) {
  const reloj = new RelojDePrueba();
  const avisados: string[] = [];
  const llamadas: { id: number; adminId: number }[] = [];

  const devoluciones: Pick<DevolucionesEnLinea, 'reintentarFallida'> = {
    reintentarFallida: async (
      id: number,
      administradorId: number,
      hacer: (devolucion: DevolucionEnLinea) => Promise<ResultadoDeLaDevolucion>,
    ): Promise<ResultadoDeReintento> => {
      llamadas.push({ id, adminId: administradorId });
      const paso = comportamiento.resultadoDePaso ?? 'EJECUTADA';
      if (paso !== 'EJECUTADA') return { tipo: paso };
      const resultado = await hacer(DEVOLUCION);
      return {
        tipo: 'EJECUTADA',
        devolucion: DEVOLUCION,
        resultado,
        estadoFinal: resultado.devuelta ? 'DEVUELTA' : 'PENDIENTE',
      };
    },
  };

  const caso = new ReintentarDevolucionEnLineaUseCase({
    devoluciones,
    pasarela: {
      devolver:
        comportamiento.devolver ??
        (() => Promise.resolve({ codigoDeDevolucion: 'ref_ok_1' })),
    },
    avisos: {
      pagoDevuelto: (codigo: string, titularId: number) => {
        avisados.push(`${codigo}:${titularId}`);
        return Promise.resolve();
      },
    },
    reloj,
  });

  return { caso, avisados, llamadas };
}

describe('ReintentarDevolucionEnLineaUseCase', () => {
  it('reintenta una devolución fallida, avisa al jugador si pasa y devuelve estado DEVUELTA', async () => {
    const { caso, avisados, llamadas } = armar();

    const respuesta = await caso.ejecutar(15, 7);

    expect(llamadas).toEqual([{ id: 15, adminId: 7 }]);
    expect(respuesta).toEqual({ id: 15, estado: 'DEVUELTA', mensaje: null });
    expect(avisados).toEqual(['7K3Q9X:42']);
  });

  it('si la pasarela vuelve a fallar, la deja pendiente con el motivo y no avisa al jugador', async () => {
    const { caso, avisados } = armar({
      devolver: () => Promise.reject(new Error('Sin ventas en tránsito.')),
    });

    const respuesta = await caso.ejecutar(15, 7);

    expect(respuesta).toEqual({
      id: 15,
      estado: 'PENDIENTE',
      mensaje: 'Sin ventas en tránsito.',
    });
    expect(avisados).toEqual([]);
  });

  it('responde no encontrada si no existe esa devolución', async () => {
    const { caso } = armar({ resultadoDePaso: 'NO_ENCONTRADA' });

    await expect(caso.ejecutar(999, 7)).rejects.toBeInstanceOf(
      NoEncontradoError,
    );
  });

  it('responde conflicto si la devolución ya no está fallida', async () => {
    const { caso } = armar({ resultadoDePaso: 'NO_FALLIDA' });

    await expect(caso.ejecutar(15, 7)).rejects.toBeInstanceOf(ConflictoError);
  });
});
