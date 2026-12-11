import { Inject, Injectable } from '@nestjs/common';
import { ConflictoError } from '../../../../compartido/dominio/dominio.error';
import {
  COLUMNAS_DEL_AUTOR,
  nombreDelAutor,
} from '../../../../compartido/infraestructura/cifrado/nombre-del-autor';
import { VersionesLeidas } from '../../../../compartido/infraestructura/prisma/versiones-leidas';
import type { Prisma } from '../../../../generated/prisma/client';
import type { FiltroDeHojas } from '../../dominio/filtro-de-hojas';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import { fechaEnLima } from '../../../../compartido/dominio/momento-en-lima';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { HojaDeReclamacion } from '../../dominio/hoja-de-reclamacion.entity';
import type {
  Autoria,
  CambioDeLaHoja,
  CambioRegistrado,
  HojaRegistrada,
  HojaRepository,
  PaginaDeHojas,
  RegistroDeHoja,
} from '../../dominio/hoja.repository';
import { NumeroDeHoja } from '../../dominio/numero-de-hoja.value-object';
import {
  conteosPorEstado,
  dondeDelEstado,
  dondeSinEstado,
  ordenDe,
} from './consulta-de-hojas';
import { type FilaDeHoja, HojaMapper } from './hoja.mapper';

const CAMBIO_SIMULTANEO =
  'La hoja cambió mientras se guardaba. Vuelve a abrirla para ver lo último.';

/** Hojas en PostgreSQL: datos personales y textos libres cifrados, y el código solo como hash. */
@Injectable()
export class PrismaHojaRepository implements HojaRepository {
  private readonly mapper: HojaMapper;
  private readonly versiones = new VersionesLeidas<HojaDeReclamacion>();

  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {
    this.mapper = new HojaMapper(cifrador);
  }

  async registrar(
    hoja: HojaDeReclamacion,
    registro: RegistroDeHoja,
  ): Promise<HojaRegistrada> {
    const anio = Number(fechaEnLima(hoja.registradaEn).slice(0, 4));
    return this.prisma.$transaction(async (tx) => {
      // Un solo UPDATE sube el correlativo: dos hojas a la vez nunca reciben el mismo número. La
      // fila queda bloqueada hasta confirmar, así que lo que se cuenta después ve las hojas previas.
      const [{ ultimo }] = await tx.$queryRaw<{ ultimo: number }[]>`
        INSERT INTO correlativo_de_hoja (anio, ultimo) VALUES (${anio}, 1)
        ON CONFLICT (anio) DO UPDATE SET ultimo = correlativo_de_hoja.ultimo + 1
        RETURNING ultimo`;
      const anterioresPorCorreo = await this.anterioresPorCorreo(
        tx,
        hoja.correos,
        registro.copiasDesde,
      );
      await this.crear(tx, hoja, registro, { anio, correlativo: ultimo });
      const recientes = await tx.hojaDeReclamacion.count({
        where: { registradaEn: { gt: registro.picoDesde } },
      });
      return {
        numero: NumeroDeHoja.de(anio, ultimo),
        anterioresPorCorreo,
        recientes,
      };
    });
  }

  /** Cuántas hojas nombran cada correo, como consumidor o representante, desde ese momento. */
  private async anterioresPorCorreo(
    tx: Prisma.TransactionClient,
    correos: string[],
    desde: Date,
  ): Promise<Map<string, number>> {
    const conteos = await Promise.all(
      correos.map(async (correo) => {
        const hash = this.cifrador.hashParaBuscar(correo);
        const anteriores = await tx.hojaDeReclamacion.count({
          where: {
            registradaEn: { gt: desde },
            OR: [{ correoHash: hash }, { representanteCorreoHash: hash }],
          },
        });
        return [correo, anteriores] as const;
      }),
    );
    return new Map(conteos);
  }

  private async crear(
    tx: Prisma.TransactionClient,
    hoja: HojaDeReclamacion,
    { codigo, titularId, datosDelLocalId }: RegistroDeHoja,
    numero: { anio: number; correlativo: number },
  ): Promise<void> {
    const { consumidor, representante } = hoja.datos;
    await tx.hojaDeReclamacion.create({
      data: {
        ...numero,
        codigoSeguimientoHash: this.cifrador.hashParaBuscar(codigo),
        titularId,
        datosDelLocalId,
        correoHash: this.cifrador.hashParaBuscar(consumidor.correo),
        representanteCorreoHash: representante
          ? this.cifrador.hashParaBuscar(representante.correo)
          : null,
        ...this.mapper.aColumnas(hoja),
      },
    });
  }

  async buscarPorSeguimiento(numero: NumeroDeHoja, codigo: string) {
    const fila = await this.prisma.hojaDeReclamacion.findFirst({
      where: {
        anio: numero.anio,
        correlativo: numero.correlativo,
        codigoSeguimientoHash: this.cifrador.hashParaBuscar(codigo),
      },
    });
    return fila ? this.mapper.aHoja(fila) : undefined;
  }

  async delTitular(titularId: number) {
    const filas = await this.prisma.hojaDeReclamacion.findMany({
      where: { titularId },
      orderBy: { registradaEn: 'desc' },
    });
    return filas.map((fila) => this.mapper.aHoja(fila));
  }

