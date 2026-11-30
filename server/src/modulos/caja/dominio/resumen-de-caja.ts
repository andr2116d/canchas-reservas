import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';

export const conceptos = [
  'ADELANTO',
  'SALDO',
  'MATERIAL',
  'DEVOLUCION',
] as const;
export const metodos = ['EFECTIVO', 'YAPE', 'PLIN'] as const;

export interface MovimientoDeCaja {
  concepto: (typeof conceptos)[number];
  metodo: (typeof metodos)[number];
  centimos: number;
  numeroOperacion: string | null;
  hora: Date;
}

export function resumirCaja(movimientos: MovimientoDeCaja[]) {
  const filas = conceptos.flatMap((concepto) =>
    metodos.map((metodo) => ({
      concepto,
      metodo,
      cobrado: 0,
      devuelto: 0,
      neto: 0,
    })),
  );
  for (const movimiento of movimientos) {
    const fila = filas.find(
      ({ concepto, metodo }) =>
        concepto === movimiento.concepto && metodo === movimiento.metodo,
    )!;
    if (movimiento.concepto === 'DEVOLUCION')
      fila.devuelto += movimiento.centimos;
    else fila.cobrado += movimiento.centimos;
    fila.neto = fila.cobrado - fila.devuelto;
  }
  return {
    filas,
    efectivoEsperado: filas
      .filter(({ metodo }) => metodo === 'EFECTIVO')
      .reduce((neto, fila) => neto + fila.neto, 0),
    operaciones: movimientos.filter(({ metodo }) => metodo !== 'EFECTIVO'),
  };
}

export function conciliarCaja(
  esperado: number,
  efectivoContado: number,
  texto?: string,
) {
  const diferencia = efectivoContado - esperado;
  const observacion = texto?.trim() || null;
  if (diferencia !== 0 && (!observacion || observacion.length < 10)) {
    throw new ReglaInvalidaError({
      observacion:
        'Escribe una observación de 10 a 300 caracteres para explicar la diferencia.',
    });
  }
  return { efectivoContado, diferencia, observacion };
}
