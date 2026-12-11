import { Monto } from '../../../src/compartido/dominio/monto.value-object';
import type {
  CobroSinComprobante,
  ComprobanteFirmado,
  ComprobanteNuevo,
  ComprobantePorEnviar,
  Comprobantes,
  DevolucionSinNota,
  RespuestaGuardada,
} from '../../../src/modulos/comprobantes/aplicacion/comprobantes.port';
import type {
  EmisorDeComprobantes,
  RespuestaDeSunat,
  Sunat,
} from '../../../src/modulos/comprobantes/aplicacion/sunat.port';
import type { ComprobanteParaFirmar } from '../../../src/modulos/comprobantes/dominio/comprobante-para-firmar';

export interface ComprobanteEnMemoria
  extends ComprobanteNuevo, ComprobanteFirmado {
  id: number;
  numero: number;
  respuesta: RespuestaGuardada | null;
}

/** Los comprobantes en memoria, con un correlativo por serie como la base. */
export class ComprobantesEnMemoria implements Comprobantes {
  readonly guardados: ComprobanteEnMemoria[] = [];

  constructor(
    public cobros: CobroSinComprobante[] = [],
    public devoluciones: DevolucionSinNota[] = [],
  ) {}

  cobrosSinComprobante() {
    return Promise.resolve(
      this.cobros.filter(
        ({ intentoId, pagoId }) =>
          !this.guardados.some(
            (c) =>
              (intentoId != null && c.intentoDePagoId === intentoId) ||
              (pagoId != null && c.pagoId === pagoId),
          ),
      ),
    );
  }

  pagoPresencialSinComprobante(pagoId: number) {
    const encontrado = this.cobros.find(
      (c) =>
        c.pagoId === pagoId && !this.guardados.some((g) => g.pagoId === pagoId),
    );
    return Promise.resolve(encontrado ?? null);
  }

  devolucionesSinNota() {
    return Promise.resolve(
      this.devoluciones.filter(
        ({ devolucionId, devolucionEntregadaId, devolucionDeRecorteId }) =>
          !this.guardados.some(
            (c) =>
              (devolucionId != null && c.devolucionEnLineaId === devolucionId) ||
              (devolucionEntregadaId != null &&
                c.devolucionEntregadaId === devolucionEntregadaId) ||
              (devolucionDeRecorteId != null &&
                c.devolucionDeRecorteId === devolucionDeRecorteId),
          ),
      ),
    );
  }

  devolucionPresencialSinNota(origen: {
    entregadaId?: number;
    recorteId?: number;
  }) {
    const encontrado = this.devoluciones.find(
      (d) =>
        (origen.entregadaId != null &&
          d.devolucionEntregadaId === origen.entregadaId &&
          !this.guardados.some(
            (g) => g.devolucionEntregadaId === origen.entregadaId,
          )) ||
        (origen.recorteId != null &&
          d.devolucionDeRecorteId === origen.recorteId &&
          !this.guardados.some(
            (g) => g.devolucionDeRecorteId === origen.recorteId,
          )),
    );
    return Promise.resolve(encontrado ?? null);
  }

  guardar(
    nuevo: ComprobanteNuevo,
    firmar: (numero: number) => ComprobanteFirmado,
  ) {
    const numero =
      this.guardados.filter(
        (c) => c.tipo === nuevo.tipo && c.serie === nuevo.serie,
      ).length + 1;
    this.guardados.push({
      ...nuevo,
      ...firmar(numero),
      id: this.guardados.length + 1,
      numero,
      respuesta: null,
    });
    return Promise.resolve();
  }

  porEnviar(): Promise<ComprobantePorEnviar[]> {
    return Promise.resolve(
      this.guardados
        .filter(
          ({ respuesta }) => !respuesta || respuesta.estado === 'POR_ENVIAR',
        )
        .map(({ id, tipo, serie, numero, datosDelLocalId, xml }) => ({
          id,
          tipo,
          serie,
          numero,
          datosDelLocalId,
          xml,
        })),
    );
  }

  tomarParaEnviar() {
    return Promise.resolve(true);
  }

  anotarRespuesta(id: number, respuesta: RespuestaGuardada) {
    this.guardados.find((c) => c.id === id)!.respuesta = respuesta;
    return Promise.resolve();
  }

  reabrirParaEnvio() {
    return Promise.resolve({ tipo: 'NO_ENCONTRADO' as const });
  }
}

/** SUNAT que «firma» poniendo los datos en el XML y responde lo que la prueba le indica. */
export class SunatDePrueba implements Sunat {
  readonly entorno = 'PRUEBAS' as const;
  readonly firmados: ComprobanteParaFirmar[] = [];
  readonly enviados: string[] = [];
  respuesta: RespuestaDeSunat = {
    tipo: 'ACEPTADO',
    codigo: '0',
    descripcion: 'Aceptada',
    observaciones: [],
    cdr: '<cdr/>',
  };

  firmar(comprobante: ComprobanteParaFirmar): ComprobanteFirmado {
    this.firmados.push(comprobante);
    return {
      xml: `<firmado>${comprobante.serie}-${comprobante.numero}</firmado>`,
      valorResumen: 'resumen',
    };
  }

  enviar(nombreDelArchivo: string): Promise<RespuestaDeSunat> {
    this.enviados.push(nombreDelArchivo);
    return Promise.resolve(this.respuesta);
  }
}

export const EMISOR_DE_PRUEBA: EmisorDeComprobantes = {
  vigente: () =>
    Promise.resolve({
      version: 3,
      ruc: '10609940463',
      razonSocial: 'VARGAS VILLANUEVA JOHEL ANDREE',
      direccion: 'Av. América Sur 1234, Trujillo',
    }),
  deLaVersion: () =>
    Promise.resolve({
      ruc: '10609940463',
      razonSocial: 'VARGAS VILLANUEVA JOHEL ANDREE',
      direccion: 'Av. América Sur 1234, Trujillo',
    }),
};

/** Un cobro de S/ 30 de adelanto del intento 7, pagado por Ana Ríos con DNI. */
export const unCobro = (
  cambios: Partial<CobroSinComprobante> = {},
): CobroSinComprobante => ({
  intentoId: 7,
  reservaId: 1,
  cancha: 'Cancha 1',
  inicio: new Date('2026-12-06T00:00:00Z'),
  fin: new Date('2026-12-06T01:00:00Z'),
  monto: Monto.crear('30'),
  conceptos: ['ADELANTO'],
  titular: {
    tipoDeDocumento: 'DNI',
    numero: '60994046',
    nombres: 'Ana',
    apellidos: 'Ríos Torres',
  },
  factura: null,
  ...cambios,
});
