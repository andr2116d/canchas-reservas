import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import type { DocumentoIdentidad } from '../../../../compartido/dominio/documento-identidad.value-object';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import type {
  AltaDeCliente,
  ClienteDeRecepcion,
  ClientesDeRecepcion,
} from '../../aplicacion/clientes-de-recepcion.use-case';
import type { Celular } from '../../../../compartido/dominio/celular.value-object';
import { bloquearAltaDeJugador } from './cuentas-con-acceso';
import {
  aColumnasPersonales,
  hashDeCelular,
  hashDeDocumento,
} from './usuario.mapper';

const CAMPOS = {
  id: true,
  nombresCifrado: true,
  apellidosCifrado: true,
  tipoDocumento: true,
  numeroDocumentoCifrado: true,
  celularCifrado: true,
  contrasenaHash: true,
} as const satisfies Prisma.UsuarioSelect;

type Fila = Prisma.UsuarioGetPayload<{ select: typeof CAMPOS }>;

@Injectable()
export class PrismaClientesDeRecepcionAdapter implements ClientesDeRecepcion {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  async buscarPorDocumento(documento: DocumentoIdentidad) {
    const filas = await fichasPorDocumento(
      this.prisma,
      hashDeDocumento(documento, this.cifrador),
    );
    return filas.map((fila) => this.aCliente(fila));
  }

  async buscarPorCelular(celular: Celular): Promise<ClienteDeRecepcion[]> {
    const filas = await this.prisma.usuario.findMany({
      where: {
        rol: 'JUGADOR',
        celularHash: hashDeCelular(celular, this.cifrador),
      },
      select: CAMPOS,
    });
    // Los números anteriores al índice solo se pueden comparar con la llave de la aplicación.
    const porLote = 200;
    for (let ultimoId = 0; ;) {
      const anteriores = await this.prisma.usuario.findMany({
        where: {
          rol: 'JUGADOR',
          celularHash: null,
          celularCifrado: { not: null },
          id: { gt: ultimoId },
        },
        orderBy: { id: 'asc' },
        take: porLote,
        select: CAMPOS,
      });
      for (const fila of anteriores) {
        if (
          fila.celularCifrado &&
          this.cifrador.descifrar(fila.celularCifrado) === celular.numero
        )
          filas.push(fila);
      }
      if (anteriores.length < porLote) break;
      ultimoId = anteriores[anteriores.length - 1].id;
    }
    return filas.sort((a, b) => a.id - b.id).map((fila) => this.aCliente(fila));
  }

  async guardar({
    numeroDocumento,
    versionDelAviso,
    informadoEn,
    informadoPorId,
    ...datos
  }: AltaDeCliente) {
    const hash = hashDeDocumento(numeroDocumento, this.cifrador);
    return this.prisma.$transaction(async (tx) => {
      await bloquearAltaDeJugador(tx, hash);
      const fichas = await fichasPorDocumento(tx, hash);
      const existente =
        fichas.find((fila) => fila.contrasenaHash === null) ?? fichas[0];
      if (existente)
        return { cliente: this.aCliente(existente), existente: true };
      const fila = await tx.usuario.create({
        data: {
          ...aColumnasPersonales(
            { ...datos, documento: numeroDocumento },
            this.cifrador,
          ),
          rol: 'JUGADOR',
          estado: 'ACTIVO',
          versionLegalAceptada: versionDelAviso,
          aceptacionLegalEn: informadoEn,
          canalAceptacionLegal: 'recepcion',
          avisoDePrivacidadInformadoPorId: informadoPorId,
        },
        select: CAMPOS,
      });
      return { cliente: this.aCliente(fila), existente: false };
    });
  }

  private aCliente(fila: Fila): ClienteDeRecepcion {
    const descifrar = (dato: string) => this.cifrador.descifrar(dato);
    return {
      id: fila.id,
      tieneCuenta: fila.contrasenaHash !== null,
      nombre: `${descifrar(fila.nombresCifrado)} ${descifrar(fila.apellidosCifrado)}`,
      tipoDocumento: fila.tipoDocumento ?? '',
      numeroDocumento: fila.numeroDocumentoCifrado
        ? descifrar(fila.numeroDocumentoCifrado)
        : '',
    };
  }
}

function fichasPorDocumento(
  base: Pick<Prisma.TransactionClient, 'usuario'>,
  documentoHash: string,
): Promise<Fila[]> {
  return base.usuario.findMany({
    where: { documentoHash, rol: 'JUGADOR' },
    select: CAMPOS,
    orderBy: { id: 'asc' },
  });
}
