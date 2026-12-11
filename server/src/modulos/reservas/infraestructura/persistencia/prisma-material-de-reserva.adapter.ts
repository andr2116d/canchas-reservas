import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import type {
  AdicionalParaEntregar,
  MaterialEntregadoDeReserva,
  RegistroDeEntrega,
  ReservaParaEntrega,
  SolicitudDeEntrega,
  SolicitudDeDevolucion,
  SolicitudDeRetiro,
} from '../../aplicacion/entregar-material.use-case';
import { ReservaNoEncontradaError } from '../../../../compartido/dominio/reserva-no-encontrada.error';
import type { SolicitudDeCobroDeMaterial } from '../../aplicacion/cobrar-material';
import {
  EmitirComprobantesUseCase,
  intentarEmitirDePago,
} from '../../../comprobantes/api-comprobantes';
import { cobrarMaterialEnPrisma } from './cobrar-material-en-prisma';

const SELECT_ENTREGAS = {
  adicionalId: true,
  cantidadEntregada: true,
  entregadoEn: true,
  adicional: { select: { nombre: true, precio: true } },
} satisfies Prisma.MaterialEntregadoSelect;

const SELECT_RESERVA = {
  id: true,
  codigo: true,
  estado: true,
  venceEn: true,
  titular: { select: { numeroDocumentoCifrado: true } },
  adicionalesPedidos: { select: { adicionalId: true } },
  devolucionDeMaterial: {
    select: { total: true, estadoDelCargo: true, decisionDelCargo: true },
  },
  materialesEntregados: {
    orderBy: { entregadoEn: 'asc' },
    select: SELECT_ENTREGAS,
  },
} satisfies Prisma.ReservaSelect;

type FilaReserva = Prisma.ReservaGetPayload<{ select: typeof SELECT_RESERVA }>;

function aEntregas(
  filas: FilaReserva['materialesEntregados'],
): MaterialEntregadoDeReserva[] {
  return filas.map((fila) => ({
    adicionalId: fila.adicionalId,
    nombre: fila.adicional.nombre,
    precioUnitario: fila.adicional.precio.toFixed(2),
    cantidadEntregada: fila.cantidadEntregada,
    entregadoEn: fila.entregadoEn,
  }));
}

function aReservaParaEntrega(fila: FilaReserva): ReservaParaEntrega {
  return {
    id: fila.id,
    codigo: fila.codigo,
    estado: fila.estado,
    venceEn: fila.venceEn,
    pedidos: fila.adicionalesPedidos.map((p) => p.adicionalId),
    entregas: aEntregas(fila.materialesEntregados),
    tieneDevolucion: fila.devolucionDeMaterial !== null,
    titularTieneDocumento: fila.titular.numeroDocumentoCifrado !== null,
  };
}

function aAdicionalParaEntregar(fila: {
  id: number;
  nombre: string;
  descripcion: string | null;
  precio: Prisma.Decimal;
  estado: 'ACTIVO' | 'DESACTIVADO';
}): AdicionalParaEntregar {
  return {
    id: fila.id,
    nombre: fila.nombre,
    descripcion: fila.descripcion,
    precioUnitario: fila.precio.toFixed(2),
    estado: fila.estado,
  };
}

async function listarEntregas(
  tx: Prisma.TransactionClient,
  reservaId: number,
): Promise<MaterialEntregadoDeReserva[]> {
  const filas = await tx.materialEntregado.findMany({
    where: { reservaId },
    orderBy: { entregadoEn: 'asc' },
    select: SELECT_ENTREGAS,
  });
  return aEntregas(filas);
}

async function guardarEntrega(
  tx: Prisma.TransactionClient,
  datos: {
    reservaId: number;
    nombreDelAdicional: string;
    previo: MaterialEntregadoDeReserva | undefined;
    solicitud: SolicitudDeEntrega;
  },
): Promise<void> {
  const { reservaId, nombreDelAdicional, previo, solicitud } = datos;
  const { adicionalId, cantidadEntregada, recepcionistaId, ocurridoEn } =
    solicitud;
  if (previo) {
    await tx.materialEntregado.update({
      where: { reservaId_adicionalId: { reservaId, adicionalId } },
      data: {
        cantidadEntregada,
        actualizadoPorId: recepcionistaId,
        actualizadoEn: ocurridoEn,
      },
    });
  } else {
    await tx.materialEntregado.create({
      data: {
        reservaId,
        adicionalId,
        cantidadEntregada,
        entregadoPorId: recepcionistaId,
        entregadoEn: ocurridoEn,
      },
    });
  }
  await tx.cambioDeMaterialEntregado.create({
    data: {
      reservaId,
      adicionalId,
      nombreDelAdicional,
      accion: previo ? 'EDICION' : 'ALTA',
      cantidadAnterior: previo?.cantidadEntregada ?? null,
      cantidadNueva: cantidadEntregada,
      ejecutadoPorId: recepcionistaId,
      ocurridoEn,
    },
  });
}

