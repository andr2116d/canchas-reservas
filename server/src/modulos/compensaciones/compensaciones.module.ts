import { Module } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../compartido/aplicacion/reloj.port';
import { AvisosModule } from '../avisos/api-avisos';
import { ComprobantesModule } from '../comprobantes/api-comprobantes';
import {
  ListarMisReservasUseCase,
  ReservasModule,
} from '../reservas/api-reservas';
import { SesionesModule } from '../sesiones/api-sesiones';
import {
  ClientesDeRecepcionUseCase,
  UsuariosModule,
} from '../usuarios/api-usuarios';
import {
  AfectadasPorEmergenciaUseCase,
  BuscarReservasDelClienteUseCase,
} from './aplicacion/cancelaciones-por-atender.use-case';
import {
  RESERVAS_AFECTADAS,
  type ReservasAfectadas,
} from './aplicacion/reservas-afectadas.port';
import { PrismaReservasAfectadasAdapter } from './infraestructura/persistencia/prisma-reservas-afectadas.adapter';
import {
  ConsultarCompensacionesUseCase,
  HabilitarCreditoUseCase,
  RegistrarDevolucionUseCase,
} from './aplicacion/atender-compensacion.use-case';
import {
  AVISOS_DE_COMPENSACION,
  type AvisosDeCompensacion,
} from './aplicacion/avisos-de-compensacion.port';
import { MiCreditoUseCase } from './aplicacion/mi-credito.use-case';
import {
  REGISTRO_DE_COMPENSACIONES,
  type RegistroDeCompensaciones,
} from './dominio/registro-de-compensaciones.repository';
import { CampanaAvisosDeCompensacionAdapter } from './infraestructura/avisos/campana-avisos-de-compensacion.adapter';
import {
  CancelacionesPorAtenderController,
  CompensacionesController,
  MiCreditoController,
} from './infraestructura/http/compensaciones.controller';
import { PrismaRegistroDeCompensacionesAdapter } from './infraestructura/persistencia/prisma-registro-de-compensaciones.adapter';

const ATENCIONES = [RegistrarDevolucionUseCase, HabilitarCreditoUseCase];

/** Lo que pasa después de cancelar: devolver el dinero o habilitar el crédito, y el crédito del jugador. */
@Module({
  imports: [
    SesionesModule,
    AvisosModule,
    UsuariosModule,
    ReservasModule,
    ComprobantesModule,
  ],
  controllers: [
    CompensacionesController,
    CancelacionesPorAtenderController,
    MiCreditoController,
  ],
  providers: [
    {
      provide: REGISTRO_DE_COMPENSACIONES,
      useClass: PrismaRegistroDeCompensacionesAdapter,
    },
    {
      provide: AVISOS_DE_COMPENSACION,
      useClass: CampanaAvisosDeCompensacionAdapter,
    },
    {
      provide: ConsultarCompensacionesUseCase,
      useFactory: (registro: RegistroDeCompensaciones, reloj: Reloj) =>
        new ConsultarCompensacionesUseCase(registro, reloj),
      inject: [REGISTRO_DE_COMPENSACIONES, RELOJ],
    },
    { provide: RESERVAS_AFECTADAS, useClass: PrismaReservasAfectadasAdapter },
    {
      provide: AfectadasPorEmergenciaUseCase,
      useFactory: (reservas: ReservasAfectadas, reloj: Reloj) =>
        new AfectadasPorEmergenciaUseCase(reservas, reloj),
      inject: [RESERVAS_AFECTADAS, RELOJ],
    },
    {
      provide: BuscarReservasDelClienteUseCase,
      useFactory: (
        clientes: ClientesDeRecepcionUseCase,
        reservas: ListarMisReservasUseCase,
      ) => new BuscarReservasDelClienteUseCase(clientes, reservas),
      inject: [ClientesDeRecepcionUseCase, ListarMisReservasUseCase],
    },
    {
      provide: MiCreditoUseCase,
      useFactory: (registro: RegistroDeCompensaciones) =>
        new MiCreditoUseCase(registro),
      inject: [REGISTRO_DE_COMPENSACIONES],
    },
    ...ATENCIONES.map((CasoDeUso) => ({
      provide: CasoDeUso,
      useFactory: (
        registro: RegistroDeCompensaciones,
        avisos: AvisosDeCompensacion,
        reloj: Reloj,
      ) => new CasoDeUso(registro, avisos, reloj),
      inject: [REGISTRO_DE_COMPENSACIONES, AVISOS_DE_COMPENSACION, RELOJ],
    })),
  ],
})
export class CompensacionesModule {}
