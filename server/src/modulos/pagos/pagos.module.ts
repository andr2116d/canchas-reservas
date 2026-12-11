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
import { ReintentarDevolucionEnLineaUseCase } from './aplicacion/reintentar-devolucion-en-linea.use-case';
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
import { crearPasarelaDePagos } from './infraestructura/pasarela/crear-pasarela-de-pagos';
import { leerPagoConQr } from './infraestructura/pasarela/modo-de-la-pasarela';
import { PrismaCuentasDePagoAdapter } from './infraestructura/persistencia/prisma-cuentas-de-pago.adapter';
import { PrismaDevolucionesEnLineaAdapter } from './infraestructura/persistencia/prisma-devoluciones-en-linea.adapter';
import { CobrosSinRespuestaTarea } from './infraestructura/tareas/cobros-sin-respuesta.tarea';
import { PagoConQrController } from './infraestructura/http/pago-con-qr.controller';
import { QrEnCursoTarea } from './infraestructura/tareas/qr-en-curso.tarea';
import { PrismaOrdenesConQrAdapter } from './infraestructura/persistencia/prisma-ordenes-con-qr.adapter';
import {
  AvisosDeLaPasarelaController,
  CLAVE_DEL_AVISO,
} from './infraestructura/http/avisos-de-la-pasarela.controller';
import { leerClaveDelAviso } from './infraestructura/pasarela/culqi/evento-de-culqi';
import {
  ORDENES_CON_QR,
  type OrdenesConQr,
} from './aplicacion/ordenes-con-qr.port';
import { VerificarQrUseCase } from './aplicacion/verificar-qr.use-case';
import { ImagenDelQrUseCase } from './aplicacion/imagen-del-qr.use-case';
import { DevolucionesDeVencidasTarea } from './infraestructura/tareas/devoluciones-de-vencidas.tarea';

// Lo que comparten los casos de uso que cobran: así cada fábrica recibe pocas dependencias.
const PIEZAS_DEL_COBRO = Symbol('PIEZAS_DEL_COBRO');
const PAGO_CON_QR = Symbol('PAGO_CON_QR');
interface PiezasDelCobro {
  cuentas: CuentasDePago;
  ordenes: OrdenesConQr;
  pasarela: PasarelaDePagos;
  avisos: AvisosDePago;
}

/** El pago en línea de las reservas, con la pasarela que indica el entorno. */
@Module({
  imports: [SesionesModule, AvisosModule],
  controllers: [
    PagoDeReservaController,
    PagoConQrController,
    AvisosDeLaPasarelaController,
  ],
  providers: [
    { provide: CUENTAS_DE_PAGO, useClass: PrismaCuentasDePagoAdapter },
    { provide: ORDENES_CON_QR, useClass: PrismaOrdenesConQrAdapter },
    {
      provide: CLAVE_DEL_AVISO,
      useFactory: () => leerClaveDelAviso(process.env),
    },
    { provide: AVISOS_DE_PAGO, useClass: CampanaAvisosDePagoAdapter },
    {
      provide: PASARELA_DE_PAGOS,
      useFactory: () => crearPasarelaDePagos(process.env),
    },
    {
      provide: PAGO_CON_QR,
      useFactory: () => leerPagoConQr(process.env),
    },
    {
      provide: ConsultarPagoUseCase,
      useFactory: (
        cuentas: CuentasDePago,
        pasarela: PasarelaDePagos,
        ordenes: OrdenesConQr,
        pagoConQr: boolean,
      ) =>
        new ConsultarPagoUseCase({
          cuentas,
          pasarela,
          version: VERSION_LEGAL_DEL_REGISTRO,
          ordenes,
          pagoConQr,
        }),
      inject: [CUENTAS_DE_PAGO, PASARELA_DE_PAGOS, ORDENES_CON_QR, PAGO_CON_QR],
    },
    {
      provide: PIEZAS_DEL_COBRO,
      useFactory: (
        cuentas: CuentasDePago,
        ordenes: OrdenesConQr,
        pasarela: PasarelaDePagos,
        avisos: AvisosDePago,
      ): PiezasDelCobro => ({ cuentas, ordenes, pasarela, avisos }),
      inject: [
        CUENTAS_DE_PAGO,
        ORDENES_CON_QR,
        PASARELA_DE_PAGOS,
        AVISOS_DE_PAGO,
      ],
    },
    {
      provide: PagarReservaUseCase,
      useFactory: (piezas: PiezasDelCobro, reloj: Reloj, pagoConQr: boolean) =>
        new PagarReservaUseCase({
          ...piezas,
          reloj,
          version: VERSION_LEGAL_DEL_REGISTRO,
          pagoConQr,
        }),
      inject: [PIEZAS_DEL_COBRO, RELOJ, PAGO_CON_QR],
    },
    {
      provide: VerificarQrUseCase,
      useFactory: (piezas: PiezasDelCobro, reloj: Reloj) =>
        new VerificarQrUseCase({ ...piezas, reloj }),
      inject: [PIEZAS_DEL_COBRO, RELOJ],
    },
    {
      provide: ImagenDelQrUseCase,
      useFactory: (ordenes: OrdenesConQr, pasarela: PasarelaDePagos) =>
        new ImagenDelQrUseCase(ordenes, pasarela),
      inject: [ORDENES_CON_QR, PASARELA_DE_PAGOS],
    },
    QrEnCursoTarea,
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
    {
      provide: ReintentarDevolucionEnLineaUseCase,
      useFactory: (
        devoluciones: DevolucionesEnLinea,
        pasarela: PasarelaDePagos,
        avisos: AvisosDePago,
        reloj: Reloj,
      ) =>
        new ReintentarDevolucionEnLineaUseCase({
          devoluciones,
          pasarela,
          avisos,
          reloj,
        }),
      inject: [DEVOLUCIONES_EN_LINEA, PASARELA_DE_PAGOS, AVISOS_DE_PAGO, RELOJ],
    },
  ],
  exports: [ReintentarDevolucionEnLineaUseCase],
})
export class PagosModule {}
