import type {
  DatosDelProveedor,
  Proveedor,
  ProveedorRegistrado,
} from '../../../src/modulos/reclamos/aplicacion/datos-del-proveedor.port';

const SIN_DATOS: Proveedor = { razonSocial: null, ruc: null, direccion: null };

/** Versiones de los datos del proveedor en memoria; sin ninguna, todo viene vacío. */
export class ProveedorDePrueba implements DatosDelProveedor {
  readonly versiones: Proveedor[] = [];

  /** Agrega una versión nueva, que pasa a ser la vigente. */
  guardar(proveedor: Proveedor): number {
    this.versiones.push(proveedor);
    return this.versiones.length;
  }

  vigente(): Promise<ProveedorRegistrado> {
    const version = this.versiones.length || null;
    return Promise.resolve({
      ...(this.versiones.at(-1) ?? SIN_DATOS),
      version,
    });
  }

  deLaVersion(version: number): Promise<Proveedor> {
    return Promise.resolve(this.versiones[version - 1] ?? SIN_DATOS);
  }
}
