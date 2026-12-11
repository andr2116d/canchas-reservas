import type { Cifrador } from '../../../../compartido/aplicacion/cifrador.port';
import { Correo } from '../../../../compartido/dominio/correo.value-object';
import { ConflictoError } from '../../../../compartido/dominio/dominio.error';
import { leerUrlPublica } from '../../../../compartido/infraestructura/configuracion/url-publica';
import type { Prisma } from '../../../../generated/prisma/client';
import { encolarCorreoEn } from '../../../correo/api-correo';
import { CONTEXTO_DEL_CORREO, hashDelAcceso, validarDatosDeInvitado, vencimientoParaGestionar } from '../../../reserva-invitada/api-reserva-invitada';
import { aColumnasPersonales } from '../../../usuarios/api-usuarios';
import type { AccesoParaSeparar, DatosDeReservaInvitada, InvitadaSeparada, LimitesDePendientes } from '../../dominio/reserva.repository';
import { crearReservaEn } from './crear-reserva-en-prisma';

interface PedidoValidado {
  datos: DatosDeReservaInvitada;
  acceso: AccesoParaSeparar;
  limites: LimitesDePendientes;
  cifrador: Cifrador;
}

/** La ficha sin acceso, la reserva y su correo nacen en la misma transacción. */
export async function crearReservaInvitadaEn(tx: Prisma.TransactionClient, { datos, acceso, limites, cifrador }: PedidoValidado): Promise<InvitadaSeparada> {
  const accesoHash = hashDelAcceso(cifrador, acceso.clave);
  const ahora = datos.creadaEn;
  await tx.$queryRaw`SELECT id FROM solicitud_de_reserva_invitada WHERE acceso_hash = ${accesoHash} FOR UPDATE`;
  const fila = await tx.solicitudDeReservaInvitada.findUnique({
    where: { accesoHash },
    include: { reserva: { select: { codigo: true, venceEn: true } } },
  });
  if (!fila || fila.venceEn <= ahora) throw new ConflictoError('Verifica el correo para separar el turno.', {});
  if (fila.reserva) return { codigo: fila.reserva.codigo, venceEn: fila.reserva.venceEn ?? ahora, expiradas: [], creada: false };
  await comprobarPendientes(tx, fila.correoHash, ahora);
  const correo = Correo.crear(cifrador.descifrar(fila.correoCifrado, CONTEXTO_DEL_CORREO));
  const titular = await tx.usuario.create({ data: {
    ...aColumnasPersonales({ ...validarDatosDeInvitado(acceso, ahora), correo, documento: undefined }, cifrador),
    rol: 'JUGADOR', estado: 'ACTIVO', canalAceptacionLegal: 'WEB_INVITADO',
    versionLegalAceptada: acceso.versionLegalAceptada, aceptacionLegalEn: ahora,
  }, select: { id: true } });
  const { expiradas } = await crearReservaEn(tx, { ...datos, titularId: titular.id, creadaPorId: titular.id }, limites);
  const reserva = await tx.reserva.findUniqueOrThrow({ where: { codigo: datos.codigo }, select: { id: true, venceEn: true } });
  await tx.solicitudDeReservaInvitada.update({
    where: { id: fila.id }, data: { reservaId: reserva.id, venceEn: vencimientoParaGestionar(ahora) },
  });
  await enviarEnlace(tx, { correo: correo.direccion, codigo: datos.codigo, clave: acceso.clave, ahora, cifrador });
  return { codigo: datos.codigo, venceEn: reserva.venceEn ?? ahora, expiradas, creada: true };
}

async function comprobarPendientes(tx: Prisma.TransactionClient, correoHash: string, ahora: Date) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${'pendientes-invitadas:' + correoHash}, 0))::text`;
  const otra = await tx.reserva.findFirst({
    where: { solicitudInvitada: { correoHash }, OR: [
      { estado: 'PENDIENTE_DE_VALIDACION' },
      { estado: 'PENDIENTE_DE_PAGO', venceEn: { gt: ahora } },
    ] },
    select: { id: true },
  });
  if (otra) throw new ConflictoError('Ya hay una reserva por pagar con ese correo. Abre el enlace de esa reserva para continuar.', {});
}

async function enviarEnlace(tx: Prisma.TransactionClient, { correo, codigo, clave, ahora, cifrador }: { correo: string; codigo: string; clave: string; ahora: Date; cifrador: Cifrador }) {
  const enlace = `${leerUrlPublica(process.env)}/reserva-invitada/${codigo}#${clave}`;
  await encolarCorreoEn(tx, {
    para: correo, asunto: 'Enlace privado de tu reserva en La Previa',
    texto: `Abre este enlace para pagar, consultar o descargar el comprobante de la reserva: ${enlace}\nGuárdalo y no lo compartas.`,
    html: `<p>Abre el enlace privado para pagar, consultar o descargar el comprobante de la reserva.</p><p><a href="${enlace}">Abrir mi reserva</a></p><p>Guárdalo y no lo compartas.</p>`,
  }, cifrador, ahora);
}
