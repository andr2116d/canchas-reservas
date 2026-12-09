import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import type { EscuchaDeCanal } from '../../../../compartido/infraestructura/tiempo-real/postgres-escucha';
import {
  ALTAVOZ_DEL_LOCAL,
  type AltavozDelLocal,
} from '../../aplicacion/altavoz-del-local.port';
import { AnunciarEnElLocalUseCase } from '../../aplicacion/anunciar-en-el-local.use-case';

export const ESCUCHA_DE_ANUNCIOS = Symbol('ESCUCHA_DE_ANUNCIOS');

// El inicio y el final de un turno los marca la hora: se revisan cada 15 segundos.
const CADA = 15_000;
// Varios cambios seguidos de las reservas se anuncian en una sola vuelta.
const ESPERA_PARA_AGRUPAR = 1_000;

/**
 * Anuncia en el local al momento de cada cambio de una reserva (aviso de la base) y, cada 15
 * segundos, lo que toca por la hora. Una vuelta no empieza mientras la anterior sigue.
 */
@Injectable()
export class AnunciosDelLocalTarea
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly registro = new Logger('AnunciosDelLocal');
  private enCurso = false;
  private agrupando?: ReturnType<typeof setTimeout>;

  constructor(
    private readonly anunciar: AnunciarEnElLocalUseCase,
    @Inject(ALTAVOZ_DEL_LOCAL) private readonly altavoz: AltavozDelLocal,
    @Inject(ESCUCHA_DE_ANUNCIOS) private readonly escucha: EscuchaDeCanal,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (!this.altavoz.encendido) return;
    await this.escucha.escuchar(() => {
      clearTimeout(this.agrupando);
      this.agrupando = setTimeout(
        () => void this.ejecutar(),
        ESPERA_PARA_AGRUPAR,
      );
    });
  }

  async onApplicationShutdown(): Promise<void> {
    clearTimeout(this.agrupando);
    if (this.altavoz.encendido) await this.escucha.dejarDeEscuchar();
  }

  @Interval('anuncios-del-local', CADA)
  async ejecutar(): Promise<void> {
    if (this.enCurso || !this.altavoz.encendido) return;
    this.enCurso = true;
    try {
      await this.anunciar.ejecutar();
    } catch (error) {
      this.registro.error(
        'No se pudieron hacer los anuncios del local.',
        error,
      );
    } finally {
      this.enCurso = false;
    }
  }
}
