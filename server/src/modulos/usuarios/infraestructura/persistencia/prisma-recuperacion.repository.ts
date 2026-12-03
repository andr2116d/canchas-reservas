import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import type {
  CambioConEnlace,
  EnlaceNuevo,
  RecuperacionRepository,
} from '../../dominio/recuperacion.repository';

@Injectable()
export class PrismaRecuperacionRepository implements RecuperacionRepository {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  reemplazarEnlace({
    usuarioId,
    codigoHash,
    creadoEn,
    venceEn,
  }: EnlaceNuevo): Promise<void> {
    return this.prisma.$transaction(async (base) => {
      // Dos pedidos a la vez de la misma cuenta se turnan: al final queda un solo enlace vigente.
      await base.$queryRaw`SELECT id FROM usuario WHERE id = ${usuarioId} FOR UPDATE`;
      await base.enlaceDeRecuperacion.updateMany({
        where: { usuarioId, usadoEn: null, reemplazadoEn: null },
        data: { reemplazadoEn: creadoEn },
      });
      await base.enlaceDeRecuperacion.create({
        data: { usuarioId, codigoHash, creadoEn, venceEn },
      });
      await base.registroAuditoria.create({
        data: {
          accion: 'PEDIDO_DE_RECUPERACION',
          usuarioAfectadoId: usuarioId,
          ejecutadoPorId: usuarioId,
          ocurridoEn: creadoEn,
        },
      });
    });
  }

  async registrarPedido(usuarioId: number, ocurridoEn: Date): Promise<void> {
    await this.prisma.registroAuditoria.create({
      data: {
        accion: 'PEDIDO_DE_RECUPERACION',
        usuarioAfectadoId: usuarioId,
        ejecutadoPorId: usuarioId,
        ocurridoEn,
      },
    });
  }

  async sirveElEnlace(codigoHash: string, ahora: Date): Promise<boolean> {
    const vigentes = await this.prisma.enlaceDeRecuperacion.count({
      where: {
        codigoHash,
        usadoEn: null,
        reemplazadoEn: null,
        venceEn: { gt: ahora },
        usuario: { rol: 'JUGADOR', estado: 'ACTIVO' },
      },
    });
    return vigentes > 0;
  }

  cambiarConEnlace(cambio: CambioConEnlace): Promise<string | undefined> {
    return this.prisma.$transaction(async (base) => {
      const cuenta = await buscarCuentaDelEnlace(base, cambio.codigoHash);
      if (!cuenta) return undefined;
      if (!(await gastarEnlace(base, cuenta.enlaceId, cambio.ahora))) {
        return undefined;
      }
      await aplicarCambio(base, cuenta.usuarioId, cambio);
      return this.cifrador.descifrar(cuenta.correoCifrado);
    });
  }
}

interface CuentaDelEnlace {
  enlaceId: number;
  usuarioId: number;
  correoCifrado: string;
}

/** La cuenta a la que pertenece el enlace, solo si es de un jugador activo con correo. */
async function buscarCuentaDelEnlace(
  base: Prisma.TransactionClient,
  codigoHash: string,
): Promise<CuentaDelEnlace | undefined> {
  const enlace = await base.enlaceDeRecuperacion.findUnique({
    where: { codigoHash },
    select: {
      id: true,
      usuarioId: true,
      usuario: { select: { rol: true, estado: true, correoCifrado: true } },
    },
  });
  const usuario = enlace?.usuario;
  if (
    !enlace ||
    usuario?.rol !== 'JUGADOR' ||
    usuario.estado !== 'ACTIVO' ||
    !usuario.correoCifrado
  ) {
    return undefined;
  }
  return {
    enlaceId: enlace.id,
    usuarioId: enlace.usuarioId,
    correoCifrado: usuario.correoCifrado,
  };
}

/**
 * Gasta el enlace con una sola instrucción: si otro cambio lo gastó antes, o venció o lo
 * reemplazó otro pedido, no encuentra fila y no se aplica nada.
 */
async function gastarEnlace(
  base: Prisma.TransactionClient,
  enlaceId: number,
  ahora: Date,
): Promise<boolean> {
  const { count } = await base.enlaceDeRecuperacion.updateMany({
    where: {
      id: enlaceId,
      usadoEn: null,
      reemplazadoEn: null,
      venceEn: { gt: ahora },
    },
    data: { usadoEn: ahora },
  });
  return count === 1;
}

async function aplicarCambio(
  base: Prisma.TransactionClient,
  usuarioId: number,
  { contrasenaHashNueva, ahora }: CambioConEnlace,
): Promise<void> {
  await base.usuario.update({
    where: { id: usuarioId },
    data: {
      contrasenaHash: contrasenaHashNueva,
      requiereCambiarContrasena: false,
      contrasenaTemporalVenceEn: null,
    },
  });
  await base.sesion.deleteMany({ where: { usuarioId } });
  await base.registroAuditoria.create({
    data: {
      accion: 'CAMBIO_CON_ENLACE',
      usuarioAfectadoId: usuarioId,
      ejecutadoPorId: usuarioId,
      ocurridoEn: ahora,
    },
  });
}
