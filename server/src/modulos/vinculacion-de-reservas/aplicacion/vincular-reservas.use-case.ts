import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import type { CanalDelCodigo } from '../dominio/vinculacion';
import type {
  EntregaDelCodigo,
  PedidoEnRecepcion,
  Vinculaciones,
} from './vinculaciones.port';

export interface CodigosDeVinculacion {
  deRecepcion(): string;
  deContacto(): string;
}

/** Coordina la comprobación presencial, el envío y el consumo del código. */
export class VincularReservasUseCase {
  constructor(
    private readonly vinculaciones: Vinculaciones,
    private readonly entrega: EntregaDelCodigo,
    private readonly codigos: CodigosDeVinculacion,
    private readonly reloj: Reloj,
  ) {}

  estado(cuentaId: number) {
    return this.vinculaciones.estado(cuentaId, this.reloj.ahora());
  }

  async abrir(cuentaId: number) {
    const clave = this.codigos.deRecepcion();
    await this.vinculaciones.abrir(cuentaId, clave, this.reloj.ahora());
    return { clave };
  }

  autorizar(datos: PedidoEnRecepcion, personalId: number) {
    return this.vinculaciones.autorizar(datos, personalId, this.reloj.ahora());
  }

  async enviar(cuentaId: number, canal: CanalDelCodigo, contacto: string) {
    const codigo = this.codigos.deContacto();
    const destino = await this.vinculaciones.emitir({
      cuentaId,
      canal,
      contacto,
      codigo,
      ahora: this.reloj.ahora(),
    });
    try {
      await this.entrega.enviar(canal, destino, codigo);
    } catch (error) {
      await this.vinculaciones.invalidarCodigo(cuentaId, codigo);
      throw error;
    }
  }

  async confirmar(cuentaId: number, codigo: string) {
    if (
      !(await this.vinculaciones.confirmar(
        cuentaId,
        codigo,
        this.reloj.ahora(),
      ))
    )
      throw new ConflictoError(
        'El código es incorrecto, venció o ya se agotaron los intentos.',
        {},
      );
  }
}
