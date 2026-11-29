export const DATOS_DEL_PROVEEDOR = Symbol('DATOS_DEL_PROVEEDOR');

/** Identificación del proveedor que va en cada hoja (DS 011-2011-PCM, art. 5). Vacía mientras no se configure. */
export interface Proveedor {
  razonSocial: string | null;
  ruc: string | null;
  direccion: string | null;
}

/** Los datos vigentes y la versión de donde salen, para que la hoja la guarde. */
export interface ProveedorRegistrado extends Proveedor {
  /** Nula si los datos del local todavía no se guardaron. */
  version: number | null;
}

export interface DatosDelProveedor {
  vigente(): Promise<ProveedorRegistrado>;
  /** Los datos de una versión anterior, tal como eran. */
  deLaVersion(version: number): Promise<Proveedor>;
}
