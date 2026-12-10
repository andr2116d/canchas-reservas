export {
  REGLA_DE_CANCELACION_REPOSITORY,
  type ReglaDeCancelacionRepository,
} from './dominio/regla-de-cancelacion.repository';
export {
  type PlazoDeCancelacion,
  ReglaDeCancelacion,
  type RangoDeCancelacion,
} from './dominio/regla-de-cancelacion';
export {
  calcularCompensacion,
  type Compensacion,
  type FormaDeDevolucion,
} from './dominio/compensacion';
export {
  calcularCompensacionPorTurnos,
  repartirLoPagado,
  type CompensacionDelTurno,
  type CompensacionPorTurnos,
  type TurnoParaCompensar,
} from './dominio/compensacion-por-turnos';
export type { VersionDeLaRegla } from './dominio/regla-de-cancelacion.repository';
export { CancelacionModule } from './cancelacion.module';
