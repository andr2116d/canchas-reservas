import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { fechaEnLima } from '../../../compartido/dominio/momento-en-lima';
import type { HojaDeReclamacion } from '../dominio/hoja-de-reclamacion.entity';
import type { HojaRepository } from '../dominio/hoja.repository';
import type { DatosDelProveedor, Proveedor } from './datos-del-proveedor.port';
import { buscarHoja } from './buscar-hoja';
import {
  type HojaParaAtender,
  verParaAtender,
} from './vista-para-administracion';

const SIN_DATOS: Proveedor = { razonSocial: null, ruc: null, direccion: null };

/** Los datos del proveedor con que se registró la hoja y si hoy son otros. */
export type ProveedorDeLaHoja = Proveedor & { cambioDespues: boolean };

/** La hoja para atenderla, con el proveedor de su fecha. */
export type HojaEnAtencion = HojaParaAtender & { proveedor: ProveedorDeLaHoja };

/**
 * Una hoja completa para administración, con los datos del proveedor de su fecha: si cambiaron
 * después, la hoja no se altera y lo dice. Solo lee: abrirla es otra acción.
 */
export class VerHojaUseCase {
  constructor(
    private readonly hojas: HojaRepository,
    private readonly reloj: Reloj,
    private readonly proveedor: DatosDelProveedor,
  ) {}

  async ejecutar(numero: string): Promise<HojaEnAtencion> {
    const hoja = await buscarHoja(this.hojas, numero);
    const [cambios, proveedor] = await Promise.all([
      this.hojas.cambiosDe(hoja),
      this.proveedorDe(hoja),
    ]);
    return {
      ...verParaAtender(hoja, fechaEnLima(this.reloj.ahora()), cambios),
      proveedor,
    };
  }

  private async proveedorDe(
    hoja: HojaDeReclamacion,
  ): Promise<ProveedorDeLaHoja> {
    const [{ datosDelLocalId }, vigente] = await Promise.all([
      this.hojas.registroDe(hoja),
      this.proveedor.vigente(),
    ]);
    const datos =
      datosDelLocalId === null
        ? SIN_DATOS
        : await this.proveedor.deLaVersion(datosDelLocalId);
    return { ...datos, cambioDespues: vigente.version !== datosDelLocalId };
  }
}
