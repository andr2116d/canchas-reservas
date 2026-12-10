import type { HorarioDeOficina } from "@/compartido/club/servicios/club";
import type { Distrito } from "../utilidades/distritos";

/** Los datos del local tal como los guarda el server. */
export interface DatosDelLocal {
  razonSocial: string;
  ruc: string;
  direccion: string;
  distrito: Distrito;
  celular: string | null;
  fijo: string | null;
  correo: string;
  horarioDeOficina: HorarioDeOficina;
}

/** Los datos vigentes, con la versión sobre la que se edita el siguiente guardado. */
export type VersionDelLocal = DatosDelLocal & { version: number; guardadaEn: string; guardadaPor: string };

export interface DatosDelLocalConsultados {
  /** Falta si todavía no se guardaron. */
  vigente: VersionDelLocal | null;
}
