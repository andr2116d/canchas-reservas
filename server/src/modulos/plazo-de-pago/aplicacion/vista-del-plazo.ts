import type { VersionDelPlazo } from '../dominio/plazo-de-pago.repository';

/** Una versión del plazo lista para mostrar, con la versión sobre la que se edita. */
export interface VistaDelPlazo {
  minutos: number;
  version: number;
  guardadaEn: Date;
  guardadaPor: string;
}

export function aVista({
  id,
  minutos,
  guardadoEn,
  guardadoPor,
}: VersionDelPlazo): VistaDelPlazo {
  return {
    minutos: minutos.valor,
    version: id,
    guardadaEn: guardadoEn,
    guardadaPor: guardadoPor,
  };
}
