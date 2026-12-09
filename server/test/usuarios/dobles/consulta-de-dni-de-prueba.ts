import type {
  ConsultaDeDni,
  DniConsultado,
} from '../../../src/modulos/usuarios/aplicacion/consulta-de-dni.port';

/** Registro de identidad que la prueba arma DNI por DNI; los demás no se encuentran. */
export class ConsultaDeDniDePrueba implements ConsultaDeDni {
  disponible = true;
  readonly consultados: string[] = [];
  private readonly registrados = new Map<string, DniConsultado>();

  registrar(
    dni: string,
    nombres: string,
    apellidoPaterno: string,
    apellidoMaterno: string,
  ): void {
    this.registrados.set(dni, {
      tipo: 'encontrado',
      nombres,
      apellidoPaterno,
      apellidoMaterno,
    });
  }

  consultar(dni: string): Promise<DniConsultado> {
    this.consultados.push(dni);
    if (!this.disponible) return Promise.resolve({ tipo: 'no-disponible' });
    return Promise.resolve(
      this.registrados.get(dni) ?? { tipo: 'no-encontrado' },
    );
  }
}
