import type { DatosPlanosDelLocal } from '../dominio/datos-del-local';
import type { HorarioDeOficinaPlano } from '../dominio/horario-de-oficina.value-object';
import type { VersionDelLocal } from '../dominio/datos-del-local.repository';

/** La versión vigente para administración: cada dato y quién la guardó. */
export type VistaDelLocal = DatosPlanosDelLocal & {
  /** La versión sobre la que se edita el siguiente guardado. */
  version: number;
  guardadaEn: Date;
  guardadaPor: string;
};

/** Lo que se muestra al público y en las hojas: la dirección ya completa y la versión. */
export interface DatosPublicos {
  version: number;
  razonSocial: string;
  ruc: string;
  direccion: string;
  celular: string | null;
  fijo: string | null;
  correo: string;
  horarioDeOficina: HorarioDeOficinaPlano;
}

export function aVista({
  id,
  datos,
  guardadoEn,
  guardadoPor,
}: VersionDelLocal): VistaDelLocal {
  return {
    ...datos.plano(),
    version: id,
    guardadaEn: guardadoEn,
    guardadaPor: guardadoPor,
  };
}

export function aDatosPublicos({ id, datos }: VersionDelLocal): DatosPublicos {
  const { razonSocial, ruc, celular, fijo, correo, horarioDeOficina } =
    datos.plano();
  return {
    version: id,
    razonSocial,
    ruc,
    direccion: datos.direccionCompleta(),
    celular,
    fijo,
    correo,
    horarioDeOficina,
  };
}
