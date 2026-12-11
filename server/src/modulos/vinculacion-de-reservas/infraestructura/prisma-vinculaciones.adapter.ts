import { timingSafeEqual } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../compartido/aplicacion/cifrador.port';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import { DocumentoIdentidad } from '../../../compartido/dominio/documento-identidad.value-object';
import {
  ConflictoError,
  LimiteExcedidoError,
  NoEncontradoError,
} from '../../../compartido/dominio/dominio.error';
import { PrismaService } from '../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../generated/prisma/client';
import { hashDeDocumento } from '../../usuarios/api-usuarios';
import type {
  EstadoDeVinculacion,
  PedidoEnRecepcion,
  Vinculaciones,
} from '../aplicacion/vinculaciones.port';
import {
  ESPERA_ENTRE_ENVIOS,
  MAXIMO_ENVIOS,
  puedeConfirmarCodigo,
  siguienteIntento,
  VIGENCIA_DEL_CODIGO,
  VIGENCIA_DEL_PEDIDO,
} from '../dominio/vinculacion';
import {
  CUENTA_JUGADOR,
  CONTACTOS_DEL_PEDIDO,
  autorizarContactos,
  destinoDelCodigo,
  elContactoSigueVigente,
  fichaParaVincular,
  tieneCoincidencia,
  hashDelContacto,
} from './datos-de-la-vinculacion';

const SIN_CODIGO = {
  codigoHash: null,
  codigoVenceEn: null,
  canalDelCodigo: null,
};
const SIN_PEDIDO = { claveDeRecepcionHash: null, pedidoVenceEn: null };

@Injectable()
export class PrismaVinculacionesAdapter implements Vinculaciones {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  async estado(cuentaId: number, ahora: Date): Promise<EstadoDeVinculacion> {
    const cuenta = await this.prisma.usuario.findFirstOrThrow({
      where: { ...CUENTA_JUGADOR, id: cuentaId },
      select: {
        documentoHash: true,
        celularHash: true,
        correoHash: true,
        identidadValidadaEn: true,
        vinculacionSolicitada: true,
      },
    });
    const fila = cuenta.vinculacionSolicitada;
    const sugerir =
      cuenta.identidadValidadaEn !== null &&
      (await tieneCoincidencia(this.prisma, cuenta));
    const canal = fila?.canalDelCodigo;
    const codigoPendiente =
      fila &&
      (canal === 'WHATSAPP' || canal === 'CORREO') &&
      puedeConfirmarCodigo(
        { venceEn: fila.codigoVenceEn, intentos: fila.intentos },
        ahora,
      )
        ? canal
        : undefined;
    return {
      ...(codigoPendiente ? { codigoPendiente } : {}),
      estado: fila?.vinculadaEn
        ? 'VINCULADA'
        : fila?.autorizadaEn
          ? 'POR_CODIGO'
          : fila?.pedidoVenceEn && fila.pedidoVenceEn > ahora
            ? 'EN_RECEPCION'
            : 'POR_VERIFICAR',
      sugerir: sugerir && !fila?.vinculadaEn,
      usarWhatsapp: Boolean(fila?.celularConfirmado && !fila.vinculadaEn),
      usarCorreo: Boolean(fila?.correoConfirmado && !fila.vinculadaEn),
    };
  }

  async abrir(cuentaId: number, clave: string, ahora: Date) {
    await this.conCuenta(cuentaId, async (tx) => {
      const fila = await tx.vinculacionDeReservas.findUnique({
        where: { cuentaId },
      });
      if (fila?.vinculadaEn)
        throw new ConflictoError('Las reservas ya están vinculadas.', {});
      const datos = {
        claveDeRecepcionHash: this.hashDeRecepcion(clave),
        pedidoVenceEn: new Date(ahora.getTime() + VIGENCIA_DEL_PEDIDO),
      };
      await tx.vinculacionDeReservas.upsert({
        where: { cuentaId },
        create: { cuentaId, ...datos },
        update: datos,
      });
    });
  }

  async autorizar(datos: PedidoEnRecepcion, personalId: number, ahora: Date) {
    const { documento } = validarCampos({
      documento: () =>
        DocumentoIdentidad.crear(datos.tipoDocumento, datos.numeroDocumento),
    });
    const documentoHash = hashDeDocumento(documento, this.cifrador);
    const claveDeRecepcionHash = this.hashDeRecepcion(datos.clave);
    const pedido = await this.prisma.vinculacionDeReservas.findUnique({
      where: { claveDeRecepcionHash },
      select: { cuentaId: true },
    });
    if (!pedido) throw pedidoNoEncontrado();
    return this.conCuenta(pedido.cuentaId, async (tx) => {
      const fila = await tx.vinculacionDeReservas.findFirst({
        where: {
          cuentaId: pedido.cuentaId,
          claveDeRecepcionHash,
          pedidoVenceEn: { gt: ahora },
        },
        include: { cuenta: { select: { documentoHash: true } } },
      });
      if (fila?.cuenta.documentoHash !== documentoHash)
        throw pedidoNoEncontrado();
      const invitado = await fichaParaVincular(
        tx,
        documentoHash,
        pedido.cuentaId,
      );
      if (!invitado) throw pedidoNoEncontrado();
      const contactos = await autorizarContactos(
        tx,
        documentoHash,
        invitado,
        datos.contacto,
      );
      await tx.vinculacionDeReservas.update({
        where: { cuentaId: pedido.cuentaId },
        data: {
          ...SIN_PEDIDO,
          ...SIN_CODIGO,
          ...contactos,
          invitadoId: invitado.id,
          autorizadaPorId: personalId,
          autorizadaEn: ahora,
          vinculadaEn: datos.contacto === 'NINGUNO' ? ahora : null,
        },
      });
    });
  }

