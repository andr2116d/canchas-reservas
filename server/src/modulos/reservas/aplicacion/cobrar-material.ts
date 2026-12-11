import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import {
  validarCobroPresencial,
  type CobroSolicitado,
} from '../../../compartido/dominio/cobro';

export interface CargoDeMaterial {
  total: string;
  estadoDelCargo: 'SIN_CARGO' | 'PENDIENTE' | 'COBRADO';
  decisionDelCargo: 'ACEPTADO' | 'RECHAZADO' | null;
}

export interface SolicitudDeCobroDeMaterial {
  codigo: string;
  recepcionistaId: number;
  ocurridoEn: Date;
  datos: CobroSolicitado;
}

export function validarCobroDeMaterial(
  cargo: CargoDeMaterial | null,
  datos: CobroSolicitado,
) {
  if (cargo?.estadoDelCargo === 'COBRADO') {
    throw new ConflictoError('El cargo de material ya se cobró.', {});
  }
  if (
    cargo?.estadoDelCargo !== 'PENDIENTE' ||
    cargo.decisionDelCargo !== 'ACEPTADO'
  ) {
    throw new ConflictoError(
      'Solo se puede cobrar un cargo pendiente aceptado por el cliente.',
      {},
    );
  }
  const leerMonto = (texto: string) => Monto.crear(texto, 99_999_999_999_999);
  return validarCobroPresencial(
    datos,
    (monto) => {
      if (monto.enSoles() !== cargo.total) {
        throw new ValorInvalidoError(
          `Ingresa el cargo exacto de S/ ${cargo.total}.`,
        );
      }
    },
    leerMonto,
    { monto: leerMonto(cargo.total), sentido: 'COBRO' },
  );
}
