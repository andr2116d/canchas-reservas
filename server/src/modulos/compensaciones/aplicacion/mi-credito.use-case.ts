import type { RegistroDeCompensaciones } from '../dominio/registro-de-compensaciones.repository';

/** El crédito disponible del jugador, para usarlo al pagar otra reserva. No vence. */
export class MiCreditoUseCase {
  constructor(
    private readonly registro: Pick<
      RegistroDeCompensaciones,
      'creditoDisponible'
    >,
  ) {}

  async ejecutar(titularId: number): Promise<{ disponible: string }> {
    return {
      disponible: (await this.registro.creditoDisponible(titularId)).enSoles(),
    };
  }
}
