import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import { proximoIntento } from '../../../../compartido/dominio/reintentos';
import { indiceUnicoViolado } from '../../../../compartido/infraestructura/prisma/indice-unico-violado';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { WhatsappPorEnviar } from '../../aplicacion/enviador-de-whatsapp.port';
import type {
  HechoPorContar,
  MensajesAlJugador,
  ResultadoDelWhatsapp,
  WhatsappEnCola,
} from '../../aplicacion/mensajes-al-jugador.port';
import { HechosDeLaBase } from './hechos-de-la-base';

const CONTEXTO = {
  destinatario: 'whatsapp_saliente.destinatario_cifrado',
  parametros: 'whatsapp_saliente.parametros_cifrados',
};
// Mientras se envía, la fila queda reservada: si el proceso cae, otro la retoma después.
const MINUTOS_RESERVADA = 5;

interface FilaTomada {
  id: number;
  intentos: number;
  plantilla: string;
  destinatario_cifrado: string;
  parametros_cifrados: string;
}

/** Los hechos por contar y la bandeja de WhatsApp sobre PostgreSQL, con lo personal cifrado. */
@Injectable()
export class PrismaMensajesAlJugadorAdapter implements MensajesAlJugador {
  private readonly hechos: HechosDeLaBase;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {
    this.hechos = new HechosDeLaBase(prisma, cifrador);
  }

  async hechosPorContar(
    ahora: Date,
    limite: number,
  ): Promise<HechoPorContar[]> {
    const candidatos = await this.hechos.candidatos(ahora);
    if (!candidatos.length) return [];
    const contados = await this.prisma.mensajeAlJugador.findMany({
      where: { clave: { in: candidatos.map(({ clave }) => clave) } },
      select: { clave: true },
    });
    const yaContados = new Set(contados.map(({ clave }) => clave));
    return candidatos
      .filter(({ clave }) => !yaContados.has(clave))
      .slice(0, limite);
  }

  async anotar(
    hecho: HechoPorContar,
    whatsapp: WhatsappPorEnviar | null,
    ahora: Date,
  ): Promise<boolean> {
    try {
      await this.prisma.mensajeAlJugador.create({
        data: {
          clave: hecho.clave,
          tipo: hecho.tipo,
          titularId: hecho.titularId,
          creadoEn: ahora,
          whatsapp: whatsapp
            ? { create: this.cifrarWhatsapp(whatsapp, ahora) }
            : undefined,
        },
      });
      return true;
    } catch (error) {
      // Otra instancia lo anotó primero: ella lo cuenta.
      if (indiceUnicoViolado(error) === 'mensaje_al_jugador_clave_key')
        return false;
      throw error;
    }
  }

  private cifrarWhatsapp(
    { para, plantilla, parametros, ruta }: WhatsappPorEnviar,
    ahora: Date,
  ) {
    return {
      destinatarioCifrado: this.cifrador.cifrar(para, CONTEXTO.destinatario),
      plantilla,
      parametrosCifrados: this.cifrador.cifrar(
        JSON.stringify({ parametros, ruta }),
        CONTEXTO.parametros,
      ),
      proximoIntentoEn: ahora,
    };
  }

  async conElSiguienteWhatsapp(
    hacer: (whatsapp: WhatsappEnCola) => Promise<ResultadoDelWhatsapp>,
    ahora: Date,
  ): Promise<ResultadoDelWhatsapp | undefined> {
    const tomado = await this.tomar(ahora);
    if (!tomado) return undefined;
    const resultado = await hacer(tomado);
    await this.anotarResultado(tomado, resultado, ahora);
    return resultado;
  }

  /** SKIP LOCKED: si dos procesos envían a la vez, cada uno se lleva un mensaje distinto. */
  private async tomar(ahora: Date): Promise<WhatsappEnCola | undefined> {
    const reservadaHasta = new Date(
      ahora.getTime() + MINUTOS_RESERVADA * 60_000,
    );
    const [fila] = await this.prisma.$queryRaw<FilaTomada[]>`
      UPDATE whatsapp_saliente
      SET intentos = intentos + 1, proximo_intento_en = ${reservadaHasta}
      WHERE id = (
        SELECT id FROM whatsapp_saliente
        WHERE estado = 'pendiente' AND proximo_intento_en <= ${ahora}
        ORDER BY proximo_intento_en, id
        LIMIT 1
        FOR UPDATE SKIP LOCKED
      )
      RETURNING id, intentos, plantilla, destinatario_cifrado, parametros_cifrados`;
    if (!fila) return undefined;
    const { parametros, ruta } = JSON.parse(
      this.cifrador.descifrar(fila.parametros_cifrados, CONTEXTO.parametros),
    ) as {
      parametros: string[];
      ruta: string;
    };
    return {
      id: fila.id,
      intentos: fila.intentos,
      para: this.cifrador.descifrar(
        fila.destinatario_cifrado,
        CONTEXTO.destinatario,
      ),
      plantilla: fila.plantilla,
      parametros,
      ruta,
    };
  }

  private async anotarResultado(
    { id, intentos }: WhatsappEnCola,
    resultado: ResultadoDelWhatsapp,
    ahora: Date,
  ) {
    if (resultado.enviado) {
      await this.prisma.whatsappSaliente.update({
        where: { id },
        data: {
          estado: 'ENVIADO',
          enviadoEn: ahora,
          codigoDeMeta: resultado.codigo,
          ultimoError: null,
        },
      });
      return;
    }
    const siguiente = proximoIntento(intentos, ahora);
    await this.prisma.whatsappSaliente.update({
      where: { id },
      data: siguiente
        ? { proximoIntentoEn: siguiente, ultimoError: resultado.error }
        : { estado: 'FALLIDO', ultimoError: resultado.error },
    });
  }
}
