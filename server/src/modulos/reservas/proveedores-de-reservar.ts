import type { Provider } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../compartido/aplicacion/reloj.port';
import {
  REGLA_DE_CANCELACION_REPOSITORY,
  type ReglaDeCancelacionRepository,
} from '../cancelacion/api-cancelacion';
import { ConsultarCanchasDelRangoUseCase } from '../disponibilidad/api-disponibilidad';
import { PlazoVigenteUseCase } from '../plazo-de-pago/api-plazo-de-pago';
import { TopeVigenteUseCase } from '../tope-de-turnos/api-tope-de-turnos';
import {
  AVISOS_DE_RESERVA,
  type AvisosDeReserva,
} from './aplicacion/avisos-de-reserva.port';
import {
  CATALOGO_DE_ADICIONALES,
  type CatalogoDeAdicionales,
} from './aplicacion/catalogo-de-adicionales.port';
import {
  GENERADOR_DE_CODIGO,
  type GeneradorDeCodigo,
} from './aplicacion/generador-de-codigo.port';
import {
  type DependenciasDeLaReserva,
  ReservarTurnoUseCase,
} from './aplicacion/reservar-turno.use-case';
import { ResumirReservaUseCase } from './aplicacion/resumir-reserva.use-case';
import { TITULARES, type Titulares } from './aplicacion/titulares.port';
import {
  TURNOS_DEL_LOCAL,
  type TurnosDelLocal,
} from './aplicacion/turnos-del-local.port';
import {
  RESERVA_REPOSITORY,
  type ReservaRepository,
} from './dominio/reserva.repository';

const LO_QUE_SE_OFRECE = Symbol('LO_QUE_SE_OFRECE');
const LO_QUE_SE_REVISA = Symbol('LO_QUE_SE_REVISA');
const REGISTRO = Symbol('REGISTRO_DE_RESERVAS');

/** Los turnos, la regla, el plazo y el material: lo que se muestra antes de separar. */
type LoQueSeOfrece = Pick<
  DependenciasDeLaReserva,
  'turnos' | 'reglas' | 'plazos' | 'catalogo'
>;
/** El tope de turnos de la web y las otras canchas que se sugieren si un turno se ocupó. */
type LoQueSeRevisa = Pick<DependenciasDeLaReserva, 'topes' | 'canchasDelRango'>;
/** Dónde se guarda, con qué código, a quién se avisa y con qué hora. */
type Registro = Pick<
  DependenciasDeLaReserva,
  'reservas' | 'codigos' | 'avisos' | 'reloj'
>;

const dependencias = (
  ofrece: LoQueSeOfrece,
  revisa: LoQueSeRevisa,
  registro: Registro,
  titulares: Titulares,
): DependenciasDeLaReserva => ({
  ...ofrece,
  ...revisa,
  ...registro,
  titulares,
});
const INYECTADAS = [LO_QUE_SE_OFRECE, LO_QUE_SE_REVISA, REGISTRO, TITULARES];

/** Resumir y separar turnos: lo que se ofrece y se revisa, dónde se guarda y los dos casos de uso. */
export const PROVEEDORES_DE_RESERVAR: Provider[] = [
  {
    provide: LO_QUE_SE_OFRECE,
    useFactory: (
      turnos: TurnosDelLocal,
      reglas: ReglaDeCancelacionRepository,
      plazos: PlazoVigenteUseCase,
      catalogo: CatalogoDeAdicionales,
    ): LoQueSeOfrece => ({ turnos, reglas, plazos, catalogo }),
    inject: [
      TURNOS_DEL_LOCAL,
      REGLA_DE_CANCELACION_REPOSITORY,
      PlazoVigenteUseCase,
      CATALOGO_DE_ADICIONALES,
    ],
  },
  {
    provide: LO_QUE_SE_REVISA,
    useFactory: (
      topes: TopeVigenteUseCase,
      canchasDelRango: ConsultarCanchasDelRangoUseCase,
    ): LoQueSeRevisa => ({ topes, canchasDelRango }),
    inject: [TopeVigenteUseCase, ConsultarCanchasDelRangoUseCase],
  },
  {
    provide: REGISTRO,
    useFactory: (
      reservas: ReservaRepository,
      codigos: GeneradorDeCodigo,
      avisos: AvisosDeReserva,
      reloj: Reloj,
    ): Registro => ({ reservas, codigos, avisos, reloj }),
    inject: [RESERVA_REPOSITORY, GENERADOR_DE_CODIGO, AVISOS_DE_RESERVA, RELOJ],
  },
  {
    provide: ResumirReservaUseCase,
    useFactory: (...deps: Parameters<typeof dependencias>) =>
      new ResumirReservaUseCase(dependencias(...deps)),
    inject: INYECTADAS,
  },
  {
    provide: ReservarTurnoUseCase,
    useFactory: (...deps: Parameters<typeof dependencias>) =>
      new ReservarTurnoUseCase(dependencias(...deps)),
    inject: INYECTADAS,
  },
];
