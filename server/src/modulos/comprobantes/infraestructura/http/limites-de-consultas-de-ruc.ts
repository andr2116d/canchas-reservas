import {
  type Entorno,
  leerEntero,
} from '../../../../compartido/infraestructura/configuracion/configuracion';

/** Consultas de RUC por hora desde una IP; 30 si no se configura. */
export function leerLimiteDeConsultasDeRucPorIp(entorno: Entorno): number {
  return leerEntero(entorno, 'LIMITE_CONSULTAS_DE_RUC_POR_HORA', 30);
}

/** Consultas de RUC por día de todo el server; 300 si no se configura. Cuida el cupo del token. */
export function leerLimiteDiarioDeConsultasDeRuc(entorno: Entorno): number {
  return leerEntero(entorno, 'LIMITE_CONSULTAS_DE_RUC_POR_DIA', 300);
}
