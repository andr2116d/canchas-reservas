import {
  TopeDeTurnosModule,
  TopeVigenteUseCase,
} from '../tope-de-turnos/api-tope-de-turnos';
import { Module } from '@nestjs/common';
import {
  ADELANTO_REPOSITORY,
  type AdelantoRepository,
  AdelantoModule,
  VentanaDeLlegadaUseCase,
} from '../adelanto/api-adelanto';
import {
  PlazoDePagoModule,
  PlazoVigenteUseCase,
} from '../plazo-de-pago/api-plazo-de-pago';
import {
  CancelacionModule,
  REGLA_DE_CANCELACION_REPOSITORY,
  type ReglaDeCancelacionRepository,
} from '../cancelacion/api-cancelacion';
import {
  HORARIO_REPOSITORY,
  type HorarioRepository,
  HorarioModule,
} from '../horario/api-horario';
import {
  TARIFA_REPOSITORY,
  type TarifaRepository,
  TarifasModule,
} from '../tarifas/api-tarifas';
import {
  CATALOGO_DEL_CLUB,
  type CatalogoDelClub,
} from './aplicacion/catalogo-del-club.port';
import {
  ConsultarElClubUseCase,
  type DependenciasDelClub,
} from './aplicacion/consultar-el-club.use-case';
import {
  DatosDelLocalModule,
  DatosPublicosDelLocalUseCase,
} from '../datos-del-local/api-datos-del-local';
import { ClubController } from './infraestructura/http/club.controller';
import { PrismaCatalogoDelClubAdapter } from './infraestructura/persistencia/prisma-catalogo-del-club.adapter';
import { leerPagoConQr } from '../pagos/api-pagos';

/** Reglas guardadas que definen precios y condiciones: tarifas, horario, adelanto y cancelación. */
type ReglasDelClub = Pick<
  DependenciasDelClub,
  'tarifas' | 'horarios' | 'adelantos' | 'reglas'
>;
const REGLAS_DEL_CLUB = Symbol('REGLAS_DEL_CLUB');

/** Lo que rige al separar un turno: el plazo para pagarlo y la ventana de llegada. */
type CondicionesDeReserva = Pick<
  DependenciasDelClub,
  'plazo' | 'llegada' | 'tope'
>;
const CONDICIONES_DE_RESERVA = Symbol('CONDICIONES_DE_RESERVA');

/** Información pública del club para la portada y las páginas legales. */
@Module({
  imports: [
    TarifasModule,
    HorarioModule,
    AdelantoModule,
    CancelacionModule,
    DatosDelLocalModule,
    PlazoDePagoModule,
    TopeDeTurnosModule,
  ],
  controllers: [ClubController],
  providers: [
    { provide: CATALOGO_DEL_CLUB, useClass: PrismaCatalogoDelClubAdapter },
    {
      provide: REGLAS_DEL_CLUB,
      useFactory: (
        tarifas: TarifaRepository,
        horarios: HorarioRepository,
        adelantos: AdelantoRepository,
        reglas: ReglaDeCancelacionRepository,
      ): ReglasDelClub => ({ tarifas, horarios, adelantos, reglas }),
      inject: [
        TARIFA_REPOSITORY,
        HORARIO_REPOSITORY,
        ADELANTO_REPOSITORY,
        REGLA_DE_CANCELACION_REPOSITORY,
      ],
    },
    {
      provide: CONDICIONES_DE_RESERVA,
      useFactory: (
        plazo: PlazoVigenteUseCase,
        llegada: VentanaDeLlegadaUseCase,
        tope: TopeVigenteUseCase,
      ): CondicionesDeReserva => ({ plazo, llegada, tope }),
      inject: [
        PlazoVigenteUseCase,
        VentanaDeLlegadaUseCase,
        TopeVigenteUseCase,
      ],
    },
    {
      provide: ConsultarElClubUseCase,
      useFactory: (
        reglas: ReglasDelClub,
        condiciones: CondicionesDeReserva,
        catalogo: CatalogoDelClub,
        local: DatosPublicosDelLocalUseCase,
      ) =>
        new ConsultarElClubUseCase({
          ...reglas,
          ...condiciones,
          catalogo,
          local,
          pagoConQr: leerPagoConQr(process.env),
        }),
      inject: [
        REGLAS_DEL_CLUB,
        CONDICIONES_DE_RESERVA,
        CATALOGO_DEL_CLUB,
        DatosPublicosDelLocalUseCase,
      ],
    },
  ],
})
export class ClubModule {}
