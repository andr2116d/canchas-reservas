import type {
  ConsultaDeRuc,
  RucConsultado,
} from '../../aplicacion/consulta-de-ruc.port';

/** Adaptador nulo cuando la consulta de RUC no está habilitada: permite escribir a mano. */
export class SinConsultaDeRucAdapter implements ConsultaDeRuc {
  consultar(): Promise<RucConsultado> {
    return Promise.resolve({ tipo: 'no-disponible' });
  }
}
