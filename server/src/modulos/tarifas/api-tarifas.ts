export {
  TARIFA_REPOSITORY,
  type TarifaRepository,
} from './dominio/tarifa.repository';
export { construirTarifa } from './aplicacion/construir-tarifa';
export type { Tarifa } from './dominio/tarifa';
export {
  turnosConPrecio,
  type TurnoConPrecio,
  type TurnosDeUnDia,
} from './aplicacion/turnos-con-precio';
export { TarifasModule } from './tarifas.module';
