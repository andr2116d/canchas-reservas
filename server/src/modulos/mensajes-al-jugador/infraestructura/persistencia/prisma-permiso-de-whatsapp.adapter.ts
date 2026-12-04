import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type {
  EstadoDelPermiso,
  PermisoDeWhatsapp,
} from '../../aplicacion/permiso-de-whatsapp.port';

const SIN_PERMISO = 'El jugador dejó de aceptar WhatsApp.';

/** El permiso de WhatsApp en la cuenta del jugador. */
@Injectable()
export class PrismaPermisoDeWhatsappAdapter implements PermisoDeWhatsapp {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  async consultar(usuarioId: number): Promise<EstadoDelPermiso | null> {
    const cuenta = await this.prisma.usuario.findFirst({
      where: { id: usuarioId, rol: 'JUGADOR' },
      select: { avisosPorWhatsappDesde: true, celularCifrado: true },
    });
    if (!cuenta) return null;
    return {
      desde: cuenta.avisosPorWhatsappDesde,
      celular: cuenta.celularCifrado
        ? this.cifrador.descifrar(cuenta.celularCifrado)
        : null,
    };
  }

  async guardar(usuarioId: number, desde: Date | null): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.usuario.update({
        where: { id: usuarioId },
        data: { avisosPorWhatsappDesde: desde },
      });
      if (desde) return;
      // Lo que aún no salió ya no se envía: el jugador retiró su permiso.
      await tx.whatsappSaliente.updateMany({
        where: { estado: 'PENDIENTE', mensaje: { titularId: usuarioId } },
        data: { estado: 'FALLIDO', ultimoError: SIN_PERMISO },
      });
    });
  }
}
