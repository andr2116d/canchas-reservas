import type { Cifrador } from '../../../../compartido/aplicacion/cifrador.port';
import { MAXIMO_DE_BOLETA_SIN_DOCUMENTO } from '../../../../compartido/dominio/comprobante-de-cobro';
import { DocumentoIdentidad } from '../../../../compartido/dominio/documento-identidad.value-object';
import { Monto } from '../../../../compartido/dominio/monto.value-object';
import { DOCUMENTO_DE_LA_BOLETA } from '../../../../compartido/infraestructura/cifrado/documento-de-la-boleta';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import type { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import type { CobroSinComprobante } from '../../aplicacion/comprobantes.port';
import {
  descripcionDelMaterial,
  type FacturaPedida,
  type TitularDelCobro,
} from '../../dominio/comprobante';

const DEL_PAGO = {
  id: true,
  concepto: true,
  monto: true,
  redondeo: true,
  boletaSinDocumento: true,
  documentoDeBoletaCifrado: true,
  facturaRucCifrado: true,
  facturaRazonSocialCifrada: true,
  facturaDireccionCifrada: true,
  ampliacion: { select: { cancha: true, inicio: true, fin: true } },
  reserva: {
    select: {
      id: true,
      codigo: true,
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
      devolucionDeMaterial: {
        select: {
          materiales: {
            where: { unidadesConCargo: { gt: 0 } },
            select: { nombre: true, unidadesConCargo: true },
            orderBy: { adicionalId: 'asc' },
          },
        },
      },
    },
  },
} satisfies Prisma.PagoSelect;

type FilaDelPago = Prisma.PagoGetPayload<{ select: typeof DEL_PAGO }>;

function leerFactura(
  cifrador: Cifrador,
  fila: FilaDelPago,
): FacturaPedida | null {
  if (!fila.facturaRucCifrado || !fila.facturaRazonSocialCifrada) return null;
  return {
    ruc: cifrador.descifrar(fila.facturaRucCifrado, 'pago.factura_ruc'),
    razonSocial: cifrador.descifrar(
      fila.facturaRazonSocialCifrada,
      'pago.factura_razon_social',
    ),
    direccion: fila.facturaDireccionCifrada
      ? cifrador.descifrar(
          fila.facturaDireccionCifrada,
          'pago.factura_direccion',
        )
      : null,
  };
}

function crearDocumentoDesdeValor(valor: string): DocumentoIdentidad {
  const [tipo, numero] = valor.split(':');
  return DocumentoIdentidad.crear(tipo, numero);
}

function leerTitular(
  cifrador: Cifrador,
  fila: FilaDelPago,
): TitularDelCobro | null {
  if (fila.boletaSinDocumento || fila.facturaRucCifrado) return null;
  const titular = fila.reserva.titular;
  const documento = fila.documentoDeBoletaCifrado
    ? crearDocumentoDesdeValor(
        cifrador.descifrar(
          fila.documentoDeBoletaCifrado,
          DOCUMENTO_DE_LA_BOLETA,
        ),
      )
    : titular.tipoDocumento && titular.numeroDocumentoCifrado
      ? DocumentoIdentidad.crear(
          titular.tipoDocumento,
          cifrador.descifrar(titular.numeroDocumentoCifrado),
        )
      : null;
  if (!documento) return null;
  return {
    tipoDeDocumento: documento.tipo,
    numero: documento.numero,
    nombres: cifrador.descifrar(titular.nombresCifrado),
    apellidos: cifrador.descifrar(titular.apellidosCifrado),
  };
}

function mapearPago(
  cifrador: Cifrador,
  fila: FilaDelPago,
): CobroSinComprobante | null {
  const cobrado = aMonto(fila.monto).centimos - aMonto(fila.redondeo).centimos;
  if (cobrado <= 0) return null;
  const factura = leerFactura(cifrador, fila);
  const titular = leerTitular(cifrador, fila);
  const boletaSinDocumento =
    fila.boletaSinDocumento ||
    (!factura &&
      !titular &&
      cobrado <= MAXIMO_DE_BOLETA_SIN_DOCUMENTO.centimos);
  if (!factura && !boletaSinDocumento && !titular) return null;
  const esMaterial = fila.concepto === 'MATERIAL';
  const articulos =
    fila.reserva.devolucionDeMaterial?.materiales.map(
      (m) => `${m.nombre} (${m.unidadesConCargo})`,
    ) ?? [];
  return {
    intentoId: null,
    pagoId: fila.id,
    reservaId: fila.reserva.id,
    cancha: fila.ampliacion?.cancha ?? fila.reserva.cancha.nombre,
    inicio: fila.ampliacion?.inicio ?? fila.reserva.inicio,
    fin: fila.ampliacion?.fin ?? fila.reserva.fin,
    monto: Monto.desdeCentimos(cobrado),
    conceptos: fila.concepto === 'MATERIAL' ? ['SALDO'] : [fila.concepto],
    descripcionPropia: esMaterial
      ? descripcionDelMaterial(articulos, fila.reserva.codigo)
      : undefined,
    boletaSinDocumento,
    titular,
    factura,
  };
}

/** Cobros registrados en recepción (sin intento en línea) que aún no tienen boleta o factura. */
export async function pagosPresencialesSinComprobante(
  prisma: PrismaService,
  cifrador: Cifrador,
  limite: number,
  pagoId?: number,
): Promise<CobroSinComprobante[]> {
  if (limite <= 0) return [];
  const filas = await prisma.pago.findMany({
    where: {
      ...(pagoId !== undefined ? { id: pagoId } : {}),
      intentoDePagoId: null,
      emitirComprobante: true,
      comprobante: { is: null },
      monto: { gt: 0 },
    },
    select: DEL_PAGO,
    orderBy: { id: 'asc' },
    take: limite,
  });
  return filas
    .map((fila) => mapearPago(cifrador, fila))
    .filter((item): item is CobroSinComprobante => item !== null);
}
