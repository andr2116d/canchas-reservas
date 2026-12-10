import { TopeDeTurnos } from '../dominio/tope-de-turnos.value-object';
import type { TopeDeTurnosRepository } from '../dominio/tope-de-turnos.repository';

/** El tope que rige para una reserva nueva: el último guardado o, si no hay, el de por defecto. */
export class TopeVigenteUseCase {
  constructor(
    private readonly topes: Pick<TopeDeTurnosRepository, 'vigente'>,
  ) {}

  async ejecutar(): Promise<TopeDeTurnos> {
    return (await this.topes.vigente())?.tope ?? TopeDeTurnos.porDefecto();
  }
}
