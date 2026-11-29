import { Injectable } from '@nestjs/common';
import {
  type DatosPublicos,
  DatosPublicosDelLocalUseCase,
} from '../../../datos-del-local/api-datos-del-local';
import type {
  DatosDelProveedor,
  Proveedor,
  ProveedorRegistrado,
} from '../../aplicacion/datos-del-proveedor.port';

const SIN_DATOS: Proveedor = { razonSocial: null, ruc: null, direccion: null };

const aProveedor = ({
  razonSocial,
  ruc,
  direccion,
}: DatosPublicos): Proveedor => ({ razonSocial, ruc, direccion });

/** El proveedor de cada hoja sale de los datos del local que define administración. */
@Injectable()
export class DatosDelLocalProveedorAdapter implements DatosDelProveedor {
  constructor(private readonly local: DatosPublicosDelLocalUseCase) {}

  async vigente(): Promise<ProveedorRegistrado> {
    const datos = await this.local.vigentes();
    return datos
      ? { ...aProveedor(datos), version: datos.version }
      : { ...SIN_DATOS, version: null };
  }

  async deLaVersion(version: number): Promise<Proveedor> {
    const datos = await this.local.deLaVersion(version);
    return datos ? aProveedor(datos) : SIN_DATOS;
  }
}
