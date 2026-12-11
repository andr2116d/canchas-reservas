import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import { indiceUnicoViolado } from '../../../../compartido/infraestructura/prisma/indice-unico-violado';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type {
  CobroSinComprobante,
  ComprobanteFirmado,
  ComprobanteNuevo,
  ComprobantePorEnviar,
  Comprobantes,
  DevolucionSinNota,
  OrigenDeDevolucionPresencial,
  RespuestaGuardada,
  ResultadoDeReapertura,
} from '../../aplicacion/comprobantes.port';
import type { TipoDeComprobante } from '../../dominio/comprobante';
import {
  cobrosEnLineaSinComprobante,
  devolucionesEnLineaSinNota,
} from './cobros-en-linea';
import {
  cifrarComprobante,
  CONTEXTO,
  TIPO_EN_LA_BASE,
} from './comprobante-cifrado';
import { pagosPresencialesSinComprobante } from './comprobantes-presenciales';
import { devolucionesPresencialesSinNota } from './notas-presenciales';
import { sePuedeGuardarNota } from './saldo-para-nota';

// Tras estos envíos sin respuesta, deja de intentarse solo: lo revisa una persona.
const MAXIMO_DE_ENVIOS = 20;

const INDICES_DE_ORIGEN = new Set([
  'comprobante_un_comprobante_por_cobro_key',
  'comprobante_pago_id_key',
  'comprobante_devolucion_en_linea_id_key',
  'comprobante_entregada_referencia_key',
  'comprobante_recorte_referencia_key',
]);

/** Los comprobantes sobre PostgreSQL: el número sale del correlativo de su serie, bloqueado. */
@Injectable()
export class PrismaComprobantesAdapter implements Comprobantes {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  async cobrosSinComprobante(limite: number): Promise<CobroSinComprobante[]> {
    const enLinea = await cobrosEnLineaSinComprobante(
      this.prisma,
      this.cifrador,
      limite,
    );
    const presenciales = await pagosPresencialesSinComprobante(
      this.prisma,
      this.cifrador,
      limite - enLinea.length,
    );
    return [...enLinea, ...presenciales];
  }

  async pagoPresencialSinComprobante(
    pagoId: number,
  ): Promise<CobroSinComprobante | null> {
    const lista = await pagosPresencialesSinComprobante(
      this.prisma,
      this.cifrador,
      1,
      pagoId,
    );
    return lista[0] ?? null;
  }

  async devolucionesSinNota(limite: number): Promise<DevolucionSinNota[]> {
    const enLinea = await devolucionesEnLineaSinNota(
      this.prisma,
      this.cifrador,
      limite,
    );
    const presenciales = await devolucionesPresencialesSinNota(
      this.prisma,
      this.cifrador,
      limite - enLinea.length,
    );
    return [...enLinea, ...presenciales];
  }

  async devolucionPresencialSinNota(
    origen: OrigenDeDevolucionPresencial,
  ): Promise<DevolucionSinNota | null> {
    const lista = await devolucionesPresencialesSinNota(
      this.prisma,
      this.cifrador,
      1,
      origen,
    );
    return lista[0] ?? null;
  }

