import { Module } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../compartido/aplicacion/reloj.port';
import {
  CancelacionModule,
  REGLA_DE_CANCELACION_REPOSITORY,
  type ReglaDeCancelacionRepository,
} from '../cancelacion/api-cancelacion';
import { AvisosModule } from '../avisos/api-avisos';
import { DisponibilidadModule } from '../disponibilidad/api-disponibilidad';
import {
  PlazoDePagoModule,
  PlazoVigenteUseCase,
} from '../plazo-de-pago/api-plazo-de-pago';
import {
  AVISOS_DE_RESERVA,
  type AvisosDeReserva,
} from './aplicacion/avisos-de-reserva.port';
import {
  AGENDA_DEL_LOCAL,
  type AgendaDelLocal,
} from './aplicacion/agenda-del-local.port';
import {
  CATALOGO_DE_ADICIONALES,
  type CatalogoDeAdicionales,
} from './aplicacion/catalogo-de-adicionales.port';
import { ConsultarAgendaUseCase } from './aplicacion/consultar-agenda.use-case';
import { ConsultarMiReservaUseCase } from './aplicacion/consultar-mi-reserva.use-case';
import { FinalizarTurnoUseCase } from './aplicacion/finalizar-turno.use-case';
import {
  REGISTRO_DE_FINALIZACION,
  type RegistroDeFinalizacion,
} from './aplicacion/registro-de-finalizacion.port';
import { FinalizacionDeReservaController } from './infraestructura/http/finalizacion-de-reserva.controller';
import { PrismaFinalizacionDeReservaAdapter } from './infraestructura/persistencia/prisma-finalizacion-de-reserva.adapter';
import { ListarMisReservasUseCase } from './aplicacion/listar-mis-reservas.use-case';
import {
  RESERVAS_DEL_TITULAR,
  type ReservasDelTitular,
} from './aplicacion/reservas-del-titular.port';
import { PrismaReservasDelTitularAdapter } from './infraestructura/persistencia/prisma-reservas-del-titular.adapter';
import { ExpirarReservasVencidasUseCase } from './aplicacion/expirar-reservas-vencidas.use-case';
import {
  GENERADOR_DE_CODIGO,
  type GeneradorDeCodigo,
} from './aplicacion/generador-de-codigo.port';
import {
  PAGOS_DE_RESERVAS,
  type PagosDeReservas,
} from './aplicacion/pagos-de-reservas.port';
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
import { CampanaAvisosDeReservaAdapter } from './infraestructura/avisos/campana-avisos-de-reserva.adapter';
import { AgendaController } from './infraestructura/http/agenda.controller';
import { ReservasController } from './infraestructura/http/reservas.controller';
import { ReservasDeRecepcionController } from './infraestructura/http/reservas-de-recepcion.controller';
import { MapaTurnosDelLocalAdapter } from './infraestructura/mapa/mapa-turnos-del-local.adapter';
import { CryptoGeneradorDeCodigoAdapter } from './infraestructura/persistencia/crypto-generador-de-codigo.adapter';
import { PrismaAgendaDelLocalAdapter } from './infraestructura/persistencia/prisma-agenda-del-local.adapter';
import { PrismaCatalogoDeAdicionalesAdapter } from './infraestructura/persistencia/prisma-catalogo-de-adicionales.adapter';
import { PrismaReservaRepository } from './infraestructura/persistencia/prisma-reserva.repository';
import { PrismaTitularesAdapter } from './infraestructura/persistencia/prisma-titulares.adapter';
import { PrismaPagosDeReservasAdapter } from './infraestructura/persistencia/prisma-pagos-de-reservas.adapter';
import {
  CheckInDeReservaUseCase,
  REGISTRO_DE_CHECK_IN,
} from './aplicacion/check-in-de-reserva.use-case';
import { CheckInDeReservaController } from './infraestructura/http/check-in-de-reserva.controller';
import { MaterialDeReservaController } from './infraestructura/http/material-de-reserva.controller';
import { PrismaMaterialDeReservaAdapter } from './infraestructura/persistencia/prisma-material-de-reserva.adapter';
import { PrismaRegistroDeCheckInAdapter } from './infraestructura/persistencia/prisma-registro-de-check-in.adapter';
import {
  ENTREGA_DE_MATERIAL,
  EntregarMaterialUseCase,
} from './aplicacion/entregar-material.use-case';
import {
  AusenciaDeReservaUseCase,
  REGISTRO_DE_AUSENCIAS,
} from './aplicacion/ausencia-de-reserva.use-case';
import { AusenciaDeReservaController } from './infraestructura/http/ausencia-de-reserva.controller';
import { CancelacionDeReservaController } from './infraestructura/http/cancelacion-de-reserva.controller';
import { CancelacionEnRecepcionController } from './infraestructura/http/cancelacion-en-recepcion.controller';
import {
  CancelarEnRecepcionUseCase,
  PreverCancelacionEnRecepcionUseCase,
} from './aplicacion/cancelar-en-recepcion.use-case';
import { PrismaRegistroDeCancelacionesAdapter } from './infraestructura/persistencia/prisma-registro-de-cancelaciones.adapter';
import { CancelarMiReservaUseCase } from './aplicacion/cancelar-mi-reserva.use-case';
import { PreverCancelacionUseCase } from './aplicacion/prever-cancelacion.use-case';
import {
  REGISTRO_DE_CANCELACIONES,
  type RegistroDeCancelaciones,
} from './aplicacion/registro-de-cancelaciones.port';
import { CorreccionDeAusenciaController } from './infraestructura/http/correccion-de-ausencia.controller';
import { PrismaRegistroDeAusenciasAdapter } from './infraestructura/persistencia/prisma-registro-de-ausencias.adapter';
import { ReubicacionDeReservaController } from './infraestructura/http/reubicacion-de-reserva.controller';
import { PROVEEDORES_DE_REUBICACION } from './proveedores-de-reubicacion';
import { VencimientosDeReservasTarea } from './infraestructura/tareas/vencimientos-de-reservas.tarea';

