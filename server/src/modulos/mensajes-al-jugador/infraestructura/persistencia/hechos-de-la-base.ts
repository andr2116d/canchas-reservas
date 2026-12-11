import type { Cifrador } from '../../../../compartido/aplicacion/cifrador.port';
import type { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma, TipoDeAviso } from '../../../../generated/prisma/client';
import { VENTANA_INICIAL } from '../../../adelanto/api-adelanto';
import type { TipoDeHecho } from '../../dominio/hecho';
import { hechosProgramados } from '../../dominio/hechos-programados';
import type { HechoPorContar } from '../../aplicacion/mensajes-al-jugador.port';

// Lo que pasó hace más que esto ya no se cuenta: al empezar, no llega al jugador lo de días atrás.
const HORAS_HACIA_ATRAS = 6;
const MINUTO = 60_000;
// Los recordatorios llegan hasta un día antes y el check-in, como mucho, 2 horas después del inicio.
const HORIZONTE = 24 * 60 * MINUTO;
const MAXIMA_TOLERANCIA = 120 * MINUTO;
const CODIGO_DE_PAIS = '51';

const DEL_AVISO: Partial<Record<TipoDeAviso, TipoDeHecho>> = {
  RESERVA_PAGADA: 'RESERVA_CONFIRMADA',
  RESERVA_VENCIDA: 'RESERVA_VENCIDA',
  RESERVA_CANCELADA: 'RESERVA_CANCELADA',
  DEVOLUCION_REGISTRADA: 'DEVOLUCION_REGISTRADA',
  CREDITO_HABILITADO: 'CREDITO_HABILITADO',
  RESERVA_REUBICADA: 'RESERVA_REUBICADA',
  RESERVA_AFECTADA_POR_EMERGENCIA: 'RESERVA_AFECTADA_POR_EMERGENCIA',
  RESERVA_AUSENTE: 'RESERVA_AUSENTE',
  RECLAMO_RESPONDIDO: 'RECLAMO_RESPONDIDO',
};

const DEL_TITULAR = {
  id: true,
  nombresCifrado: true,
  correoCifrado: true,
  celularCifrado: true,
  avisosPorWhatsappDesde: true,
} satisfies Prisma.UsuarioSelect;

const DE_LA_RESERVA = {
  id: true,
  codigo: true,
  estado: true,
  canal: true,
  creadoEn: true,
  inicio: true,
  venceEn: true,
  checkInEn: true,
  cancha: { select: { nombre: true } },
  ventanaDeLlegada: { select: { minutosAntes: true, minutosDespues: true } },
  titular: { select: DEL_TITULAR },
} satisfies Prisma.ReservaSelect;

type Titular = Prisma.UsuarioGetPayload<{ select: typeof DEL_TITULAR }>;
type FilaDeReserva = Prisma.ReservaGetPayload<{ select: typeof DE_LA_RESERVA }>;

interface HechoDeLaFila {
  clave: string;
  tipo: TipoDeHecho;
  titular: Titular;
  reserva: FilaDeReserva | null;
  detalle?: string | null;
}

