import { Logger } from '@nestjs/common';
import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import {
  fechaEnLima,
  horaEnLima,
} from '../../../compartido/dominio/momento-en-lima';
import {
  adquirenteDelCobro,
  descripcionDelTurno,
  motivoDeLaNota,
  nombreDelArchivo,
  serieDe,
} from '../dominio/comprobante';
import type { Emisor } from '../dominio/comprobante-para-firmar';
import { desglosarIgv } from '../dominio/montos-del-comprobante';
import type {
  CobroSinComprobante,
  ComprobanteNuevo,
  Comprobantes,
  DevolucionSinNota,
  OrigenDeDevolucionPresencial,
  RespuestaGuardada,
} from './comprobantes.port';
import type {
  EmisorDeComprobantes,
  RespuestaDeSunat,
  Sunat,
} from './sunat.port';

// Por vuelta, para que una vuelta no se alargue; lo que falte sigue en la próxima.
const POR_VUELTA = 20;
// SUNAT frena los envíos muy seguidos (responde 401): se espera un poco entre uno y otro.
const ENTRE_ENVIOS = 3_000;
const SUSTENTO = 'Devolución de lo pagado en línea';

interface Dependencias {
  comprobantes: Comprobantes;
  sunat: Sunat;
  emisor: EmisorDeComprobantes;
  reloj: Reloj;
  pausa?: (milisegundos: number) => Promise<void>;
}

const esperar = (milisegundos: number) =>
  new Promise<void>((listo) => setTimeout(listo, milisegundos));

function aGuardar(respuesta: RespuestaDeSunat): RespuestaGuardada {
  if (respuesta.tipo === 'EXCEPCION')
    return {
      estado: 'POR_ENVIAR',
      codigo: null,
      mensaje: respuesta.descripcion,
      cdr: null,
    };
  const observaciones =
    respuesta.tipo === 'ACEPTADO' ? respuesta.observaciones : [];
  return {
    estado: respuesta.tipo,
    codigo: respuesta.codigo,
    mensaje: [respuesta.descripcion, ...observaciones].join(' · '),
    cdr: respuesta.cdr,
  };
}

/**
 * Emite la boleta o factura de cada cobro en línea aprobado y la nota de crédito de cada
 * devolución hecha: las firma con su número y las envía a SUNAT. Lo que SUNAT no recibió se
 * vuelve a enviar en la próxima vuelta; un rechazo queda anotado.
 */
export class EmitirComprobantesUseCase {
  private readonly registro = new Logger('Comprobantes');

  constructor(private readonly d: Dependencias) {}

  /** Devuelve cuántos comprobantes emitió en esta vuelta. */
  async ejecutar(): Promise<number> {
    const emisor = await this.d.emisor.vigente();
    if (!emisor) return 0;
    const cobros = await this.d.comprobantes.cobrosSinComprobante(POR_VUELTA);
    for (const cobro of cobros) await this.emitirDelCobro(cobro, emisor);
    const devoluciones =
      await this.d.comprobantes.devolucionesSinNota(POR_VUELTA);
    for (const devolucion of devoluciones)
      await this.emitirNota(devolucion, emisor);
    await this.enviarPendientes();
    return cobros.length + devoluciones.length;
  }

  /** Firma al instante el comprobante de un cobro presencial para poder imprimirlo de inmediato. */
  async emitirDePago(pagoId: number): Promise<boolean> {
    const emisor = await this.d.emisor.vigente();
    if (!emisor) return false;
    const cobro =
      await this.d.comprobantes.pagoPresencialSinComprobante(pagoId);
    if (!cobro) return false;
    await this.emitirDelCobro(cobro, emisor);
    return true;
  }

  /** Firma al instante la nota de crédito de una devolución presencial. */
  async emitirDeDevolucion(
    origen: OrigenDeDevolucionPresencial,
  ): Promise<boolean> {
    const emisor = await this.d.emisor.vigente();
    if (!emisor) return false;
    let emitidas = 0;
    while (emitidas < POR_VUELTA) {
      const devolucion =
        await this.d.comprobantes.devolucionPresencialSinNota(origen);
      if (!devolucion) break;
      await this.emitirNota(devolucion, emisor);
      emitidas++;
    }
    return emitidas > 0;
  }

  private momento() {
    const ahora = this.d.reloj.ahora();
    const segundos = String(ahora.getUTCSeconds()).padStart(2, '0');
    return {
      ahora,
      fecha: fechaEnLima(ahora),
      hora: `${horaEnLima(ahora)}:${segundos}`,
    };
  }

