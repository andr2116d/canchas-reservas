import { HoraDelDia } from '../../../compartido/dominio/hora-del-dia.value-object';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import {
  DIAS_DE_LA_SEMANA,
  type DiaDeLaSemana,
  esDiaDeLaSemana,
} from '../../horario/api-horario';

export interface HorarioDeOficinaPlano {
  dias: DiaDeLaSemana[];
  abre: string;
  cierra: string;
}

/** Días y horas en que el local atiende y responde los reclamos: el horario de oficina. */
export class HorarioDeOficina {
  private constructor(private readonly horario: HorarioDeOficinaPlano) {}

  static crear(entrada: {
    dias: string[];
    abre: string;
    cierra: string;
  }): HorarioDeOficina {
    if (entrada.dias.length === 0)
      throw new ValorInvalidoError('Elige al menos un día de atención.');
    if (!entrada.dias.every(esDiaDeLaSemana))
      throw new ValorInvalidoError('Elige días de lunes a domingo.');
    const abre = HoraDelDia.crear(entrada.abre);
    const cierra = HoraDelDia.crear(entrada.cierra);
    if (cierra.minutos <= abre.minutos)
      throw new ValorInvalidoError(
        'El cierre debe ser después de la apertura.',
      );
    const dias = DIAS_DE_LA_SEMANA.filter((dia) => entrada.dias.includes(dia));
    return new HorarioDeOficina({
      dias,
      abre: abre.texto,
      cierra: cierra.texto,
    });
  }

  /** Reconstruye un horario ya guardado, que se validó al guardarse. */
  static restaurar(horario: HorarioDeOficinaPlano): HorarioDeOficina {
    return new HorarioDeOficina({ ...horario, dias: [...horario.dias] });
  }

  plano(): HorarioDeOficinaPlano {
    return { ...this.horario, dias: [...this.horario.dias] };
  }

  igualA(otro: HorarioDeOficina): boolean {
    const a = this.horario;
    const b = otro.horario;
    return (
      a.abre === b.abre &&
      a.cierra === b.cierra &&
      a.dias.join() === b.dias.join()
    );
  }
}
