import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import { DocumentoIdentidad } from '../../../../compartido/dominio/documento-identidad.value-object';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type {
  IdentidadGuardada,
  Identidades,
  IdentidadValidada,
} from '../../aplicacion/identidades.port';

/** La identidad de las cuentas de jugador, cifrada igual que el resto de sus datos. */
@Injectable()
export class PrismaIdentidadesAdapter implements Identidades {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  async buscarJugador(
    usuarioId: number,
  ): Promise<IdentidadGuardada | undefined> {
    const fila = await this.prisma.usuario.findFirst({
      where: { id: usuarioId, rol: 'JUGADOR' },
      select: {
        nombresCifrado: true,
        apellidosCifrado: true,
        tipoDocumento: true,
        numeroDocumentoCifrado: true,
        identidadValidadaEn: true,
      },
    });
    if (!fila?.tipoDocumento || !fila.numeroDocumentoCifrado) return undefined;
    const descifrar = (valor: string) => this.cifrador.descifrar(valor);
    return {
      nombres: descifrar(fila.nombresCifrado),
      apellidos: descifrar(fila.apellidosCifrado),
      documento: DocumentoIdentidad.crear(
        fila.tipoDocumento,
        descifrar(fila.numeroDocumentoCifrado),
      ),
      validadaEn: fila.identidadValidadaEn,
    };
  }

  async validar(
    usuarioId: number,
    validacion: IdentidadValidada,
  ): Promise<boolean> {
    const { count } = await this.prisma.usuario.updateMany({
      // Solo la primera validación escribe: dos a la vez dejan una.
      where: { id: usuarioId, rol: 'JUGADOR', identidadValidadaEn: null },
      data: {
        nombresCifrado: this.cifrador.cifrar(validacion.nombres.texto),
        apellidosCifrado: this.cifrador.cifrar(validacion.apellidos.texto),
        fechaNacimientoCifrada: this.cifrador.cifrar(
          validacion.fechaNacimiento.fecha,
        ),
        identidadValidadaEn: validacion.validadaEn,
        identidadValidadaPorId: validacion.validadaPorId,
      },
    });
    return count === 1;
  }
}