  async guardar(
    nuevo: ComprobanteNuevo,
    firmar: (numero: number) => ComprobanteFirmado,
  ): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        if (
          nuevo.tipo === 'NOTA_DE_CREDITO' &&
          !(await sePuedeGuardarNota(tx, nuevo))
        )
          return;
        await tx.$executeRaw`
          INSERT INTO correlativo_de_comprobante (tipo, serie, ultimo)
          VALUES (${TIPO_EN_LA_BASE[nuevo.tipo]}::tipo_de_comprobante, ${nuevo.serie}, 0)
          ON CONFLICT DO NOTHING`;
        const [{ ultimo }] = await tx.$queryRaw<{ ultimo: number }[]>`
          SELECT ultimo FROM correlativo_de_comprobante
          WHERE tipo = ${TIPO_EN_LA_BASE[nuevo.tipo]}::tipo_de_comprobante AND serie = ${nuevo.serie}
          FOR UPDATE`;
        const numero = ultimo + 1;
        const firmado = firmar(numero);
        await tx.comprobante.create({
          data: cifrarComprobante(this.cifrador, { ...nuevo, numero, firmado }),
        });
        await tx.correlativoDeComprobante.update({
          where: { tipo_serie: { tipo: nuevo.tipo, serie: nuevo.serie } },
          data: { ultimo: numero },
        });
      });
    } catch (error) {
      const indice = indiceUnicoViolado(error);
      if (indice && INDICES_DE_ORIGEN.has(indice)) return;
      throw error;
    }
  }

  async porEnviar(limite: number): Promise<ComprobantePorEnviar[]> {
    const filas = await this.prisma.comprobante.findMany({
      where: { estado: 'POR_ENVIAR', intentos: { lt: MAXIMO_DE_ENVIOS } },
      select: {
        id: true,
        tipo: true,
        serie: true,
        numero: true,
        datosDelLocalId: true,
        xmlCifrado: true,
      },
      orderBy: { id: 'asc' },
      take: limite,
    });
    return filas.map(({ xmlCifrado, ...fila }) => ({
      ...fila,
      xml: this.cifrador.descifrar(xmlCifrado, CONTEXTO.xml),
    }));
  }

  async tomarParaEnviar(id: number, ahora: Date): Promise<boolean> {
    const haceUnMinuto = new Date(ahora.getTime() - 60_000);
    const { count } = await this.prisma.comprobante.updateMany({
      where: {
        id,
        estado: 'POR_ENVIAR',
        OR: [
          { ultimoIntentoEn: null },
          { ultimoIntentoEn: { lt: haceUnMinuto } },
        ],
      },
      data: { ultimoIntentoEn: ahora },
    });
    return count === 1;
  }

  async anotarRespuesta(
    id: number,
    respuesta: RespuestaGuardada,
    ahora: Date,
  ): Promise<void> {
    await this.prisma.comprobante.updateMany({
      where: { id, estado: 'POR_ENVIAR' },
      data: {
        estado: respuesta.estado,
        codigoDeRespuesta:
          respuesta.estado === 'POR_ENVIAR' ? null : respuesta.codigo,
        mensajeDeRespuesta: respuesta.mensaje.slice(0, 500),
        cdrCifrado: respuesta.cdr
          ? this.cifrador.cifrar(respuesta.cdr, CONTEXTO.cdr)
          : null,
        intentos: { increment: 1 },
        ultimoIntentoEn: ahora,
      },
    });
  }

  reabrirParaEnvio(
    id: number,
    administradorId: number,
    ahora: Date,
  ): Promise<ResultadoDeReapertura> {
    return this.prisma.$transaction(async (tx) => {
      const fila = await bloquearComprobante(tx, id);
      if (!fila) return { tipo: 'NO_ENCONTRADO' as const };
      if (!esReintentable(fila)) return { tipo: 'NO_REINTENTABLE' as const };
      await reiniciarYRegistrar(tx, id, administradorId, ahora);
      return {
        tipo: 'LISTO' as const,
        comprobante: {
          id: fila.id,
          tipo: fila.tipo as TipoDeComprobante,
          serie: fila.serie,
          numero: fila.numero,
          datosDelLocalId: fila.datos_del_local_id,
          xml: this.cifrador.descifrar(fila.xml_cifrado, CONTEXTO.xml),
        },
      };
    });
  }
}

interface FilaBloqueada {
  id: number;
  tipo: string;
  serie: string;
  numero: number;
  datos_del_local_id: number;
  xml_cifrado: string;
  estado: string;
  intentos: number;
}

const esReintentable = (fila: FilaBloqueada) =>
  fila.estado === 'rechazado' ||
  (fila.estado === 'por_enviar' && fila.intentos >= MAXIMO_DE_ENVIOS);

async function bloquearComprobante(
  tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
  id: number,
): Promise<FilaBloqueada | undefined> {
  const [fila] = await tx.$queryRaw<FilaBloqueada[]>`
    SELECT id, upper(tipo::text) AS tipo, serie, numero, datos_del_local_id,
      xml_cifrado, estado::text AS estado, intentos
    FROM comprobante
    WHERE id = ${id}
    FOR UPDATE`;
  return fila;
}

async function reiniciarYRegistrar(
  tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
  id: number,
  administradorId: number,
  ahora: Date,
): Promise<void> {
  await tx.comprobante.update({
    where: { id },
    data: {
      estado: 'POR_ENVIAR',
      codigoDeRespuesta: null,
      mensajeDeRespuesta: null,
      cdrCifrado: null,
      intentos: 0,
      ultimoIntentoEn: ahora,
    },
  });
  await tx.reintentoDeIncidencia.create({
    data: { comprobanteId: id, ejecutadoPorId: administradorId, ocurridoEn: ahora },
  });
}