/** Lee de la base los hechos de las reservas que pueden contarse a esta hora, sin filtrar los ya contados. */
export class HechosDeLaBase {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cifrador: Cifrador,
  ) {}

  async candidatos(ahora: Date): Promise<HechoPorContar[]> {
    const desde = new Date(ahora.getTime() - HORAS_HACIA_ATRAS * 60 * MINUTO);
    const [avisos, cancelaciones, programados] = await Promise.all([
      this.deLosAvisos(desde),
      this.deLasCancelacionesPropias(desde),
      this.programados(ahora),
    ]);
    return [...avisos, ...cancelaciones, ...programados];
  }

  private async deLosAvisos(desde: Date): Promise<HechoPorContar[]> {
    const avisos = await this.prisma.aviso.findMany({
      where: {
        creadoEn: { gte: desde },
        tipo: { in: Object.keys(DEL_AVISO) as TipoDeAviso[] },
        destinatario: { rol: 'JUGADOR' },
      },
      select: {
        id: true,
        tipo: true,
        referencia: true,
        destinatario: { select: DEL_TITULAR },
      },
      orderBy: { id: 'asc' },
    });
    const reservas = await this.reservasPorCodigo(
      avisos.map(({ referencia }) => referencia),
    );
    return avisos.flatMap(({ id, tipo, referencia, destinatario }) => {
      const hecho = DEL_AVISO[tipo];
      if (!hecho) return [];
      if (hecho === 'RECLAMO_RESPONDIDO')
        return this.aHecho({
          clave: `aviso:${id}`,
          tipo: hecho,
          titular: destinatario,
          reserva: null,
          detalle: referencia,
        });
      const reserva = reservas.get(referencia);
      return reserva
        ? this.aHecho({
            clave: `aviso:${id}`,
            tipo: hecho,
            titular: destinatario,
            reserva,
          })
        : [];
    });
  }

  private async deLasCancelacionesPropias(
    desde: Date,
  ): Promise<HechoPorContar[]> {
    const cancelaciones = await this.prisma.cancelacionDeReserva.findMany({
      where: { canceladaEn: { gte: desde } },
      select: { canceladaPorId: true, reserva: { select: DE_LA_RESERVA } },
    });
    return cancelaciones
      .filter(
        ({ canceladaPorId, reserva }) => canceladaPorId === reserva.titular.id,
      )
      .flatMap(({ reserva }) =>
        this.aHecho({
          clave: `cancelacion:${reserva.id}`,
          tipo: 'CANCELACION_PROPIA',
          titular: reserva.titular,
          reserva,
        }),
      );
  }

  private async programados(ahora: Date): Promise<HechoPorContar[]> {
    const reservas = await this.prisma.reserva.findMany({
      where: {
        OR: [
          { estado: 'PENDIENTE_DE_PAGO', canal: 'WEB', venceEn: { gt: ahora } },
          {
            estado: 'CONFIRMADA',
            inicio: {
              gt: new Date(ahora.getTime() - MAXIMA_TOLERANCIA),
              lte: new Date(ahora.getTime() + HORIZONTE),
            },
          },
        ],
      },
      select: DE_LA_RESERVA,
      orderBy: { inicio: 'asc' },
    });
    return reservas.flatMap((reserva) =>
      hechosProgramados(
        { ...reserva, ventana: reserva.ventanaDeLlegada ?? VENTANA_INICIAL },
        ahora,
      ).flatMap((tipo) =>
        this.aHecho({
          clave: `${tipo.toLowerCase()}:${reserva.id}`,
          tipo,
          titular: reserva.titular,
          reserva,
        }),
      ),
    );
  }

  private async reservasPorCodigo(
    codigos: string[],
  ): Promise<Map<string, FilaDeReserva>> {
    if (!codigos.length) return new Map();
    const filas = await this.prisma.reserva.findMany({
      where: { codigo: { in: codigos } },
      select: DE_LA_RESERVA,
    });
    return new Map(filas.map((fila) => [fila.codigo, fila]));
  }

  private aHecho({
    clave,
    tipo,
    titular,
    reserva,
    detalle = null,
  }: HechoDeLaFila): HechoPorContar[] {
    if (!titular.correoCifrado) return [];
    const descifrar = (valor: string) => this.cifrador.descifrar(valor);
    const conWhatsapp =
      titular.avisosPorWhatsappDesde && titular.celularCifrado;
    return [
      {
        clave,
        tipo,
        titularId: titular.id,
        nombre: descifrar(titular.nombresCifrado).trim().split(/\s+/)[0],
        reserva: reserva && {
          codigo: reserva.codigo,
          cancha: reserva.cancha.nombre,
          inicio: reserva.inicio,
          venceEn: reserva.venceEn,
        },
        detalle,
        destinatario: {
          correo: descifrar(titular.correoCifrado),
          whatsapp: conWhatsapp
            ? `${CODIGO_DE_PAIS}${descifrar(titular.celularCifrado ?? '')}`
            : null,
        },
      },
    ];
  }
}
