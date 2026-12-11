import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import { NoEncontradoError } from '../../../compartido/dominio/dominio.error';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import { nombreDelArchivo } from '../dominio/comprobante';
import type { ComprobantesDelTitular } from './comprobantes-del-titular.port';
import type { EmisorDeComprobantes, Sunat } from './sunat.port';

export interface ArchivoDelComprobante {
  nombre: string;
  tipo: 'application/pdf' | 'application/xml';
  contenido: Buffer;
}

type Imprimir = (
  comprobante: Awaited<ReturnType<ComprobantesDelTitular['paraImprimir']>>,
  emisor: NonNullable<Awaited<ReturnType<EmisorDeComprobantes['deLaVersion']>>>,
  entorno: Sunat['entorno'],
) => Promise<Buffer>;

/** Los comprobantes de una reserva del titular y la descarga de cada uno en PDF o en XML. */
export class VerComprobantesUseCase {
  constructor(
    private readonly comprobantes: ComprobantesDelTitular,
    private readonly emisor: Pick<EmisorDeComprobantes, 'deLaVersion'>,
    private readonly entorno: Sunat['entorno'],
    private readonly imprimir: Imprimir,
  ) {}

  async deLaReserva(titularId: number, codigo: string) {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    const lista = await this.comprobantes.deLaReserva(titularId, codigo);
    return lista.map(({ total, ...comprobante }) => ({
      ...comprobante,
      total: total.enSoles(),
    }));
  }

  async deLaReservaParaPersonal(codigo: string) {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    const lista = await this.comprobantes.deLaReservaPorCodigo(codigo);
    return lista.map(({ total, ...comprobante }) => ({
      ...comprobante,
      total: total.enSoles(),
    }));
  }

  private async construirArchivo(
    comprobante: Awaited<ReturnType<ComprobantesDelTitular['paraImprimir']>>,
    formato: 'pdf' | 'xml',
  ): Promise<ArchivoDelComprobante> {
    const emisor = await this.emisor.deLaVersion(comprobante.datosDelLocalId);
    if (!emisor) throw new NoEncontradoError('Este comprobante no existe.');
    const nombre = nombreDelArchivo(
      emisor.ruc,
      comprobante.tipo,
      comprobante.serie,
      comprobante.numero,
    );
    if (formato === 'xml')
      return {
        nombre: `${nombre}.xml`,
        tipo: 'application/xml',
        contenido: Buffer.from(comprobante.xml),
      };
    return {
      nombre: `${nombre}.pdf`,
      tipo: 'application/pdf',
      contenido: await this.imprimir(comprobante, emisor, this.entorno),
    };
  }

  async descargar(
    titularId: number,
    codigo: string,
    id: number,
    formato: 'pdf' | 'xml',
  ): Promise<ArchivoDelComprobante> {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    const comprobante = await this.comprobantes.paraImprimir(
      titularId,
      codigo,
      id,
    );
    return this.construirArchivo(comprobante, formato);
  }

  async descargarParaPersonal(
    codigo: string,
    id: number,
    formato: 'pdf' | 'xml',
  ): Promise<ArchivoDelComprobante> {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    const comprobante = await this.comprobantes.paraImprimirPorCodigo(
      codigo,
      id,
    );
    return this.construirArchivo(comprobante, formato);
  }
}
