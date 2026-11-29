import type { OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import type { EscuchaDeCanal } from '../../../../compartido/infraestructura/tiempo-real/postgres-escucha';
import type { AvisosGateway, EventoDeLaPersona } from './avisos.gateway';

export const ESCUCHA_DE_AVISOS = Symbol('ESCUCHA_DE_AVISOS');
export const ESCUCHA_DE_RESERVAS = Symbol('ESCUCHA_DE_RESERVAS');

/**
 * Lleva a cada persona lo que la base anuncia en un canal con el id de su destinatario. Un
 * anuncio sin id (una reconexión con la base) avisa a todos, por si se perdió alguno.
 */
export class RetransmisionACadaPersona
  implements OnApplicationBootstrap, OnModuleDestroy
{
  constructor(
    private readonly escucha: EscuchaDeCanal,
    private readonly gateway: Pick<AvisosGateway, 'avisarA' | 'avisarATodos'>,
    private readonly evento: EventoDeLaPersona,
  ) {}

  onApplicationBootstrap(): Promise<void> {
    return this.escucha.escuchar((contenido) => {
      const usuarioId = Number(contenido);
      if (Number.isInteger(usuarioId) && usuarioId > 0)
        this.gateway.avisarA(usuarioId, this.evento);
      else this.gateway.avisarATodos(this.evento);
    });
  }

  onModuleDestroy(): Promise<void> {
    return this.escucha.dejarDeEscuchar();
  }
}
