import { Module } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../compartido/aplicacion/reloj.port';
import { AvisosModule } from '../avisos/api-avisos';
import { SesionesModule } from '../sesiones/api-sesiones';
import { VERSION_LEGAL_DEL_REGISTRO } from '../usuarios/api-usuarios';
import {
  AVISOS_DE_PAGO,
  type AvisosDePago,
} from './aplicacion/avisos-de-pago.port';
import { AutenticarPagoUseCase } from './aplicacion/autenticar-pago.use-case';
import { ConsultarPagoUseCase } from './aplicacion/consultar-pago.use-case';
import { DejarAutenticacionUseCase } from './aplicacion/dejar-autenticacion.use-case';
import {
  DEVOLUCIONES_EN_LINEA,
  type DevolucionesEnLinea,
} from './aplicacion/devoluciones-en-linea.port';
import { DevolverPagosDeVencidasUseCase } from './aplicacion/devolver-pagos-de-vencidas.use-case';
import {
  CUENTAS_DE_PAGO,
  type CuentasDePago,
} from './aplicacion/cuentas-de-pago.port';
import { PagarReservaUseCase } from './aplicacion/pagar-reserva.use-case';
import {
  PASARELA_DE_PAGOS,
  type PasarelaDePagos,
} from './aplicacion/pasarela-de-pagos.port';
import { ResolverCobrosSinRespuestaUseCase } from './aplicacion/resolver-cobros-sin-respuesta.use-case';
import { CampanaAvisosDePagoAdapter } from './infraestructura/avisos/campana-avisos-de-pago.adapter';
import { PagoDeReservaController } from './infraestructura/http/pago-de-reserva.controller';
import { DemostracionPasarelaDePagosAdapter } from './infraestructura/pasarela/demostracion-pasarela-de-pagos.adapter';
import { leerModoDeLaPasarela } from './infraestructura/pasarela/modo-de-la-pasarela';
import { PrismaCuentasDePagoAdapter } from './infraestructura/persistencia/prisma-cuentas-de-pago.adapter';
import { PrismaDevolucionesEnLineaAdapter } from './infraestructura/persistencia/prisma-devoluciones-en-linea.adapter';
import { CobrosSinRespuestaTarea } from './infraestructura/tareas/cobros-sin-respuesta.tarea';
import { DevolucionesDeVencidasTarea } from './infraestructura/tareas/devoluciones-de-vencidas.tarea';

/** El pago en línea de las reservas, con la pasarela que indica el entorno. */
@Module({
  imports: [SesionesModule, AvisosModule],
  controllers: [PagoDeReservaController],
  providers: [
    { provide: CUENTAS_DE_PAGO, useClass: PrismaCuentasDePagoAdapter },
    { provide: AVISOS_DE_PAGO, useClass: CampanaAvisosDePagoAdapter },
    {
      provide: PASARELA_DE_PAGOS,
      useFactory: () => {
        leerModoDeLaPasarela(process.env);
        return new DemostracionPasarelaDePagosAdapter();
      },
    },
    {
      provide: ConsultarPagoUseCase,
      useFactory: (cuentas: CuentasDePago, pasarela: PasarelaDePagos) =>
        new ConsultarPagoUseCase(cuentas, pasarela, VERSION_LEGAL_DEL_REGISTRO),
      inject: [CUENTAS_DE_PAGO, PASARELA_DE_PAGOS],
    },
    {
      provide: PagarReservaUseCase,
      useFactory: (
        cuentas: CuentasDePago,
        pasarela: PasarelaDePagos,
        avisos: AvisosDePago,
        reloj: Reloj,
      ) =>
        new PagarReservaUseCase({
          cuentas,
          pasarela,
          avisos,
          reloj,
          version: VERSION_LEGAL_DEL_REGISTRO,
        }),
      inject: [CUENTAS_DE_PAGO, PASARELA_DE_PAGOS, AVISOS_DE_PAGO, RELOJ],
    },
    {
      provide: AutenticarPagoUseCase,
      useFactory: (
        cuentas: CuentasDePago,
        pasarela: PasarelaDePagos,
        avisos: AvisosDePago,
        reloj: Reloj,
      ) => new AutenticarPagoUseCase({ cuentas, pasarela, avisos, reloj }),
      inject: [CUENTAS_DE_PAGO, PASARELA_DE_PAGOS, AVISOS_DE_PAGO, RELOJ],
    },
    {
      provide: DejarAutenticacionUseCase,
      useFactory: (
        cuentas: CuentasDePago,
        avisos: AvisosDePago,
        reloj: Reloj,
      ) => new DejarAutenticacionUseCase(cuentas, avisos, reloj),
      inject: [CUENTAS_DE_PAGO, AVISOS_DE_PAGO, RELOJ],
    },
    {
      provide: ResolverCobrosSinRespuestaUseCase,
      useFactory: (
        cuentas: CuentasDePago,
        pasarela: PasarelaDePagos,
        avisos: AvisosDePago,
        reloj: Reloj,
      ) =>
        new ResolverCobrosSinRespuestaUseCase(cuentas, pasarela, avisos, reloj),
      inject: [CUENTAS_DE_PAGO, PASARELA_DE_PAGOS, AVISOS_DE_PAGO, RELOJ],
    },
    CobrosSinRespuestaTarea,
    {
      provide: DEVOLUCIONES_EN_LINEA,
      useClass: PrismaDevolucionesEnLineaAdapter,
    },
    {
      provide: DevolverPagosDeVencidasUseCase,
      useFactory: (
        devoluciones: DevolucionesEnLinea,
        pasarela: PasarelaDePagos,
        avisos: AvisosDePago,
        reloj: Reloj,
      ) =>
        new DevolverPagosDeVencidasUseCase({
          devoluciones,
          pasarela,
          avisos,
          reloj,
        }),
      inject: [DEVOLUCIONES_EN_LINEA, PASARELA_DE_PAGOS, AVISOS_DE_PAGO, RELOJ],
    },
    DevolucionesDeVencidasTarea,
  ],
})
export class PagosModule {}
