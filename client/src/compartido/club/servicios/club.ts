import type { Caracteristica } from "@/compartido/canchas/caracteristicas";
import type { TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";

export interface CanchaDelClub {
  id: number;
  nombre: string;
  tipo: TipoDeCancha;
  tieneIluminacion: boolean;
  caracteristicas: Caracteristica[];
  nota: string | null;
}

export interface TarifaDelClub {
  tipo: TipoDeCancha;
  precioDia: string;
  precioNoche: string;
  duracionDelTurnoHoras: number;
  /** Adelanto mínimo de un turno completo de día y de noche; nulo sin adelanto guardado. */
  adelantoDia: string | null;
  adelantoNoche: string | null;
  /** Algún turno del horario vigente empieza de día y termina de noche, y se cobra en proporción. */
  cruzaLaNoche: boolean;
}

export type DiaDeLaSemana = "LUNES" | "MARTES" | "MIERCOLES" | "JUEVES" | "VIERNES" | "SABADO" | "DOMINGO";

export interface DiaDelClub {
  dia: DiaDeLaSemana;
  abre: string;
  cierra: string;
  inicioDeLaNoche: string;
}

export interface RangoDeCancelacion {
  desdeHoras: number;
  porcentaje: number;
  ofreceCredito: boolean;
}

/** Días y horas en que se atienden y responden los reclamos. */
export interface HorarioDeOficina {
  dias: DiaDeLaSemana[];
  abre: string;
  cierra: string;
}

/** Identidad del local: razón social, RUC, dirección completa, teléfonos y correo. */
export interface DatosDelLocalPublicos {
  razonSocial: string;
  ruc: string;
  direccion: string;
  celular: string | null;
  fijo: string | null;
  correo: string;
  horarioDeOficina: HorarioDeOficina;
}

/** Lo que cualquiera puede saber del club. Lo que administración no guardó viene vacío. */
export interface ClubPublico {
  canchas: CanchaDelClub[];
  tarifas: TarifaDelClub[];
  horario: { dias: DiaDelClub[] } | null;
  adelanto: number | null;
  cancelacion: RangoDeCancelacion[] | null;
  adicionales: { nombre: string; descripcion: string | null; precio: string }[];
  /** Nula mientras administración no guarde los datos del local. */
  local: DatosDelLocalPublicos | null;
  /** Cuánto se retiene un turno separado para pagarlo; si administración no guardó otro, el de por defecto. */
  minutosParaPagar: number;
  /** Desde cuántos minutos antes del inicio hasta cuántos después se hace el check-in. */
  llegada: { minutosAntes: number; minutosDespues: number };
  /** Cuántos turnos seguidos puede tener una reserva hecha desde la web. */
  turnosPorReserva: number;
  /** Si el entorno permite pagar en línea con QR. */
  pagoConQr?: boolean;
}
