import type { Cifrador } from '../../../../compartido/aplicacion/cifrador.port';
import { DocumentoIdentidad } from '../../../../compartido/dominio/documento-identidad.value-object';
import { DOCUMENTO_DE_LA_BOLETA } from '../../../../compartido/infraestructura/cifrado/documento-de-la-boleta';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import type { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import type {
  CobroSinComprobante,
  DevolucionSinNota,
} from '../../aplicacion/comprobantes.port';
import {
  adquirenteDeLaFila,
  COLUMNAS_DEL_ADQUIRENTE,
} from './comprobante-cifrado';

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

function partesDelDocumento(valor: string): [string, string] {
  const [tipo, numero] = valor.split(':');
  return [tipo, numero];
}

function titularDelCobro(cifrador: Cifrador, fila: FilaDelCobro) {
  if (fila.boletaSinDocumento || fila.facturaRucCifrado) return null;
  const titular = fila.reserva.titular;
  const { tipoDocumento, numeroDocumentoCifrado } = titular;
  const documento = fila.documentoDeBoletaCifrado
    ? DocumentoIdentidad.crear(
        ...partesDelDocumento(
          cifrador.descifrar(
            fila.documentoDeBoletaCifrado,
            DOCUMENTO_DE_LA_BOLETA,
          ),
        ),
      )
    : tipoDocumento &&
      numeroDocumentoCifrado &&
      DocumentoIdentidad.crear(
        tipoDocumento,
        cifrador.descifrar(numeroDocumentoCifrado),
      );
  return documento
    ? {
        tipoDeDocumento: documento.tipo,
        numero: documento.numero,
        nombres: cifrador.descifrar(titular.nombresCifrado),
        apellidos: cifrador.descifrar(titular.apellidosCifrado),
      }
    : null;
}

function aCobro(cifrador: Cifrador, fila: FilaDelCobro): CobroSinComprobante {
  const descifrar = (valor: string, contexto?: string) =>
    cifrador.descifrar(valor, contexto);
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
    titular: titularDelCobro(cifrador, fila),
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

/** Cobros en línea aprobados que aún no tienen su boleta o factura electrónica. */
export async function cobrosEnLineaSinComprobante(
  prisma: PrismaService,
  cifrador: Cifrador,
  limite: number,
): Promise<CobroSinComprobante[]> {
  if (limite <= 0) return [];
  const filas = await prisma.intentoDePago.findMany({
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
  return filas.map((fila) => aCobro(cifrador, fila));
}

const SELECT_DEVOLUCION = {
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
          datosDelLocalId: true,
          ...COLUMNAS_DEL_ADQUIRENTE,
        },
      },
    },
  },
} satisfies Prisma.DevolucionEnLineaSelect;

/** Devoluciones en línea ya hechas cuyo comprobante aún no tiene su nota de crédito. */
export async function devolucionesEnLineaSinNota(
  prisma: PrismaService,
  cifrador: Cifrador,
  limite: number,
): Promise<DevolucionSinNota[]> {
  if (limite <= 0) return [];
  const filas = await prisma.devolucionEnLinea.findMany({
    where: {
      estado: 'DEVUELTA',
      notaDeCredito: { is: null },
      intentoDePago: { comprobantes: { some: {} } },
    },
    select: SELECT_DEVOLUCION,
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
          adquirente: adquirenteDeLaFila(cifrador, modifica),
        },
      },
    ];
  });
}
