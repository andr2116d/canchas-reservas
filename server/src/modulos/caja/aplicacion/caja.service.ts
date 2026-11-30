import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../compartido/aplicacion/cifrador.port';
import {
  ConflictoError,
  NoEncontradoError,
  ReglaInvalidaError,
} from '../../../compartido/dominio/dominio.error';
import {
  entero,
  leerPagina,
  opcional,
  rangoDeDiasDeLima,
} from '../../../compartido/dominio/consulta-paginada';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  COLUMNAS_DEL_AUTOR,
  nombreDelAutor,
} from '../../../compartido/infraestructura/cifrado/nombre-del-autor';
import { conciliarCaja, resumirCaja } from '../dominio/resumen-de-caja';
import {
  CANAL_DE_CORRECCIONES,
  EVENTO_DE_CORRECCION,
} from '../dominio/aviso-de-correccion';
import {
  cajaCambio,
  PrismaCajaRepository,
} from '../infraestructura/persistencia/prisma-caja.repository';

interface Conteo {
  efectivoContado: string;
  observacion?: string;
}

interface FiltrosDeCierre {
  titular?: string;
  desde?: string;
  hasta?: string;
  pagina?: string;
}

function leerFiltros(filtros: FiltrosDeCierre) {
  const { desde, antesDe } = rangoDeDiasDeLima(filtros.desde, filtros.hasta);
  let titularId: number | undefined;
  try {
    titularId = opcional(filtros.titular, (texto) =>
      entero(texto, 'Elige una persona válida.', 2147483647),
    );
  } catch {
    throw new ReglaInvalidaError({ titular: 'Elige una persona válida.' });
  }
  try {
    return {
      titularId,
      desde,
      antesDe,
      pagina: opcional(filtros.pagina, leerPagina) ?? 1,
    };
  } catch {
    throw new ReglaInvalidaError({ pagina: 'Elige una página válida.' });
  }
}

const aSoles = (centimos: number) => (centimos / 100).toFixed(2);
const aCentimos = (soles: string) => {
  const texto = soles.replace(',', '.');
  return /^0+(?:\.0+)?$/.test(texto) ? 0 : Monto.crear(texto).centimos;
};

