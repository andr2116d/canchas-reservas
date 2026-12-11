import type { Cifrador } from '../../../../compartido/aplicacion/cifrador.port';
import { DOCUMENTO_DE_LA_BOLETA } from '../../../../compartido/infraestructura/cifrado/documento-de-la-boleta';
import type { Monto } from '../../../../compartido/dominio/monto.value-object';
import type { Prisma } from '../../../../generated/prisma/client';
import type { Pagador } from '../../aplicacion/pasarela-de-pagos.port';
import type { AperturaDelCobro } from '../../dominio/apertura-del-cobro';

type Transaccion = Prisma.TransactionClient;

interface Momento {
  reservaId: number;
  titularId: number;
  ahora: Date;
}

/**
 * La reserva guarda la versión de las condiciones aceptadas antes de pagar. Si la cuenta tenía
 * otra versión de los términos, también queda la nueva.
 */
export async function guardarAceptacion(
  tx: Transaccion,
  { reservaId, titularId, ahora, version }: Momento & { version: string },
): Promise<void> {
  const distinta = {
    OR: [
      { versionDeCondiciones: null },
      { versionDeCondiciones: { not: version } },
    ],
  };
  await tx.reserva.updateMany({
    where: { id: reservaId, ...distinta },
    data: { versionDeCondiciones: version, condicionesAceptadasEn: ahora },
  });
  await tx.usuario.updateMany({
    where: {
      id: titularId,
      OR: [
        { versionLegalAceptada: null },
        { versionLegalAceptada: { not: version } },
      ],
    },
    data: {
      versionLegalAceptada: version,
      aceptacionLegalEn: ahora,
      canalAceptacionLegal: 'web',
    },
  });
}

/** Lo que se paga con el crédito a favor queda como un pago del adelanto. */
export async function guardarCredito(
  tx: Transaccion,
  { reservaId, titularId, ahora }: Momento,
  credito: Monto,
): Promise<void> {
  if (credito.centimos === 0) return;
  await tx.pago.create({
    data: {
      reservaId,
      concepto: 'ADELANTO',
      monto: credito.enSoles(),
      metodo: 'CREDITO',
      registradoPorId: titularId,
      registradoEn: ahora,
    },
  });
}

/** Los datos de quien paga que pide la pasarela, descifrados solo para el cobro. */
export async function pagadorDe(
  tx: Transaccion,
  cifrador: Pick<Cifrador, 'descifrar'>,
  titularId: number,
): Promise<Pagador> {
  const cuenta = await tx.usuario.findUniqueOrThrow({
    where: { id: titularId },
    select: {
      nombresCifrado: true,
      apellidosCifrado: true,
      correoCifrado: true,
      celularCifrado: true,
    },
  });
  const descifrar = (valor: string | null) =>
    valor ? cifrador.descifrar(valor) : '';
  return {
    nombres: descifrar(cuenta.nombresCifrado),
    apellidos: descifrar(cuenta.apellidosCifrado),
    correo: descifrar(cuenta.correoCifrado),
    celular: descifrar(cuenta.celularCifrado),
  };
}

/**
 * Confirma la reserva si el crédito alcanzó; si no, guarda el cobro en curso y la deja esperando
 * su respuesta, sin vencer. Devuelve el id del cobro, o `null` si no hace falta.
 */
/** Los datos de la factura pedida, cifrados atados a su columna. */
export function datosFiscalesCifrados(cifrador: Cifrador, apertura: AperturaDelCobro) {
  if (apertura.tipo !== 'COBRAR') return {};
  const { documentoDeBoleta, factura } = apertura;
  if (documentoDeBoleta) return {
    documentoDeBoletaCifrado: cifrador.cifrar(documentoDeBoleta.identificador(), DOCUMENTO_DE_LA_BOLETA),
  };
  if (!factura) return {};
  const { ruc, razonSocial, direccion } = factura;
  return {
    facturaRucCifrado: cifrador.cifrar(ruc, 'intento_de_pago.factura_ruc'),
    facturaRazonSocialCifrada: cifrador.cifrar(
      razonSocial,
      'intento_de_pago.factura_razon_social',
    ),
    facturaDireccionCifrada: direccion
      ? cifrador.cifrar(direccion, 'intento_de_pago.factura_direccion')
      : null,
  };
}

export async function guardarCobroEnCurso(
  tx: Transaccion,
  { reservaId, ahora }: Omit<Momento, 'titularId'>,
  apertura: AperturaDelCobro,
  datosFiscales: ReturnType<typeof datosFiscalesCifrados> = {},
): Promise<number | null> {
  if (apertura.tipo === 'CONFIRMAR_CON_CREDITO') {
    await tx.reserva.update({
      where: { id: reservaId, estado: 'PENDIENTE_DE_PAGO' },
      data: { estado: 'CONFIRMADA', venceEn: null },
    });
    return null;
  }
  const { id } = await tx.intentoDePago.create({
    data: {
      reservaId,
      objetivo: apertura.objetivo,
      medio: apertura.medio,
      monto: apertura.monto.enSoles(),
      boletaSinDocumento: apertura.boletaSinDocumento ?? false,
      estado: 'EN_CURSO',
      creadoEn: ahora,
      ...datosFiscales,
    },
    select: { id: true },
  });
  await tx.reserva.update({
    where: { id: reservaId, estado: 'PENDIENTE_DE_PAGO' },
    data: { estado: 'PENDIENTE_DE_VALIDACION' },
  });
  return id;
}
