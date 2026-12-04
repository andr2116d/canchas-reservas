import { Injectable } from '@nestjs/common';
import {
  type DatosPublicos,
  DatosPublicosDelLocalUseCase,
} from '../../../datos-del-local/api-datos-del-local';
import type { EmisorDeComprobantes } from '../../aplicacion/sunat.port';
import type { Emisor } from '../../dominio/comprobante-para-firmar';

const aEmisor = ({ ruc, razonSocial, direccion }: DatosPublicos): Emisor => ({
  ruc,
  razonSocial,
  direccion,
});

/** El emisor de los comprobantes son los datos del local que define administración. */
@Injectable()
export class DatosDelLocalEmisorAdapter implements EmisorDeComprobantes {
  constructor(private readonly local: DatosPublicosDelLocalUseCase) {}

  async vigente() {
    const datos = await this.local.vigentes();
    return datos ? { ...aEmisor(datos), version: datos.version } : null;
  }

  async deLaVersion(version: number) {
    const datos = await this.local.deLaVersion(version);
    return datos ? aEmisor(datos) : null;
  }
}
