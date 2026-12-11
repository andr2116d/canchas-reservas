// Lo que otros módulos usan del mapa de turnos: la misma consulta que ve el jugador.
export { ConsultarDisponibilidadUseCase } from './aplicacion/consultar-disponibilidad.use-case';
export {
  type CanchaDelRango,
  type CanchasDelRango,
  ConsultarCanchasDelRangoUseCase,
} from './aplicacion/consultar-canchas-del-rango.use-case';
export type { EstadoDelTurno } from './dominio/estado-del-turno';
export { turnoContiguo, type TurnoContiguo } from './aplicacion/turno-contiguo';
export { DisponibilidadModule } from './disponibilidad.module';
export {
  type FechasConsultables,
  fechasConsultables,
} from './aplicacion/fechas-consultables';
