import { TopeDeTurnos } from '../dominio/tope-de-turnos.value-object';
import type { VersionDelTope } from '../dominio/tope-de-turnos.repository';

/** El tope que rige, con la versión sobre la que se edita y quién lo guardó (vacío si es el de por defecto). */
export interface VistaDelTope {
  turnos: number;
  version: number | null;
  guardadaEn: Date | null;
  guardadaPor: string | null;
}

export function aVista(version: VersionDelTope | undefined): VistaDelTope {
  if (!version)
    return {
      turnos: TopeDeTurnos.porDefecto().valor,
      version: null,
      guardadaEn: null,
      guardadaPor: null,
    };
  return {
    turnos: version.tope.valor,
    version: version.id,
    guardadaEn: version.guardadoEn,
    guardadaPor: version.guardadoPor,
  };
}
