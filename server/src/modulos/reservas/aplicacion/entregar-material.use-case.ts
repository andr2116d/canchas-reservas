import { Inject, Injectable } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../../compartido/aplicacion/reloj.port';
import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import { validarCantidadEntregada } from '../dominio/cantidad-entregada';
import type { CobroSolicitado } from '../../../compartido/dominio/cobro';
import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import { estadoALaVista } from '../dominio/reserva-a-la-vista';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import type { EstadoDeReserva } from '../dominio/reserva.repository';
import type {
  CargoDeMaterial,
  SolicitudDeCobroDeMaterial,
} from './cobrar-material';

import {
  prepararDevolucion,
  type DatosDeDevolucion,
  type DevolucionRegistrada,
} from './preparar-devolucion-de-material';

export const ENTREGA_DE_MATERIAL = Symbol('ENTREGA_DE_MATERIAL');

export interface MaterialEntregadoDeReserva {
  adicionalId: number;
  nombre: string;
  precioUnitario: string;
  cantidadEntregada: number;
  entregadoEn: Date;
}

export interface AdicionalParaEntregar {
  id: number;
  nombre: string;
  descripcion: string | null;
  precioUnitario: string;
  estado: 'ACTIVO' | 'DESACTIVADO';
}

export interface ReservaParaEntrega {
  id: number;
  codigo: string;
  estado: EstadoDeReserva;
  venceEn: Date | null;
  pedidos: number[];
  entregas: MaterialEntregadoDeReserva[];
  tieneDevolucion: boolean;
  titularTieneDocumento?: boolean;
}

export interface DetalleDeEntregaDeReserva {
  codigo: string;
  estado: EstadoDeReserva;
  puedeEditar: boolean;
  titularTieneDocumento?: boolean;
  cargo: CargoDeMaterial | null;
  pedidos: number[];
  entregas: MaterialEntregadoDeReserva[];
  catalogoActivo: Omit<AdicionalParaEntregar, 'estado'>[];
}

export interface SolicitudDeEntrega {
  codigo: string;
  adicionalId: number;
  cantidadEntregada: number;
  recepcionistaId: number;
  ocurridoEn: Date;
  validar: (
    reserva: ReservaParaEntrega,
    adicional?: AdicionalParaEntregar,
  ) => void;
}

export interface SolicitudDeRetiro {
  codigo: string;
  adicionalId: number;
  recepcionistaId: number;
  ocurridoEn: Date;
  validar: (reserva: ReservaParaEntrega) => void;
}

export interface SolicitudDeDevolucion {
  codigo: string;
  recepcionistaId: number;
  preparar: (reserva: ReservaParaEntrega) => DevolucionRegistrada;
}

export interface RegistroDeEntrega {
  consultar(codigo: string): Promise<
    | {
        reserva: ReservaParaEntrega;
        cargo: CargoDeMaterial | null;
        catalogoActivo: Omit<AdicionalParaEntregar, 'estado'>[];
      }
    | undefined
  >;
  registrar(
    solicitud: SolicitudDeEntrega,
  ): Promise<MaterialEntregadoDeReserva[]>;
  quitar(solicitud: SolicitudDeRetiro): Promise<MaterialEntregadoDeReserva[]>;
  devolver(solicitud: SolicitudDeDevolucion): Promise<DevolucionRegistrada>;
  cobrar(solicitud: SolicitudDeCobroDeMaterial): Promise<CargoDeMaterial>;
}

function exigirEnJuegoSinDevolucion(
  reserva: ReservaParaEntrega,
  ahora: Date,
): void {
  if (estadoALaVista(reserva, ahora) !== 'EN_JUEGO') {
    throw new ConflictoError(
      'Solo se puede registrar material en reservas en juego.',
      {},
    );
  }
  if (reserva.tieneDevolucion) {
    throw new ConflictoError(
      'Ya se registró la devolución de material de esta reserva.',
      {},
    );
  }
}

/** Gestiona la entrega de adicionales durante un turno en juego antes de su devolución. */
@Injectable()
export class EntregarMaterialUseCase {
  constructor(
    @Inject(ENTREGA_DE_MATERIAL) private readonly registro: RegistroDeEntrega,
    @Inject(RELOJ) private readonly reloj: Reloj,
  ) {}

  async consultar(codigo: string): Promise<DetalleDeEntregaDeReserva> {
    const encontrado = esCodigoDeReserva(codigo)
      ? await this.registro.consultar(codigo)
      : undefined;
    if (!encontrado) throw new ReservaNoEncontradaError();
    const { reserva, catalogoActivo, cargo } = encontrado;
    const estado = estadoALaVista(reserva, this.reloj.ahora());
    return {
      codigo: reserva.codigo,
      estado,
      puedeEditar: estado === 'EN_JUEGO' && !reserva.tieneDevolucion,
      titularTieneDocumento: reserva.titularTieneDocumento,
      cargo,
      pedidos: reserva.pedidos,
      entregas: reserva.entregas,
      catalogoActivo,
    };
  }

  registrar(
    codigo: string,
    adicionalId: number,
    cantidadEntregada: number,
    recepcionistaId: number,
  ): Promise<MaterialEntregadoDeReserva[]> {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    validarCampos({
      cantidadEntregada: () => validarCantidadEntregada(cantidadEntregada),
    });
    const ahora = this.reloj.ahora();
    return this.registro.registrar({
      codigo,
      adicionalId,
      cantidadEntregada,
      recepcionistaId,
      ocurridoEn: ahora,
      validar: (reserva, adicional) => {
        exigirEnJuegoSinDevolucion(reserva, ahora);
        const yaEntregado = reserva.entregas.some(
          (item) => item.adicionalId === adicionalId,
        );
        if (yaEntregado) return;
        if (!adicional) {
          throw new ConflictoError('El adicional elegido no existe.', {
            adicionalId: 'Elige un adicional válido.',
          });
        }
        if (adicional.estado !== 'ACTIVO') {
          throw new ConflictoError(
            'El adicional está desactivado y no se puede entregar.',
            { adicionalId: 'Elige un adicional activo.' },
          );
        }
      },
    });
  }

  quitar(
    codigo: string,
    adicionalId: number,
    recepcionistaId: number,
  ): Promise<MaterialEntregadoDeReserva[]> {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    const ahora = this.reloj.ahora();
    return this.registro.quitar({
      codigo,
      adicionalId,
      recepcionistaId,
      ocurridoEn: ahora,
      validar: (reserva) => {
        exigirEnJuegoSinDevolucion(reserva, ahora);
        const existe = reserva.entregas.some(
          (item) => item.adicionalId === adicionalId,
        );
        if (!existe) {
          throw new ConflictoError(
            'Ese adicional no está registrado en la entrega de esta reserva.',
            {},
          );
        }
      },
    });
  }

  devolver(
    codigo: string,
    datos: DatosDeDevolucion,
    recepcionistaId: number,
  ): Promise<DevolucionRegistrada> {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    const ahora = this.reloj.ahora();
    return this.registro.devolver({
      codigo,
      recepcionistaId,
      preparar: (reserva) => {
        exigirEnJuegoSinDevolucion(reserva, ahora);
        return prepararDevolucion(reserva.entregas, datos, ahora);
      },
    });
  }

  cobrar(codigo: string, datos: CobroSolicitado, recepcionistaId: number) {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    return this.registro.cobrar({
      codigo,
      datos,
      recepcionistaId,
      ocurridoEn: this.reloj.ahora(),
    });
  }
}
