import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import { DOCUMENTO_DE_LA_BOLETA } from '../../../../compartido/infraestructura/cifrado/documento-de-la-boleta';
import { DocumentoIdentidad } from '../../../../compartido/dominio/documento-identidad.value-object';
import { indiceUnicoViolado } from '../../../../compartido/infraestructura/prisma/indice-unico-violado';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import type {
  CobroSinComprobante,
  ComprobanteFirmado,
  ComprobanteNuevo,
  ComprobantePorEnviar,
  Comprobantes,
  DevolucionSinNota,
  RespuestaGuardada,
} from '../../aplicacion/comprobantes.port';
import {
  adquirenteDeLaFila,
  cifrarComprobante,
  COLUMNAS_DEL_ADQUIRENTE,
  CONTEXTO,
  TIPO_EN_LA_BASE,
} from './comprobante-cifrado';

// Tras estos envíos sin respuesta, deja de intentarse solo: lo revisa una persona.
const MAXIMO_DE_ENVIOS = 20;

const DEL_COBRO = {
  id: true,
  monto: true,
  boletaSinDocumento: true,
  documentoDeBoletaCifrado: true,
  facturaRucCifrado: true,
  facturaRazonSocialCifrada: true,
  facturaDireccionCifrada: true,
  pagos: { select: { concepto: true } },
  reserva: {
    select: {
      id: true,
      inicio: true,
      fin: true,
      cancha: { select: { nombre: true } },
      titular: {
        select: {
          tipoDocumento: true,
          numeroDocumentoCifrado: true,
          nombresCifrado: true,
          apellidosCifrado: true,
        },
      },
    },
  },
} satisfies Prisma.IntentoDePagoSelect;

type FilaDelCobro = Prisma.IntentoDePagoGetPayload<{
  select: typeof DEL_COBRO;
}>;

/** Los comprobantes sobre PostgreSQL: el número sale del correlativo de su serie, bloqueado. */
@Injectable()
export class PrismaComprobantesAdapter implements Comprobantes {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  async cobrosSinComprobante(limite: number): Promise<CobroSinComprobante[]> {
    const filas = await this.prisma.intentoDePago.findMany({
      where: {
        estado: 'APROBADO',
        comprobantes: { none: {} },
        OR: [
          { boletaSinDocumento: true },
          { documentoDeBoletaCifrado: { not: null } },
          { facturaRucCifrado: { not: null } },
          {
            reserva: {
              titular: {
                tipoDocumento: { not: null },
                numeroDocumentoCifrado: { not: null },
              },
            },
          },
        ],
      },
      select: DEL_COBRO,
      orderBy: { id: 'asc' },
      take: limite,
    });
    return filas.map((fila) => this.aCobro(fila));
  }

  private aCobro(fila: FilaDelCobro): CobroSinComprobante {
    const descifrar = (valor: string, contexto?: string) =>
      this.cifrador.descifrar(valor, contexto);
    const conceptos = new Set(fila.pagos.map(({ concepto }) => concepto));
    const conceptosDelTurno = [...conceptos].filter(
      (concepto) => concepto !== 'MATERIAL',
    );
    return {
      intentoId: fila.id,
      reservaId: fila.reserva.id,
      cancha: fila.reserva.cancha.nombre,
      inicio: fila.reserva.inicio,
      fin: fila.reserva.fin,
      monto: aMonto(fila.monto),
      conceptos: conceptosDelTurno.length ? conceptosDelTurno : ['ADELANTO'],
      boletaSinDocumento: fila.boletaSinDocumento,
      titular: this.titularDelCobro(fila),
      factura:
        fila.facturaRucCifrado && fila.facturaRazonSocialCifrada
          ? {
              ruc: descifrar(
                fila.facturaRucCifrado,
                'intento_de_pago.factura_ruc',
              ),
              razonSocial: descifrar(
                fila.facturaRazonSocialCifrada,
                'intento_de_pago.factura_razon_social',
              ),
              direccion: fila.facturaDireccionCifrada
                ? descifrar(
                    fila.facturaDireccionCifrada,
                    'intento_de_pago.factura_direccion',
                  )
                : null,
            }
          : null,
    };
  }
  private titularDelCobro(fila: FilaDelCobro) {
    if (fila.boletaSinDocumento || fila.facturaRucCifrado) return null;
    const titular = fila.reserva.titular;
    const { tipoDocumento, numeroDocumentoCifrado } = titular;
    const documento = fila.documentoDeBoletaCifrado
      ? DocumentoIdentidad.crear(...partesDelDocumento(this.cifrador.descifrar(fila.documentoDeBoletaCifrado, DOCUMENTO_DE_LA_BOLETA)))
      : tipoDocumento && numeroDocumentoCifrado && DocumentoIdentidad.crear(tipoDocumento, this.cifrador.descifrar(numeroDocumentoCifrado));
    return documento ? {
      tipoDeDocumento: documento.tipo,
      numero: documento.numero,
      nombres: this.cifrador.descifrar(titular.nombresCifrado),
      apellidos: this.cifrador.descifrar(titular.apellidosCifrado),
    } : null;
  }

