import type { VersionDelAdelanto } from '../dominio/adelanto.repository';

/** Una versión del adelanto lista para mostrar, con la versión sobre la que se edita. */
export interface VistaDelAdelanto {
  porcentaje: number;
  version: number;
  guardadaEn: Date;
  guardadaPor: string;
}

export function aVista({
  id,
  porcentaje,
  guardadoEn,
  guardadoPor,
}: VersionDelAdelanto): VistaDelAdelanto {
  return {
    porcentaje: porcentaje.valor,
    version: id,
    guardadaEn: guardadoEn,
    guardadaPor: guardadoPor,
  };
}
