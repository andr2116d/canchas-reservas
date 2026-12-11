import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import type { Prisma } from '../../../generated/prisma/client';
import { Celular } from '../../../compartido/dominio/celular.value-object';
import { Correo } from '../../../compartido/dominio/correo.value-object';
import type { Cifrador } from '../../../compartido/aplicacion/cifrador.port';
import { hashDeCelular, hashDeCorreo } from '../../usuarios/api-usuarios';
import {
  contactosDeLaFicha,
  type CanalDelCodigo,
} from '../dominio/vinculacion';
import type { PedidoEnRecepcion } from '../aplicacion/vinculaciones.port';

export const CUENTA_JUGADOR = {
  rol: 'JUGADOR',
  estado: 'ACTIVO',
  contrasenaHash: { not: null },
} as const;
export const FICHA_INVITADO = {
  rol: 'JUGADOR',
  estado: 'ACTIVO',
  contrasenaHash: null,
  reservasComoTitular: { some: { canal: 'RECEPCION' } },
} as const;

export function hashDelContacto(
  canal: CanalDelCodigo,
  escrito: string,
  cifrador: Cifrador,
) {
  return canal === 'WHATSAPP'
    ? hashDeCelular(Celular.crear(escrito), cifrador)
    : hashDeCorreo(Correo.crear(escrito), cifrador);
}

// Una cuenta de un documento distinto con el mismo contacto también lo hace ambiguo.
export async function seComparte(
  tx: Prisma.TransactionClient,
  documentoHash: string,
  campo: 'celularHash' | 'correoHash',
  hash: string | null,
) {
  if (!hash) return false;
  return (
    (await tx.usuario.count({
      where: {
        rol: 'JUGADOR',
        [campo]: hash,
        OR: [
          { documentoHash: null },
          { documentoHash: { not: documentoHash } },
        ],
      },
    })) > 0
  );
}

export async function tieneCoincidencia(
  prisma: Pick<Prisma.TransactionClient, 'usuario'>,
  cuenta: {
    documentoHash: string | null;
    celularHash: string | null;
    correoHash: string | null;
  },
) {
  const { documentoHash, celularHash, correoHash } = cuenta;
  if (!documentoHash) return false;
  const contactos = [
    ...(celularHash ? [{ celularHash }] : []),
    ...(correoHash ? [{ correoHash }] : []),
  ];
  const ficha = await prisma.usuario.findFirst({
    where: {
      ...FICHA_INVITADO,
      vinculacionDeInvitado: null,
      documentoHash,
      OR: contactos,
    },
    select: { id: true },
  });
  return ficha !== null;
}

export async function autorizarContactos(
  tx: Prisma.TransactionClient,
  documentoHash: string,
  {
    celularHash,
    correoHash,
  }: { celularHash: string | null; correoHash: string | null },
  contacto: PedidoEnRecepcion['contacto'],
) {
  const whatsapp =
    contacto === 'WHATSAPP' || contacto === 'AMBOS' ? celularHash : null;
  const correo =
    contacto === 'CORREO' || contacto === 'AMBOS' ? correoHash : null;
  const [celularCompartido, correoCompartido] = await Promise.all([
    seComparte(tx, documentoHash, 'celularHash', whatsapp),
    seComparte(tx, documentoHash, 'correoHash', correo),
  ]);
  const requiereWhatsApp = contacto === 'WHATSAPP' || contacto === 'AMBOS';
  const requiereCorreo = contacto === 'CORREO' || contacto === 'AMBOS';
  if (
    (requiereWhatsApp && (!whatsapp || celularCompartido)) ||
    (requiereCorreo && (!correo || correoCompartido))
  )
    throw new ConflictoError(
      'Un contacto falta o está compartido. Elige un medio disponible o vincula en recepción.',
      {},
    );
  return { celularConfirmado: whatsapp, correoConfirmado: correo };
}

export const CONTACTOS_DEL_PEDIDO = {
  invitado: {
    select: {
      documentoHash: true,
      celularHash: true,
      correoHash: true,
      celularCifrado: true,
      correoCifrado: true,
    },
  },
  cuenta: { select: { documentoHash: true } },
} as const;

type PedidoConContactos = Prisma.VinculacionDeReservasGetPayload<{
  include: typeof CONTACTOS_DEL_PEDIDO;
}>;

export async function elContactoSigueVigente(
  tx: Prisma.TransactionClient,
  fila: PedidoConContactos,
) {
  if (fila.cuenta.documentoHash !== fila.invitado?.documentoHash) return false;
  const canal = fila.canalDelCodigo;
  if (canal !== 'WHATSAPP' && canal !== 'CORREO') return false;
  const contacto =
    canal === 'WHATSAPP' ? fila.celularConfirmado : fila.correoConfirmado;
  return (
    contacto !== null &&
    Boolean(await destinoDelCodigo(tx, fila, contacto, canal))
  );
}

type FichaConContactos = {
  celularHash: string | null;
  correoHash: string | null;
  documentoHash: string | null;
  celularCifrado: string | null;
  correoCifrado: string | null;
};

export async function destinoDelCodigo(
  tx: Prisma.TransactionClient,
  fila: {
    celularConfirmado: string | null;
    correoConfirmado: string | null;
    invitado: FichaConContactos | null;
  },
  escrito: string,
  canal: CanalDelCodigo,
) {
  const ficha = fila.invitado;
  if (!ficha?.documentoHash) return null;
  const esWhatsapp = canal === 'WHATSAPP';
  const actual = esWhatsapp ? ficha.celularHash : ficha.correoHash;
  if (actual !== escrito) return null;
  const compartido = await seComparte(
    tx,
    ficha.documentoHash,
    esWhatsapp ? 'celularHash' : 'correoHash',
    actual,
  );
  const habilitados = contactosDeLaFicha(
    { celular: fila.celularConfirmado, correo: fila.correoConfirmado },
    {
      celular: esWhatsapp ? escrito : null,
      correo: esWhatsapp ? null : escrito,
    },
    { celular: compartido, correo: compartido },
  );
  if (!habilitados.includes(canal)) return null;
  return esWhatsapp ? ficha.celularCifrado : ficha.correoCifrado;
}

export async function fichaParaVincular(
  tx: Prisma.TransactionClient,
  documentoHash: string,
  cuentaId: number,
) {
  return tx.usuario.findFirst({
    where: {
      ...FICHA_INVITADO,
      documentoHash,
      OR: [
        { vinculacionDeInvitado: null },
        { vinculacionDeInvitado: { cuentaId, vinculadaEn: null } },
      ],
    },
    select: { id: true, celularHash: true, correoHash: true },
  });
}