const LO_QUE_SE_OFRECE = Symbol('LO_QUE_SE_OFRECE');
const REGISTRO = Symbol('REGISTRO_DE_RESERVAS');

/** El turno, la regla de cancelación, el plazo para pagar y el material: lo que se muestra antes de separar. */
type LoQueSeOfrece = Pick<
  DependenciasDeLaReserva,
  'turnos' | 'reglas' | 'plazos' | 'catalogo'
>;
/** Dónde se guarda, con qué código y a quién se avisa. */
type Registro = Pick<
  DependenciasDeLaReserva,
  'reservas' | 'codigos' | 'avisos'
>;

const dependencias = (
  ofrece: LoQueSeOfrece,
  registro: Registro,
  titulares: Titulares,
  reloj: Reloj,
): DependenciasDeLaReserva => ({ ...ofrece, ...registro, titulares, reloj });
const INYECTADAS = [LO_QUE_SE_OFRECE, REGISTRO, TITULARES, RELOJ];

/** Reservas: el jugador separa un turno y ve la suya, vencen solas y el personal ve la agenda. */
@Module({
  imports: [
    DisponibilidadModule,
    CancelacionModule,
    PlazoDePagoModule,
    AvisosModule,
  ],
  exports: [ListarMisReservasUseCase],
  controllers: [
    ReservasController,
    AgendaController,
    ReservasDeRecepcionController,
    CheckInDeReservaController,
    MaterialDeReservaController,
    FinalizacionDeReservaController,
    AusenciaDeReservaController,
    CorreccionDeAusenciaController,
    CancelacionDeReservaController,
    CancelacionEnRecepcionController,
    ReubicacionDeReservaController,
  ],
  providers: [
    {
      provide: FinalizarTurnoUseCase,
      useFactory: (registro: RegistroDeFinalizacion, reloj: Reloj) =>
        new FinalizarTurnoUseCase(registro, reloj),
      inject: [REGISTRO_DE_FINALIZACION, RELOJ],
    },
    {
      provide: REGISTRO_DE_FINALIZACION,
      useClass: PrismaFinalizacionDeReservaAdapter,
    },
    { provide: TURNOS_DEL_LOCAL, useClass: MapaTurnosDelLocalAdapter },
    {
      provide: CATALOGO_DE_ADICIONALES,
      useClass: PrismaCatalogoDeAdicionalesAdapter,
    },
    { provide: TITULARES, useClass: PrismaTitularesAdapter },
    { provide: RESERVA_REPOSITORY, useClass: PrismaReservaRepository },
    { provide: GENERADOR_DE_CODIGO, useClass: CryptoGeneradorDeCodigoAdapter },
    { provide: AVISOS_DE_RESERVA, useClass: CampanaAvisosDeReservaAdapter },
    { provide: AGENDA_DEL_LOCAL, useClass: PrismaAgendaDelLocalAdapter },
    { provide: PAGOS_DE_RESERVAS, useClass: PrismaPagosDeReservasAdapter },
    {
      provide: RESERVAS_DEL_TITULAR,
      useClass: PrismaReservasDelTitularAdapter,
    },
    { provide: REGISTRO_DE_CHECK_IN, useClass: PrismaRegistroDeCheckInAdapter },
    CheckInDeReservaUseCase,
    { provide: ENTREGA_DE_MATERIAL, useClass: PrismaMaterialDeReservaAdapter },
    EntregarMaterialUseCase,
    {
      provide: REGISTRO_DE_AUSENCIAS,
      useClass: PrismaRegistroDeAusenciasAdapter,
    },
    AusenciaDeReservaUseCase,
    ...PROVEEDORES_DE_REUBICACION,
    {
      provide: REGISTRO_DE_CANCELACIONES,
      useClass: PrismaRegistroDeCancelacionesAdapter,
    },
    {
      provide: PreverCancelacionUseCase,
      useFactory: (registro: RegistroDeCancelaciones, reloj: Reloj) =>
        new PreverCancelacionUseCase(registro, reloj),
      inject: [REGISTRO_DE_CANCELACIONES, RELOJ],
    },
    {
      provide: CancelarMiReservaUseCase,
      useFactory: (
        registro: RegistroDeCancelaciones,
        avisos: AvisosDeReserva,
        reloj: Reloj,
      ) => new CancelarMiReservaUseCase(registro, avisos, reloj),
      inject: [REGISTRO_DE_CANCELACIONES, AVISOS_DE_RESERVA, RELOJ],
    },
    {
      provide: PreverCancelacionEnRecepcionUseCase,
      useFactory: (registro: RegistroDeCancelaciones, reloj: Reloj) =>
        new PreverCancelacionEnRecepcionUseCase(registro, reloj),
      inject: [REGISTRO_DE_CANCELACIONES, RELOJ],
    },
    {
      provide: CancelarEnRecepcionUseCase,
      useFactory: (
        registro: RegistroDeCancelaciones,
        avisos: AvisosDeReserva,
        reloj: Reloj,
      ) => new CancelarEnRecepcionUseCase(registro, avisos, reloj),
      inject: [REGISTRO_DE_CANCELACIONES, AVISOS_DE_RESERVA, RELOJ],
    },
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
      provide: REGISTRO,
      useFactory: (
        reservas: ReservaRepository,
        codigos: GeneradorDeCodigo,
        avisos: AvisosDeReserva,
      ): Registro => ({ reservas, codigos, avisos }),
      inject: [RESERVA_REPOSITORY, GENERADOR_DE_CODIGO, AVISOS_DE_RESERVA],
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
    {
      provide: ConsultarMiReservaUseCase,
      useFactory: (reservas: ReservaRepository, reloj: Reloj) =>
        new ConsultarMiReservaUseCase(reservas, reloj),
      inject: [RESERVA_REPOSITORY, RELOJ],
    },
    {
      provide: ListarMisReservasUseCase,
      useFactory: (
        reservas: ReservasDelTitular,
        pagos: PagosDeReservas,
        reloj: Reloj,
      ) => new ListarMisReservasUseCase(reservas, pagos, reloj),
      inject: [RESERVAS_DEL_TITULAR, PAGOS_DE_RESERVAS, RELOJ],
    },
    {
      provide: ExpirarReservasVencidasUseCase,
      useFactory: (
        reservas: ReservaRepository,
        avisos: AvisosDeReserva,
        reloj: Reloj,
      ) => new ExpirarReservasVencidasUseCase(reservas, avisos, reloj),
      inject: [RESERVA_REPOSITORY, AVISOS_DE_RESERVA, RELOJ],
    },
    VencimientosDeReservasTarea,
    {
      provide: ConsultarAgendaUseCase,
      useFactory: (
        agenda: AgendaDelLocal,
        pagos: PagosDeReservas,
        reloj: Reloj,
      ) => new ConsultarAgendaUseCase(agenda, pagos, reloj),
      inject: [AGENDA_DEL_LOCAL, PAGOS_DE_RESERVAS, RELOJ],
    },
  ],
})
export class ReservasModule {}
