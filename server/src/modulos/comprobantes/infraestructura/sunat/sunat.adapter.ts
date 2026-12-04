import type { ComprobanteFirmado } from '../../aplicacion/comprobantes.port';
import type { RespuestaDeSunat, Sunat } from '../../aplicacion/sunat.port';
import type { ComprobanteParaFirmar } from '../../dominio/comprobante-para-firmar';
import { firmarComprobante } from '../xml/firma-del-comprobante';
import { xmlDelComprobante } from '../xml/xml-del-comprobante';
import type { ConfiguracionDeSunat } from './configuracion-de-sunat';
import { enviarASunat } from './envio-a-sunat';

const LARGO_DEL_RUC = 11;

/** Firma con el certificado del emisor y envía al servicio de SUNAT que indica el entorno. */
export class SunatAdapter implements Sunat {
  constructor(private readonly configuracion: ConfiguracionDeSunat) {}

  get entorno() {
    return this.configuracion.entorno;
  }

  firmar(comprobante: ComprobanteParaFirmar): ComprobanteFirmado {
    const { certificado, llavePrivada } = this.configuracion;
    return firmarComprobante(xmlDelComprobante(comprobante), {
      certificado,
      llavePrivada,
    });
  }

  /** El usuario SOL va precedido del RUC del emisor, que es el comienzo del nombre del archivo. */
  enviar(nombreDelArchivo: string, xml: string): Promise<RespuestaDeSunat> {
    const { url, usuarioSol, claveSol } = this.configuracion;
    const ruc = nombreDelArchivo.slice(0, LARGO_DEL_RUC);
    return enviarASunat(nombreDelArchivo, xml, {
      url,
      usuario: `${ruc}${usuarioSol}`,
      clave: claveSol,
    });
  }
}
