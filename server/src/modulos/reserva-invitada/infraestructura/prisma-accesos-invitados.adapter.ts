import { randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { Interval } from '@nestjs/schedule';
import type { Cifrador } from '../../../compartido/aplicacion/cifrador.port';
import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { Correo } from '../../../compartido/dominio/correo.value-object';
import { ConflictoError, ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import type { PrismaService } from '../../../compartido/infraestructura/prisma/prisma.service';
import { ReglasDeCorreo } from '../../../compartido/dominio/reglas-de-correo';
import { encolarCorreoEn, type RepartoDeCorreos } from '../../correo/api-correo';
import { hashDeCorreo } from '../../../compartido/aplicacion/hash-de-correo';
import { estadoDelCodigo, minutosDeUnCodigo, vencimientoParaSeparar } from '../dominio/acceso-invitado';
import { CONTEXTO_DEL_CORREO, FORMATO_DE_LA_CLAVE, hashDelAcceso } from './secretos-de-la-reserva';

const HORA = 60 * 60_000;
const MAXIMO_POR_CORREO = 4;
const NO_VALIDO = 'El código no es válido o venció. Pide otro si lo necesitas.';

interface DependenciasDeAccesoInvitado {
  prisma: PrismaService;
  cifrador: Cifrador;
  reloj: Reloj;
  dominioCorporativo: string;
  reparto: RepartoDeCorreos;
}

/** Verifica el correo antes de separar y reconoce una clave acotada a una reserva. */
export class PrismaAccesosInvitadosAdapter {
  private readonly prisma: PrismaService;
  private readonly cifrador: Cifrador;
  private readonly reloj: Reloj;
  private readonly correos: ReglasDeCorreo;
  private readonly reparto: RepartoDeCorreos;

  constructor(de: DependenciasDeAccesoInvitado) {
    this.prisma = de.prisma;
    this.cifrador = de.cifrador;
    this.reloj = de.reloj;
    this.correos = new ReglasDeCorreo(de.dominioCorporativo);
    this.reparto = de.reparto;
  }

  async pedirCodigo(direccion: string) {
    const { correo } = validarCampos({
      correo: () => this.correos.exigirParaRol('JUGADOR', Correo.crear(direccion)),
    });
    const correoHash = hashDeCorreo(correo, this.cifrador);
    const id = randomUUID();
    const codigo = String(randomInt(1_000_000)).padStart(6, '0');
    const ahora = this.reloj.ahora();
    const encolado = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${'reserva-invitada:' + correoHash}, 0))::text`;
      const enviados = await tx.solicitudDeReservaInvitada.count({
        where: { correoHash, creadaEn: { gt: new Date(ahora.getTime() - HORA) } },
      });
      if (enviados >= MAXIMO_POR_CORREO) return false;
      await tx.solicitudDeReservaInvitada.create({ data: {
        id, correoHash, codigoHash: this.hashDelCodigo(id, codigo), creadaEn: ahora,
        correoCifrado: this.cifrador.cifrar(correo.direccion, CONTEXTO_DEL_CORREO),
        venceEn: minutosDeUnCodigo(ahora),
      } });
      await encolarCorreoEn(tx, {
        para: correo.direccion, asunto: 'Código para reservar en La Previa',
        texto: `Código: ${codigo}. Vence en 10 minutos.`,
        html: `<p>Código: <strong>${codigo}</strong>. Vence en 10 minutos.</p>`,
      }, this.cifrador, ahora);
      return true;
    });
    if (encolado) void this.reparto.disparar();
    return { id };
  }

  async verificarCodigo(id: string, codigo: string): Promise<string> {
    const clave = randomBytes(32).toString('base64url');
    const ahora = this.reloj.ahora();
    const aceptado = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM solicitud_de_reserva_invitada WHERE id = ${id}::uuid FOR UPDATE`;
      const fila = await tx.solicitudDeReservaInvitada.findUnique({ where: { id } });
      if (!fila || estadoDelCodigo(fila, ahora) !== 'VIGENTE') return false;
      const coincide = timingSafeEqual(Buffer.from(fila.codigoHash), Buffer.from(this.hashDelCodigo(id, codigo)));
      await tx.solicitudDeReservaInvitada.update({
        where: { id },
        data: coincide
          ? { accesoHash: hashDelAcceso(this.cifrador, clave), venceEn: vencimientoParaSeparar(ahora) }
          : { intentos: { increment: 1 } },
      });
      return coincide;
    });
    if (!aceptado) throw new ReglaInvalidaError({ codigo: NO_VALIDO });
    return clave;
  }

  async reservaYaSeparada(clave: string) {
    const fila = await this.prisma.solicitudDeReservaInvitada.findFirst({
      where: { accesoHash: hashDelAcceso(this.cifrador, clave), venceEn: { gt: this.reloj.ahora() } },
      select: { reserva: { select: { codigo: true, venceEn: true } } },
    });
    return fila?.reserva ?? undefined;
  }

  async titularAutorizado(clave: string | undefined, codigo: string): Promise<number | undefined> {
    if (!clave || !FORMATO_DE_LA_CLAVE.test(clave) || !esCodigoDeReserva(codigo)) return;
    const fila = await this.prisma.solicitudDeReservaInvitada.findFirst({
      where: { accesoHash: hashDelAcceso(this.cifrador, clave), venceEn: { gt: this.reloj.ahora() }, reserva: { codigo } },
      select: { reserva: { select: { titularId: true } } },
    });
    return fila?.reserva?.titularId;
  }

  async vincular(clave: string | undefined, codigo: string, cuentaId: number) {
    if (!clave || !FORMATO_DE_LA_CLAVE.test(clave) || !esCodigoDeReserva(codigo)) this.sinAcceso();
    const ahora = this.reloj.ahora();
    const cambio = await this.prisma.solicitudDeReservaInvitada.updateMany({
      where: {
        accesoHash: hashDelAcceso(this.cifrador, clave), venceEn: { gt: ahora }, reserva: { codigo },
        OR: [{ cuentaVinculadaId: null }, { cuentaVinculadaId: cuentaId }],
      },
      data: { cuentaVinculadaId: cuentaId, vinculadaEn: ahora },
    });
    if (!cambio.count) this.sinAcceso();
  }

  @Interval(60 * 60_000)
  async limpiarSolicitudesVencidas() {
    await this.prisma.solicitudDeReservaInvitada.deleteMany({
      where: { reservaId: null, venceEn: { lt: new Date(this.reloj.ahora().getTime() - HORA) } },
    });
  }

  private hashDelCodigo(id: string, codigo: string) {
    return this.cifrador.hashParaBuscar(`reserva-invitada:codigo:${id}:${codigo}`);
  }

  private sinAcceso(): never {
    throw new ConflictoError('Abre el enlace original de la reserva para vincularla.', {});
  }
}
