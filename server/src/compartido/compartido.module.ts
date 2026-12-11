import { Global, Module } from '@nestjs/common';
import { ALMACEN_DE_EVIDENCIAS } from './aplicacion/almacen-de-evidencias.port';
import { CIFRADOR } from './aplicacion/cifrador.port';
import { RELOJ } from './aplicacion/reloj.port';
import { AesGcmCifradorAdapter } from './infraestructura/cifrado/aes-gcm-cifrador.adapter';
import {
  CONFIGURACION,
  type Configuracion,
  leerConfiguracion,
} from './infraestructura/configuracion/configuracion';
import { leerConfiguracionDeEvidencias } from './infraestructura/evidencias/configuracion-de-evidencias';
import {
  crearClienteS3,
  S3AlmacenDeEvidenciasAdapter,
} from './infraestructura/evidencias/s3-almacen-de-evidencias.adapter';
import { PrismaService } from './infraestructura/prisma/prisma.service';
import { SistemaRelojAdapter } from './infraestructura/reloj/sistema-reloj.adapter';

/** Servicios técnicos que usan todas las features: configuración, base, cifrado, S3 y reloj. */
@Global()
@Module({
  providers: [
    {
      provide: CONFIGURACION,
      useFactory: () => leerConfiguracion(process.env),
    },
    {
      provide: CIFRADOR,
      useFactory: (configuracion: Configuracion) =>
        new AesGcmCifradorAdapter(
          configuracion.claveCifrado,
          configuracion.claveHash,
        ),
      inject: [CONFIGURACION],
    },
    {
      provide: ALMACEN_DE_EVIDENCIAS,
      useFactory: (configuracion: Configuracion) => {
        const s3Config = leerConfiguracionDeEvidencias(process.env);
        return new S3AlmacenDeEvidenciasAdapter(crearClienteS3(s3Config), {
          bucket: s3Config.bucket,
          claveCifrado: configuracion.claveCifrado,
          esLocal: s3Config.esLocal,
        });
      },
      inject: [CONFIGURACION],
    },
    { provide: RELOJ, useClass: SistemaRelojAdapter },
    PrismaService,
  ],
  exports: [
    CONFIGURACION,
    CIFRADOR,
    ALMACEN_DE_EVIDENCIAS,
    RELOJ,
    PrismaService,
  ],
})
export class CompartidoModule {}
