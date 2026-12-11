import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../compartido/aplicacion/cifrador.port';
import {
  COLUMNAS_DEL_AUTOR,
  nombreDelAutor,
} from '../../../compartido/infraestructura/cifrado/nombre-del-autor';
import { PrismaService } from '../../../compartido/infraestructura/prisma/prisma.service';

const MAXIMO_DE_ENVIOS_SUNAT = 20;

export interface DevolucionFallidaVista {
  id: number;
  reserva: string;
  cancha: string;
  inicio: string;
  titular: string;
  medio: string;
  motivo: string;
  monto: string;
  intentos: number;
  ultimoIntentoEn: string | null;
  mensaje: string | null;
}

export interface ComprobanteConProblemaVista {
  id: number;
  tipo: string;
  numero: string;
  reserva: string;
  titular: string;
  total: string;
  estado: 'RECHAZADO' | 'POR_ENVIAR';
  codigoDeRespuesta: string | null;
  mensajeDeRespuesta: string | null;
  intentos: number;
  ultimoIntentoEn: string | null;
}

export interface IncidenciasDeCajaVista {
  devolucionesFallidas: DevolucionFallidaVista[];
  comprobantesRechazados: ComprobanteConProblemaVista[];
  total: number;
}

/**
 * Lista las devoluciones en línea fallidas y los comprobantes rechazados por SUNAT
 * (o con envíos automáticos agotados) para que administración los revise y reintente.
 */
@Injectable()
export class IncidenciasDeCajaService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  async listar(): Promise<IncidenciasDeCajaVista> {
    const [devolucionesFallidas, comprobantesRechazados] = await Promise.all([
      this.listarDevolucionesFallidas(),
      this.listarComprobantesConProblemas(),
    ]);
    return {
      devolucionesFallidas,
      comprobantesRechazados,
      total: devolucionesFallidas.length + comprobantesRechazados.length,
    };
  }

  private async listarDevolucionesFallidas(): Promise<
    DevolucionFallidaVista[]
  > {
    const filas = await this.prisma.devolucionEnLinea.findMany({
      where: { estado: 'FALLIDA' },
      orderBy: [{ resueltaEn: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        motivo: true,
        monto: true,
        intentos: true,
        ultimoIntentoEn: true,
        mensaje: true,
        intentoDePago: {
          select: {
            medio: true,
            reserva: {
              select: {
                codigo: true,
                inicio: true,
                cancha: { select: { nombre: true } },
                titular: { select: COLUMNAS_DEL_AUTOR },
              },
            },
          },
        },
      },
    });
    return filas.map((fila) => ({
      id: fila.id,
      reserva: fila.intentoDePago.reserva.codigo,
      cancha: fila.intentoDePago.reserva.cancha.nombre,
      inicio: fila.intentoDePago.reserva.inicio.toISOString(),
      titular: nombreDelAutor(this.cifrador, fila.intentoDePago.reserva.titular),
      medio: fila.intentoDePago.medio,
      motivo: fila.motivo,
      monto: fila.monto.toFixed(2),
      intentos: fila.intentos,
      ultimoIntentoEn: fila.ultimoIntentoEn?.toISOString() ?? null,
      mensaje: fila.mensaje,
    }));
  }

  private async listarComprobantesConProblemas(): Promise<
    ComprobanteConProblemaVista[]
  > {
    const filas = await this.prisma.comprobante.findMany({
      where: {
        OR: [
          { estado: 'RECHAZADO' },
          { estado: 'POR_ENVIAR', intentos: { gte: MAXIMO_DE_ENVIOS_SUNAT } },
        ],
      },
      orderBy: [{ ultimoIntentoEn: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        tipo: true,
        serie: true,
        numero: true,
        total: true,
        estado: true,
        codigoDeRespuesta: true,
        mensajeDeRespuesta: true,
        intentos: true,
        ultimoIntentoEn: true,
        reserva: {
          select: {
            codigo: true,
            titular: { select: COLUMNAS_DEL_AUTOR },
          },
        },
      },
    });
    return filas.map((fila) => ({
      id: fila.id,
      tipo: fila.tipo,
      numero: `${fila.serie}-${String(fila.numero).padStart(8, '0')}`,
      reserva: fila.reserva.codigo,
      titular: nombreDelAutor(this.cifrador, fila.reserva.titular),
      total: fila.total.toFixed(2),
      estado: fila.estado as 'RECHAZADO' | 'POR_ENVIAR',
      codigoDeRespuesta: fila.codigoDeRespuesta,
      mensajeDeRespuesta: fila.mensajeDeRespuesta,
      intentos: fila.intentos,
      ultimoIntentoEn: fila.ultimoIntentoEn?.toISOString() ?? null,
    }));
  }
}