  async buscarDelTitular(titularId: number, numero: NumeroDeHoja) {
    const fila = await this.prisma.hojaDeReclamacion.findFirst({
      where: { titularId, anio: numero.anio, correlativo: numero.correlativo },
    });
    return fila ? this.mapper.aHoja(fila) : undefined;
  }

  async listar(filtro: FiltroDeHojas, hoy: string): Promise<PaginaDeHojas> {
    const base = dondeSinEstado(filtro);
    const donde = { ...base, ...dondeDelEstado(filtro.estado, hoy) };
    const [filas, total, porEstado, vencidas] = await this.prisma.$transaction([
      this.prisma.hojaDeReclamacion.findMany({
        where: donde,
        orderBy: ordenDe(filtro),
        skip: (filtro.pagina - 1) * filtro.porPagina,
        take: filtro.porPagina,
      }),
      this.prisma.hojaDeReclamacion.count({ where: donde }),
      this.prisma.hojaDeReclamacion.groupBy({
        by: ['estado'],
        where: base,
        orderBy: { estado: 'asc' },
        _count: { _all: true },
      }),
      this.prisma.hojaDeReclamacion.count({
        where: { ...base, ...dondeDelEstado('VENCIDAS', hoy) },
      }),
    ]);
    return {
      hojas: filas.map((fila) => this.mapper.aHoja(fila)),
      total,
      conteos: conteosPorEstado(porEstado, vencidas),
    };
  }

  async buscar(numero: NumeroDeHoja) {
    const fila = await this.prisma.hojaDeReclamacion.findUnique({
      where: {
        anio_correlativo: {
          anio: numero.anio,
          correlativo: numero.correlativo,
        },
      },
    });
    return fila ? this.recordar(fila) : undefined;
  }

  async sinResponderHasta(fecha: string) {
    const filas = await this.prisma.hojaDeReclamacion.findMany({
      where: {
        estado: { in: ['NUEVA', 'EN_ATENCION'] },
        fechaLimite: { lte: new Date(`${fecha}T00:00:00.000Z`) },
      },
      orderBy: [{ fechaLimite: 'asc' }, { id: 'asc' }],
      select: { anio: true, correlativo: true, fechaLimite: true },
    });
    return filas.map((fila) => ({
      numero: NumeroDeHoja.de(fila.anio, fila.correlativo).texto,
      fechaLimite: fila.fechaLimite.toISOString().slice(0, 10),
    }));
  }

  /** Solo la abre si sigue nueva: dos aperturas a la vez dejan un solo registro. */
  async registrarApertura(
    hoja: HojaDeReclamacion,
    autoria: Autoria,
  ): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.hojaDeReclamacion.updateMany({
        where: { id: hoja.id!, estado: 'NUEVA' },
        data: {
          estado: 'EN_ATENCION',
          abiertaEn: autoria.ocurridoEn,
          version: { increment: 1 },
        },
      });
      if (count === 1)
        await this.auditar(tx, hoja, { ...autoria, accion: 'APERTURA' });
      return count === 1;
    });
  }

  async guardar(
    hoja: HojaDeReclamacion,
    cambio: CambioDeLaHoja,
  ): Promise<void> {
    const version = this.versiones.de(hoja);
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.hojaDeReclamacion.updateMany({
        where: { id: hoja.id!, version },
        data: {
          ...this.mapper.aColumnasDeAtencion(hoja),
          ...(cambio.accion === 'RESPUESTA' && {
            respondidaPorId: cambio.ejecutadoPorId,
          }),
          version: { increment: 1 },
        },
      });
      if (count === 0) throw new ConflictoError(CAMBIO_SIMULTANEO, {});
      await this.auditar(tx, hoja, cambio);
    });
    this.versiones.recordar(hoja, version + 1);
  }

  registroDe(
    hoja: HojaDeReclamacion,
  ): Promise<Pick<RegistroDeHoja, 'titularId' | 'datosDelLocalId'>> {
    return this.prisma.hojaDeReclamacion.findUniqueOrThrow({
      where: { id: hoja.id! },
      select: { titularId: true, datosDelLocalId: true },
    });
  }

  async cambiosDe(hoja: HojaDeReclamacion): Promise<CambioRegistrado[]> {
    const filas = await this.prisma.cambioDeHoja.findMany({
      where: { hojaId: hoja.id! },
      orderBy: [{ ocurridoEn: 'asc' }, { id: 'asc' }],
      include: { ejecutadoPor: { select: COLUMNAS_DEL_AUTOR } },
    });
    return filas.map((fila) => ({
      accion: fila.accion,
      ejecutadoPor: nombreDelAutor(this.cifrador, fila.ejecutadoPor),
      ocurridoEn: fila.ocurridoEn,
      detalle: (fila.detalle as Record<string, unknown> | null) ?? null,
    }));
  }

  private recordar(fila: FilaDeHoja): HojaDeReclamacion {
    return this.versiones.recordar(this.mapper.aHoja(fila), fila.version);
  }

  private async auditar(
    tx: Prisma.TransactionClient,
    hoja: HojaDeReclamacion,
    { accion, detalle, ejecutadoPorId, ocurridoEn }: CambioDeLaHoja,
  ): Promise<void> {
    await tx.cambioDeHoja.create({
      data: {
        hojaId: hoja.id!,
        accion,
        detalle: (detalle ?? undefined) as Prisma.InputJsonValue | undefined,
        ejecutadoPorId,
        ocurridoEn,
      },
    });
  }
}