  private async emitir(
    nuevo: Omit<
      ComprobanteNuevo,
      'fechaDeEmision' | 'emitidoEn' | 'datosDelLocalId'
    >,
    emisor: Emisor & { version: number },
    nota: Parameters<Sunat['firmar']>[0]['nota'],
  ) {
    const { ahora, fecha, hora } = this.momento();
    const completo = {
      ...nuevo,
      fechaDeEmision: fecha,
      emitidoEn: ahora,
      datosDelLocalId: emisor.version,
    };
    const { version: _version, ...datosDelEmisor } = emisor;
    await this.d.comprobantes.guardar(completo, (numero) =>
      this.d.sunat.firmar({
        ...completo,
        numero,
        horaDeEmision: hora,
        emisor: datosDelEmisor,
        nota,
      }),
    );
  }

  private emitirDelCobro(
    cobro: CobroSinComprobante,
    emisor: Emisor & { version: number },
  ) {
    const { tipo, adquirente } = adquirenteDelCobro(
      cobro.titular,
      cobro.factura,
      cobro.boletaSinDocumento,
    );
    const nuevo = {
      tipo,
      serie: serieDe(tipo),
      reservaId: cobro.reservaId,
      intentoDePagoId: cobro.intentoId,
      pagoId: cobro.pagoId ?? null,
      devolucionEnLineaId: null,
      devolucionEntregadaId: null,
      devolucionDeRecorteId: null,
      referenciaId: null,
      motivoDeLaNota: null,
      adquirente,
      descripcion: cobro.descripcionPropia ?? descripcionDelTurno(cobro),
      desglose: desglosarIgv(cobro.monto),
    };
    return this.emitir(nuevo, emisor, null);
  }

  private async emitirNota(
    devolucion: DevolucionSinNota,
    emisor: Emisor & { version: number },
  ) {
    const { modifica } = devolucion;
    const motivo = motivoDeLaNota(devolucion.monto, modifica.total);
    const nuevo = {
      tipo: 'NOTA_DE_CREDITO' as const,
      serie: serieDe('NOTA_DE_CREDITO', modifica.tipo),
      reservaId: devolucion.reservaId,
      intentoDePagoId: null,
      pagoId: null,
      devolucionEnLineaId: devolucion.devolucionId,
      devolucionEntregadaId: devolucion.devolucionEntregadaId ?? null,
      devolucionDeRecorteId: devolucion.devolucionDeRecorteId ?? null,
      referenciaId: modifica.id,
      motivoDeLaNota: motivo,
      adquirente: modifica.adquirente,
      descripcion: modifica.descripcion,
      desglose: desglosarIgv(devolucion.monto),
    };
    const nota = {
      modifica: {
        tipo: modifica.tipo,
        serie: modifica.serie,
        numero: modifica.numero,
      },
      motivo,
      sustento: devolucion.sustento ?? SUSTENTO,
    };
    const version = modifica.datosDelLocalId ?? emisor.version;
    const original =
      version === emisor.version
        ? emisor
        : await this.d.emisor.deLaVersion(version);
    if (original) await this.emitir(nuevo, { ...original, version }, nota);
  }

  private async enviarPendientes(): Promise<void> {
    const pausa = this.d.pausa ?? esperar;
    const pendientes = await this.d.comprobantes.porEnviar(POR_VUELTA);
    for (const [indice, pendiente] of pendientes.entries()) {
      if (
        !(await this.d.comprobantes.tomarParaEnviar(
          pendiente.id,
          this.d.reloj.ahora(),
        ))
      )
        continue;
      if (indice > 0) await pausa(ENTRE_ENVIOS);
      const ruc = (await this.d.emisor.deLaVersion(pendiente.datosDelLocalId))
        ?.ruc;
      if (!ruc) continue;
      const { tipo, serie, numero } = pendiente;
      const archivo = nombreDelArchivo(ruc, tipo, serie, numero);
      const respuesta = await this.d.sunat.enviar(archivo, pendiente.xml);
      await this.d.comprobantes.anotarRespuesta(
        pendiente.id,
        aGuardar(respuesta),
        this.d.reloj.ahora(),
      );
      if (respuesta.tipo === 'RECHAZADO')
        this.registro.error(
          `SUNAT rechazó ${archivo}: ${respuesta.codigo} ${respuesta.descripcion}`,
        );
    }
  }
}
