import { Logger } from '@nestjs/common';
import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import {
  ConflictoError,
  NoEncontradoError,
} from '../../../compartido/dominio/dominio.error';
import { nombreDelArchivo } from '../dominio/comprobante';
import type { Comprobantes } from './comprobantes.port';
import { respuestaAGuardar } from './respuesta-de-sunat';
import type { EmisorDeComprobantes, Sunat } from './sunat.port';

interface Dependencias {
  comprobantes: Pick<Comprobantes, 'reabrirParaEnvio' | 'anotarRespuesta'>;
  sunat: Pick<Sunat, 'enviar'> | null;
  emisor: Pick<EmisorDeComprobantes, 'deLaVersion'>;
  reloj: Reloj;
}

export interface RespuestaDeReintentoDeComprobante {
  id: number;
  estado: 'ACEPTADO' | 'RECHAZADO' | 'POR_ENVIAR';
  codigo: string | null;
  mensaje: string;
}

/**
 * Reenvía a SUNAT un comprobante rechazado (o con envíos automáticos agotados),
 * conservando su XML firmado y registrando quién pidió el reintento.
 */
export class ReintentarComprobanteUseCase {
  private readonly registro = new Logger('Comprobantes');

  constructor(private readonly d: Dependencias) {}

  async ejecutar(
    id: number,
    administradorId: number,
  ): Promise<RespuestaDeReintentoDeComprobante> {
    if (!this.d.sunat) {
      throw new ConflictoError(
        'El envío a SUNAT no está habilitado en este entorno.',
        {},
      );
    }
    const comprobante = await this.reabrir(id, administradorId);
    const ruc = (await this.d.emisor.deLaVersion(comprobante.datosDelLocalId))
      ?.ruc;
    if (!ruc) {
      throw new ConflictoError(
        'Faltan los datos del emisor de ese comprobante.',
        {},
      );
    }
    const archivo = nombreDelArchivo(
      ruc,
      comprobante.tipo,
      comprobante.serie,
      comprobante.numero,
    );
    const respuesta = await this.d.sunat.enviar(archivo, comprobante.xml);
    const guardada = respuestaAGuardar(respuesta);
    await this.d.comprobantes.anotarRespuesta(
      id,
      guardada,
      this.d.reloj.ahora(),
    );
    if (respuesta.tipo === 'RECHAZADO') {
      this.registro.error(
        `SUNAT volvió a rechazar ${archivo}: ${respuesta.codigo} ${respuesta.descripcion}`,
      );
    }
    return {
      id,
      estado: guardada.estado,
      codigo: guardada.codigo,
      mensaje: guardada.mensaje,
    };
  }

  private async reabrir(id: number, administradorId: number) {
    const apertura = await this.d.comprobantes.reabrirParaEnvio(
      id,
      administradorId,
      this.d.reloj.ahora(),
    );
    if (apertura.tipo === 'NO_ENCONTRADO') {
      throw new NoEncontradoError('No se encontró ese comprobante.');
    }
    if (apertura.tipo === 'NO_REINTENTABLE') {
      throw new ConflictoError('Ese comprobante ya no requiere reintento.', {});
    }
    return apertura.comprobante;
  }
}