  async devolucionesSinNota(limite: number): Promise<DevolucionSinNota[]> {
    const filas = await this.prisma.devolucionEnLinea.findMany({
      where: {
        estado: 'DEVUELTA',
        notaDeCredito: { is: null },
        intentoDePago: { comprobantes: { some: {} } },
      },
      select: {
        id: true,
        monto: true,
        intentoDePago: {
          select: {
            comprobantes: {
              select: {
                id: true,
                tipo: true,
                serie: true,
                numero: true,
                total: true,
                descripcion: true,
                reservaId: true,
                ...COLUMNAS_DEL_ADQUIRENTE,
              },
            },
          },
        },
      },
      orderBy: { id: 'asc' },
      take: limite,
    });
    return filas.flatMap(({ id, monto, intentoDePago }) => {
      const modifica = intentoDePago.comprobantes[0];
      if (!modifica || modifica.tipo === 'NOTA_DE_CREDITO') return [];
      return [
        {
          devolucionId: id,
          reservaId: modifica.reservaId,
          monto: aMonto(monto),
          modifica: {
            ...modifica,
            tipo: modifica.tipo,
            total: aMonto(modifica.total),
            adquirente: adquirenteDeLaFila(this.cifrador, modifica),
          },
        },
      ];
    });
  }

  async guardar(
    nuevo: ComprobanteNuevo,
    firmar: (numero: number) => ComprobanteFirmado,
  ): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        // El upsert de Prisma consulta y luego inserta: dos emisiones a la vez chocaban al crear la serie.
        await tx.$executeRaw`
          INSERT INTO correlativo_de_comprobante (tipo, serie, ultimo)
          VALUES (${TIPO_EN_LA_BASE[nuevo.tipo]}::tipo_de_comprobante, ${nuevo.serie}, 0)
          ON CONFLICT DO NOTHING`;
        // Dos emisiones a la vez esperan este bloqueo: ningún número se repite ni se salta.
        const [{ ultimo }] = await tx.$queryRaw<{ ultimo: number }[]>`
          SELECT ultimo FROM correlativo_de_comprobante
          WHERE tipo = ${TIPO_EN_LA_BASE[nuevo.tipo]}::tipo_de_comprobante AND serie = ${nuevo.serie}
          FOR UPDATE`;
        const numero = ultimo + 1;
        const firmado = firmar(numero);
        await tx.comprobante.create({
          data: cifrarComprobante(this.cifrador, { ...nuevo, numero, firmado }),
        });
        await tx.correlativoDeComprobante.update({
          where: { tipo_serie: { tipo: nuevo.tipo, serie: nuevo.serie } },
          data: { ultimo: numero },
        });
      });
    } catch (error) {
      // Otra vuelta ya emitió el de este cobro o devolución: no se emite dos veces.
      const indice = indiceUnicoViolado(error);
      if (
        indice === 'comprobante_un_comprobante_por_cobro_key' ||
        indice === 'comprobante_devolucion_en_linea_id_key'
      )
        return;
      throw error;
    }
  }

  async porEnviar(limite: number): Promise<ComprobantePorEnviar[]> {
    const filas = await this.prisma.comprobante.findMany({
      where: { estado: 'POR_ENVIAR', intentos: { lt: MAXIMO_DE_ENVIOS } },
      select: {
        id: true,
        tipo: true,
        serie: true,
        numero: true,
        datosDelLocalId: true,
        xmlCifrado: true,
      },
      orderBy: { id: 'asc' },
      take: limite,
    });
    return filas.map(({ xmlCifrado, ...fila }) => ({
      ...fila,
      xml: this.cifrador.descifrar(xmlCifrado, CONTEXTO.xml),
    }));
  }

  async tomarParaEnviar(id: number, ahora: Date): Promise<boolean> {
    const haceUnMinuto = new Date(ahora.getTime() - 60_000);
    const { count } = await this.prisma.comprobante.updateMany({
      where: {
        id,
        estado: 'POR_ENVIAR',
        OR: [
          { ultimoIntentoEn: null },
          { ultimoIntentoEn: { lt: haceUnMinuto } },
        ],
      },
      data: { ultimoIntentoEn: ahora },
    });
    return count === 1;
  }

  async anotarRespuesta(
    id: number,
    respuesta: RespuestaGuardada,
    ahora: Date,
  ): Promise<void> {
    await this.prisma.comprobante.updateMany({
      where: { id, estado: 'POR_ENVIAR' },
      data: {
        estado: respuesta.estado,
        codigoDeRespuesta:
          respuesta.estado === 'POR_ENVIAR' ? null : respuesta.codigo,
        mensajeDeRespuesta: respuesta.mensaje.slice(0, 500),
        cdrCifrado: respuesta.cdr
          ? this.cifrador.cifrar(respuesta.cdr, CONTEXTO.cdr)
          : null,
        intentos: { increment: 1 },
        ultimoIntentoEn: ahora,
      },
    });
  }
}


function partesDelDocumento(valor: string): [string, string] {
  const [tipo, numero] = valor.split(':');
  return [tipo, numero];
}
