import { Module } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../compartido/aplicacion/reloj.port';
import { leerUrlPublica } from '../../compartido/infraestructura/configuracion/url-publica';
import { EnviarCorreoUseCase } from '../correo/aplicacion/enviar-correo.use-case';
import { CorreoModule } from '../correo/correo.module';
import { SesionesModule } from '../sesiones/api-sesiones';
import { ElegirAvisosPorWhatsappUseCase } from './aplicacion/elegir-avisos-por-whatsapp.use-case';
import {
  PERMISO_DE_WHATSAPP,
  type PermisoDeWhatsapp,
} from './aplicacion/permiso-de-whatsapp.port';
import { AvisosPorWhatsappController } from './infraestructura/http/avisos-por-whatsapp.controller';
import { PrismaPermisoDeWhatsappAdapter } from './infraestructura/persistencia/prisma-permiso-de-whatsapp.adapter';
import { ContarHechosUseCase } from './aplicacion/contar-hechos.use-case';
import {
  ENVIADOR_DE_WHATSAPP,
  type EnviadorDeWhatsapp,
} from './aplicacion/enviador-de-whatsapp.port';
import {
  MENSAJES_AL_JUGADOR,
  type MensajesAlJugador,
} from './aplicacion/mensajes-al-jugador.port';
import { PrismaMensajesAlJugadorAdapter } from './infraestructura/persistencia/prisma-mensajes-al-jugador.adapter';
import { MensajesAlJugadorTarea } from './infraestructura/tareas/mensajes-al-jugador.tarea';
import { CloudApiDeMetaAdapter } from './infraestructura/whatsapp/cloud-api-de-meta';
import {
  ALMACEN_DE_LA_SESION_DE_WHATSAPP,
  type AlmacenDeLaSesion,
} from './infraestructura/whatsapp/baileys/almacen-de-la-sesion';
import { BaileysDeWhatsappAdapter } from './infraestructura/whatsapp/baileys/baileys-de-whatsapp.adapter';
import { ConexionDeBaileys } from './infraestructura/whatsapp/baileys/conexion-de-baileys';
import { PrismaAlmacenDeLaSesion } from './infraestructura/whatsapp/baileys/prisma-almacen-de-la-sesion';
import {
  leerConfiguracionDeWhatsapp,
  leerDestinoDePrueba,
  usaBaileys,
} from './infraestructura/whatsapp/configuracion-de-whatsapp';
import { RegistroDeWhatsappAdapter } from './infraestructura/whatsapp/registro-de-whatsapp';

/** Los avisos de cada reserva al jugador, por correo y por WhatsApp si lo aceptó. */
@Module({
  imports: [CorreoModule, SesionesModule],
  controllers: [AvisosPorWhatsappController],
  providers: [
    { provide: PERMISO_DE_WHATSAPP, useClass: PrismaPermisoDeWhatsappAdapter },
    {
      provide: ElegirAvisosPorWhatsappUseCase,
      useFactory: (permiso: PermisoDeWhatsapp, reloj: Reloj) =>
        new ElegirAvisosPorWhatsappUseCase(permiso, reloj),
      inject: [PERMISO_DE_WHATSAPP, RELOJ],
    },
    { provide: MENSAJES_AL_JUGADOR, useClass: PrismaMensajesAlJugadorAdapter },
    {
      provide: ALMACEN_DE_LA_SESION_DE_WHATSAPP,
      useClass: PrismaAlmacenDeLaSesion,
    },
    {
      provide: ConexionDeBaileys,
      useFactory: (almacen: AlmacenDeLaSesion) =>
        new ConexionDeBaileys(almacen),
      inject: [ALMACEN_DE_LA_SESION_DE_WHATSAPP],
    },
    {
      provide: ENVIADOR_DE_WHATSAPP,
      useFactory: (conexion: ConexionDeBaileys): EnviadorDeWhatsapp => {
        if (usaBaileys(process.env))
          return new BaileysDeWhatsappAdapter(
            conexion,
            leerUrlPublica(process.env),
          );
        const configuracion = leerConfiguracionDeWhatsapp(process.env);
        return configuracion
          ? new CloudApiDeMetaAdapter(configuracion)
          : new RegistroDeWhatsappAdapter();
      },
      inject: [ConexionDeBaileys],
    },
    {
      provide: ContarHechosUseCase,
      useFactory: (
        mensajes: MensajesAlJugador,
        correo: EnviarCorreoUseCase,
        whatsapp: EnviadorDeWhatsapp,
        reloj: Reloj,
      ) =>
        new ContarHechosUseCase({
          mensajes,
          correo,
          whatsapp,
          reloj,
          urlPublica: leerUrlPublica(process.env),
          destinoDePrueba: leerDestinoDePrueba(process.env),
        }),
      inject: [
        MENSAJES_AL_JUGADOR,
        EnviarCorreoUseCase,
        ENVIADOR_DE_WHATSAPP,
        RELOJ,
      ],
    },
    MensajesAlJugadorTarea,
  ],
  exports: [ConexionDeBaileys, ENVIADOR_DE_WHATSAPP, ContarHechosUseCase],
})
export class MensajesAlJugadorModule {}
