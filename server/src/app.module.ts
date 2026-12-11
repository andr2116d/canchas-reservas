import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import { leerLimiteGeneral } from './compartido/infraestructura/configuracion/configuracion';
import { CompartidoModule } from './compartido/compartido.module';
import { AdelantoModule } from './modulos/adelanto/adelanto.module';
import { PlazoDePagoModule } from './modulos/plazo-de-pago/plazo-de-pago.module';
import { TopeDeTurnosModule } from './modulos/tope-de-turnos/tope-de-turnos.module';
import { DatosDelLocalModule } from './modulos/datos-del-local/api-datos-del-local';
import { CancelacionModule } from './modulos/cancelacion/cancelacion.module';
import { AdicionalesModule } from './modulos/adicionales/adicionales.module';
import { AnunciosDelLocalModule } from './modulos/anuncios-del-local/anuncios-del-local.module';
import { AvisosModule } from './modulos/avisos/avisos.module';
import { CanchasModule } from './modulos/canchas/canchas.module';
import { CajaModule } from './modulos/caja/caja.module';
import { ClubModule } from './modulos/club/club.module';
import { CorreoModule } from './modulos/correo/correo.module';
import { DisponibilidadModule } from './modulos/disponibilidad/disponibilidad.module';
import { HistorialModule } from './modulos/historial/historial.module';
import { HorarioModule } from './modulos/horario/horario.module';
import { ReclamosModule } from './modulos/reclamos/reclamos.module';
import { ReportesModule } from './modulos/reportes/reportes.module';
import { ReservasModule } from './modulos/reservas/reservas.module';
import { SaludModule } from './modulos/salud/salud.module';
import { CompensacionesModule } from './modulos/compensaciones/compensaciones.module';
import { PagosModule } from './modulos/pagos/pagos.module';
import { ComprobantesModule } from './modulos/comprobantes/comprobantes.module';
import { EvidenciasDePagoModule } from './modulos/evidencias-de-pago/evidencias-de-pago.module';
import { MensajesAlJugadorModule } from './modulos/mensajes-al-jugador/mensajes-al-jugador.module';
import { TarifasModule } from './modulos/tarifas/tarifas.module';
import { VinculacionDeReservasModule } from './modulos/vinculacion-de-reservas/vinculacion-de-reservas.module';
import { UsuariosModule } from './modulos/usuarios/usuarios.module';

// Límite general por IP; las rutas sensibles fijan uno más estricto.
const LIMITE_GENERAL = {
  ttl: 60 * 1000,
  limit: () => leerLimiteGeneral(process.env),
};

// Contador por día de cada IP. Sin límite en la mayoría de las rutas: lo fija la que lo necesita,
// como el Libro de Reclamaciones.
const LIMITE_DIARIO = {
  name: 'diario',
  ttl: 24 * 60 * 60 * 1000,
  limit: Number.MAX_SAFE_INTEGER,
};

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([LIMITE_GENERAL, LIMITE_DIARIO]),
    ScheduleModule.forRoot(),
    CompartidoModule,
    CorreoModule,
    UsuariosModule,
    VinculacionDeReservasModule,
    HorarioModule,
    TarifasModule,
    CancelacionModule,
    AdelantoModule,
    PlazoDePagoModule,
    TopeDeTurnosModule,
    DatosDelLocalModule,
    CanchasModule,
    CajaModule,
    AdicionalesModule,
    HistorialModule,
    DisponibilidadModule,
    ClubModule,
    ReclamosModule,
    ReportesModule,
    AvisosModule,
    ReservasModule,
    CompensacionesModule,
    PagosModule,
    ComprobantesModule,
    EvidenciasDePagoModule,
    MensajesAlJugadorModule,
    AnunciosDelLocalModule,
    SaludModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
