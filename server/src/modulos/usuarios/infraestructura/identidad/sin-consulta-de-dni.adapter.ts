import type {
  ConsultaDeDni,
  DniConsultado,
} from '../../aplicacion/consulta-de-dni.port';

/** Sin registro de identidad configurado: los nombres se escriben a mano. */
export class SinConsultaDeDniAdapter implements ConsultaDeDni {
  consultar(): Promise<DniConsultado> {
    return Promise.resolve({ tipo: 'no-disponible' });
  }
}