@Injectable()
export class PrismaMaterialDeReservaAdapter implements RegistroDeEntrega {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
    @Optional() private readonly comprobantes?: EmitirComprobantesUseCase,
  ) {}

  async cobrar(solicitud: SolicitudDeCobroDeMaterial) {
    const { cargo, pagoId } = await cobrarMaterialEnPrisma(
      this.prisma,
      this.cifrador,
      solicitud,
    );
    await intentarEmitirDePago(this.comprobantes, pagoId);
    return cargo;
  }

  devolver({ codigo, recepcionistaId, preparar }: SolicitudDeDevolucion) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM reserva WHERE codigo = ${codigo} FOR UPDATE`;
      const fila = await tx.reserva.findUnique({
        where: { codigo },
        select: SELECT_RESERVA,
      });
      if (!fila) throw new ReservaNoEncontradaError();

      const devolucion = preparar(aReservaParaEntrega(fila));
      const { materiales, ...cabecera } = devolucion;
      await tx.devolucionDeMaterial.create({
        data: {
          ...cabecera,
          reservaId: fila.id,
          registradaPorId: recepcionistaId,
          materiales: { create: materiales },
        },
      });
      return devolucion;
    });
  }

  async consultar(codigo: string) {
    const [fila, activos] = await Promise.all([
      this.prisma.reserva.findUnique({
        where: { codigo },
        select: SELECT_RESERVA,
      }),
      this.prisma.adicional.findMany({
        where: { estado: 'ACTIVO' },
        orderBy: { id: 'asc' },
        select: { id: true, nombre: true, descripcion: true, precio: true },
      }),
    ]);
    if (!fila) return undefined;
    const cargo = fila.devolucionDeMaterial;
    return {
      reserva: aReservaParaEntrega(fila),
      cargo: cargo && { ...cargo, total: cargo.total.toFixed(2) },
      catalogoActivo: activos.map((a) => ({
        id: a.id,
        nombre: a.nombre,
        descripcion: a.descripcion,
        precioUnitario: a.precio.toFixed(2),
      })),
    };
  }

  registrar(
    solicitud: SolicitudDeEntrega,
  ): Promise<MaterialEntregadoDeReserva[]> {
    const { codigo, adicionalId, validar } = solicitud;
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM reserva WHERE codigo = ${codigo} FOR UPDATE`;
      const [fila, adicional] = await Promise.all([
        tx.reserva.findUnique({ where: { codigo }, select: SELECT_RESERVA }),
        tx.adicional.findUnique({
          where: { id: adicionalId },
          select: {
            id: true,
            nombre: true,
            descripcion: true,
            precio: true,
            estado: true,
          },
        }),
      ]);
      if (!fila) throw new ReservaNoEncontradaError();
      const reserva = aReservaParaEntrega(fila);
      validar(
        reserva,
        adicional ? aAdicionalParaEntregar(adicional) : undefined,
      );
      const previo = reserva.entregas.find(
        (item) => item.adicionalId === adicionalId,
      );
      await guardarEntrega(tx, {
        reservaId: fila.id,
        nombreDelAdicional: previo?.nombre ?? adicional!.nombre,
        previo,
        solicitud,
      });
      return listarEntregas(tx, fila.id);
    });
  }

  quitar(solicitud: SolicitudDeRetiro): Promise<MaterialEntregadoDeReserva[]> {
    const { codigo, adicionalId, recepcionistaId, ocurridoEn, validar } =
      solicitud;
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM reserva WHERE codigo = ${codigo} FOR UPDATE`;
      const fila = await tx.reserva.findUnique({
        where: { codigo },
        select: SELECT_RESERVA,
      });
      if (!fila) throw new ReservaNoEncontradaError();
      const reserva = aReservaParaEntrega(fila);
      validar(reserva);

      const previo = reserva.entregas.find(
        (item) => item.adicionalId === adicionalId,
      )!;
      await tx.materialEntregado.delete({
        where: { reservaId_adicionalId: { reservaId: fila.id, adicionalId } },
      });
      await tx.cambioDeMaterialEntregado.create({
        data: {
          reservaId: fila.id,
          adicionalId,
          nombreDelAdicional: previo.nombre,
          accion: 'RETIRO',
          cantidadAnterior: previo.cantidadEntregada,
          cantidadNueva: null,
          ejecutadoPorId: recepcionistaId,
          ocurridoEn,
        },
      });
      return listarEntregas(tx, fila.id);
    });
  }
}
