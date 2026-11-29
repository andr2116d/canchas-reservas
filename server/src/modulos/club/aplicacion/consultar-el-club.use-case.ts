import {
  TIPOS_DE_CANCHA,
  type TipoDeCancha,
} from '../../../compartido/dominio/tipo-de-cancha';
import type { AdelantoRepository } from '../../adelanto/api-adelanto';
import type { DatosPublicosDelLocalUseCase } from '../../datos-del-local/api-datos-del-local';
import type {
  RangoDeCancelacion,
  ReglaDeCancelacionRepository,
} from '../../cancelacion/api-cancelacion';
import {
  DIAS_DE_LA_SEMANA,
  type DiaDeLaSemana,
  type HorarioRepository,
  type HorarioSemanal,
} from '../../horario/api-horario';
import type { TarifaRepository } from '../../tarifas/api-tarifas';
import type {
  AdicionalDelClub,
  CanchaDelClub,
  CatalogoDelClub,
} from './catalogo-del-club.port';

export interface TarifaDelClub {
  tipo: TipoDeCancha;
  precioDia: string;
  precioNoche: string;
  duracionDelTurnoHoras: number;
}

export interface DiaDelClub {
  dia: DiaDeLaSemana;
  abre: string;
  cierra: string;
  inicioDeLaNoche: string;
}

/** Lo que cualquiera puede saber del club. Lo que no se guardó viene vacío: no se inventa. */
export interface ClubPublico {
  canchas: CanchaDelClub[];
  tarifas: TarifaDelClub[];
  /** Solo los días que abre. */
  horario: { dias: DiaDelClub[] } | null;
  adelanto: number | null;
  /** Rangos de la regla vigente, de más a menos anticipación. */
  cancelacion: RangoDeCancelacion[] | null;
  adicionales: AdicionalDelClub[];
  /** Identidad del local (razón social, RUC, dirección, teléfonos y correo); nula si no se guardó. */
  local: DatosDelLocalPublicos | null;
}

/** Los datos del local tal como se muestran al público. */
export interface DatosDelLocalPublicos {
  razonSocial: string;
  ruc: string;
  direccion: string;
  celular: string | null;
  fijo: string | null;
  correo: string;
  /** Días y horas en que se atienden y responden los reclamos. */
  horarioDeOficina: { dias: string[]; abre: string; cierra: string };
}

export interface DependenciasDelClub {
  tarifas: Pick<TarifaRepository, 'vigente'>;
  horarios: Pick<HorarioRepository, 'vigente'>;
  adelantos: Pick<AdelantoRepository, 'vigente'>;
  reglas: Pick<ReglaDeCancelacionRepository, 'vigente'>;
  catalogo: CatalogoDelClub;
  local: Pick<DatosPublicosDelLocalUseCase, 'vigentes'>;
}

function diasQueAbre(horario: HorarioSemanal): DiaDelClub[] {
  return DIAS_DE_LA_SEMANA.flatMap((dia) => {
    const delDia = horario.del(dia);
    if (!delDia) return [];
    return [
      {
        dia,
        abre: delDia.abre.texto,
        cierra: delDia.cierra.texto,
        inicioDeLaNoche: horario.inicioDeLaNocheDel(dia).texto,
      },
    ];
  });
}

/** Canchas, precios, horario, adelanto, regla de cancelación y adicionales, para la portada y las páginas legales. */
export class ConsultarElClubUseCase {
  constructor(private readonly de: DependenciasDelClub) {}

  async ejecutar(): Promise<ClubPublico> {
    const [canchas, adicionales, horario, adelanto, regla, tarifas, local] =
      await Promise.all([
        this.de.catalogo.canchasOperativas(),
        this.de.catalogo.adicionalesActivos(),
        this.de.horarios.vigente(),
        this.de.adelantos.vigente(),
        this.de.reglas.vigente(),
        this.tarifasVigentes(),
        this.localVigente(),
      ]);
    return {
      canchas,
      tarifas,
      horario: horario ? { dias: diasQueAbre(horario.horario) } : null,
      adelanto: adelanto?.porcentaje.valor ?? null,
      cancelacion: regla ? [...regla.regla.rangos] : null,
      adicionales,
      local,
    };
  }

  private async localVigente(): Promise<DatosDelLocalPublicos | null> {
    const datos = await this.de.local.vigentes();
    if (!datos) return null;
    const { version: _version, ...publicos } = datos;
    return publicos;
  }

  private async tarifasVigentes(): Promise<TarifaDelClub[]> {
    const versiones = await Promise.all(
      TIPOS_DE_CANCHA.map((tipo) => this.de.tarifas.vigente(tipo)),
    );
    return versiones.flatMap((version) =>
      version
        ? [
            {
              tipo: version.tarifa.tipo,
              precioDia: version.tarifa.precioDia.enSoles(),
              precioNoche: version.tarifa.precioNoche.enSoles(),
              duracionDelTurnoHoras: version.tarifa.duracion.horas,
            },
          ]
        : [],
    );
  }
}