@Injectable()
export class CajaService {
  constructor(
    private readonly caja: PrismaCajaRepository,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  consultar(titularId: number) {
    return this.caja.prisma.$transaction(async (tx) => {
      await this.caja.bloquear(tx, titularId);
      const actual = await this.caja.cajaActual(tx, titularId);
      const reaperturas = await tx.reaperturaDeCaja.findMany({
        where: { cierre: { titularId }, correccion: null },
        include: { cierre: true },
        orderBy: { id: 'desc' },
      });
      const pendientes = [];
      for (const { cierre, motivo, id } of reaperturas) {
        const movimientos = await this.caja.movimientos(
          tx,
          titularId,
          cierre.id,
        );
        pendientes.push({
          id,
          cierreId: cierre.id,
          motivo,
          cerradoEn: cierre.cerradoEn,
          efectivoContado: cierre.efectivoContado.toFixed(2),
          observacion: cierre.observacion,
          ...resumirCaja(movimientos),
        });
      }
      return {
        version: actual.version,
        filas: actual.filas,
        operaciones: actual.operaciones,
        efectivoEsperado: actual.efectivoEsperado,
        pendientes,
      };
    });
  }

  cerrar(titularId: number, datos: Conteo & { version: string }) {
    return this.caja.prisma.$transaction(async (tx) => {
      await this.caja.bloquear(tx, titularId);
      const actual = await this.caja.cajaActual(tx, titularId);
      if (actual.version !== datos.version) throw cajaCambio();
      const conteo = conciliarCaja(
        actual.efectivoEsperado,
        aCentimos(datos.efectivoContado),
        datos.observacion,
      );
      const cierre = await tx.cierreDeCaja.create({
        data: {
          titularId,
          cerradoEn: new Date(),
          observacion: conteo.observacion,
          efectivoEsperado: aSoles(actual.efectivoEsperado),
          efectivoContado: aSoles(conteo.efectivoContado),
        },
        select: { id: true },
      });
      await this.caja.asignar(tx, cierre.id, actual.movimientos);
      return cierre;
    });
  }

  reabrir(cierreId: number, administradorId: number, motivo: string) {
    return this.caja.prisma.$transaction(async (tx) => {
      const cierre = await tx.cierreDeCaja.findUnique({
        where: { id: cierreId },
      });
      if (!cierre)
        throw new NoEncontradoError('No se encontró el cierre de caja.');
      await this.caja.bloquear(tx, cierre.titularId);
      const pendiente = await tx.reaperturaDeCaja.findFirst({
        where: { cierreId, correccion: null },
        select: { id: true },
      });
      if (pendiente)
        throw new ConflictoError('Este cierre ya está reabierto.', {});
      return tx.reaperturaDeCaja.create({
        data: {
          cierreId,
          administradorId,
          motivo: motivo.trim(),
          reabiertoEn: new Date(),
        },
        select: { id: true },
      });
    });
  }

  corregir(titularId: number, reaperturaId: number, datos: Conteo) {
    return this.caja.prisma.$transaction(async (tx) => {
      await this.caja.bloquear(tx, titularId);
      const reapertura = await tx.reaperturaDeCaja.findFirst({
        where: { id: reaperturaId, cierre: { titularId } },
        include: { cierre: true, correccion: true },
      });
      if (!reapertura)
        throw new NoEncontradoError('No se encontró la reapertura de caja.');
      if (reapertura.correccion)
        throw new ConflictoError('La reapertura ya fue corregida.', {});
      const esperado = reapertura.cierre.efectivoEsperado.times(100).toNumber();
      const conteo = conciliarCaja(
        esperado,
        aCentimos(datos.efectivoContado),
        datos.observacion,
      );
      const correccion = await tx.correccionDeCaja.create({
        data: {
          reaperturaId,
          corregidoEn: new Date(),
          observacion: conteo.observacion,
          efectivoContado: aSoles(conteo.efectivoContado),
        },
        select: { reaperturaId: true },
      });
      // PostgreSQL entrega el aviso después de confirmar la transacción.
      await tx.$queryRaw`SELECT 1 FROM pg_notify(${CANAL_DE_CORRECCIONES}, ${EVENTO_DE_CORRECCION})`;
      return correccion;
    });
  }

  async listar(filtros: FiltrosDeCierre) {
    const { titularId, desde, antesDe, pagina } = leerFiltros(filtros);
    const porPagina = 10;
    const where = { titularId, cerradoEn: { gte: desde, lt: antesDe } };
    const [cierres, total, titulares] = await this.caja.prisma.$transaction([
      this.caja.prisma.cierreDeCaja.findMany({
        where,
        skip: (pagina - 1) * porPagina,
        take: porPagina,
        orderBy: [{ cerradoEn: 'desc' }, { id: 'desc' }],
        include: {
          titular: { select: COLUMNAS_DEL_AUTOR },
          reaperturas: {
            orderBy: { id: 'asc' },
            include: {
              correccion: true,
              administrador: { select: COLUMNAS_DEL_AUTOR },
            },
          },
        },
      }),
      this.caja.prisma.cierreDeCaja.count({ where }),
      this.caja.prisma.usuario.findMany({
        where: { cierresDeCaja: { some: {} } },
        select: { id: true, ...COLUMNAS_DEL_AUTOR },
      }),
    ]);
    return {
      cierres: cierres.map(({ titular, reaperturas, ...cierre }) => ({
        ...cierre,
        titular: nombreDelAutor(this.cifrador, titular),
        reaperturas: reaperturas.map(({ administrador, ...reapertura }) => ({
          ...reapertura,
          administrador: nombreDelAutor(this.cifrador, administrador),
        })),
      })),
      titulares: titulares
        .map((titular) => ({
          id: titular.id,
          nombre: nombreDelAutor(this.cifrador, titular),
        }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
      pagina,
      paginas: Math.max(1, Math.ceil(total / porPagina)),
    };
  }
}