  async emitir({
    cuentaId,
    canal,
    contacto,
    codigo,
    ahora,
  }: Parameters<Vinculaciones['emitir']>[0]) {
    const { contacto: declarado } = validarCampos({
      contacto: () => hashDelContacto(canal, contacto, this.cifrador),
    });
    return this.conCuenta(cuentaId, async (tx) => {
      const fila = await tx.vinculacionDeReservas.findUnique({
        where: { cuentaId },
        include: CONTACTOS_DEL_PEDIDO,
      });
      if (
        !fila?.invitado?.documentoHash ||
        fila.invitado.documentoHash !== fila.cuenta.documentoHash ||
        fila.vinculadaEn
      )
        throw contactoNoDisponible();
      const destino = await destinoDelCodigo(tx, fila, declarado, canal);
      if (!destino) throw contactoNoDisponible();
      if (
        fila.envios >= MAXIMO_ENVIOS ||
        (fila.codigoHash &&
          fila.ultimoEnvioEn &&
          ahora.getTime() - fila.ultimoEnvioEn.getTime() < ESPERA_ENTRE_ENVIOS)
      )
        throw new LimiteExcedidoError(
          'No se puede enviar otro código por ahora. Espera o acude a recepción.',
        );
      await tx.vinculacionDeReservas.update({
        where: { cuentaId },
        data: {
          codigoHash: this.hashDelCodigo(cuentaId, codigo),
          canalDelCodigo: canal,
          codigoVenceEn: new Date(ahora.getTime() + VIGENCIA_DEL_CODIGO),
          envios: { increment: 1 },
          intentos: 0,
          ultimoEnvioEn: ahora,
        },
      });
      return this.cifrador.descifrar(destino);
    });
  }

  async invalidarCodigo(cuentaId: number, codigo: string) {
    await this.prisma.vinculacionDeReservas.updateMany({
      where: { cuentaId, codigoHash: this.hashDelCodigo(cuentaId, codigo) },
      data: SIN_CODIGO,
    });
  }

  async confirmar(cuentaId: number, codigo: string, ahora: Date) {
    return this.conCuenta(cuentaId, async (tx) => {
      const fila = await tx.vinculacionDeReservas.findUnique({
        where: { cuentaId },
        include: CONTACTOS_DEL_PEDIDO,
      });
      if (
        !fila?.codigoHash ||
        fila.vinculadaEn ||
        !puedeConfirmarCodigo(
          { venceEn: fila.codigoVenceEn, intentos: fila.intentos },
          ahora,
        )
      )
        return false;
      const coincide = timingSafeEqual(
        Buffer.from(this.hashDelCodigo(cuentaId, codigo)),
        Buffer.from(fila.codigoHash),
      );
      const { intentos, vincular } = siguienteIntento(
        fila.intentos,
        coincide && (await elContactoSigueVigente(tx, fila)),
      );
      await tx.vinculacionDeReservas.update({
        where: { cuentaId },
        data: vincular
          ? { ...SIN_CODIGO, intentos, vinculadaEn: ahora }
          : { intentos },
      });
      return vincular;
    });
  }

  private conCuenta<T>(
    cuentaId: number,
    hacer: (tx: Prisma.TransactionClient) => Promise<T>,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM usuario WHERE id = ${cuentaId} FOR UPDATE`;
      const cuenta = await tx.usuario.findFirst({
        where: { id: cuentaId, ...CUENTA_JUGADOR },
        select: { id: true },
      });
      if (!cuenta) throw pedidoNoEncontrado();
      return hacer(tx);
    });
  }

  private hashDeRecepcion(clave: string) {
    return this.cifrador.hashParaBuscar(`vincular:recepcion:${clave}`);
  }

  private hashDelCodigo(cuentaId: number, codigo: string) {
    return this.cifrador.hashParaBuscar(
      `vincular:contacto:${cuentaId}:${codigo}`,
    );
  }
}

function pedidoNoEncontrado() {
  return new NoEncontradoError(
    'No se encontró una solicitud vigente para ese documento.',
  );
}

function contactoNoDisponible() {
  return new ConflictoError(
    'No se pudo verificar ese contacto. Revisa el dato o acude a recepción.',
    {},
  );
}
