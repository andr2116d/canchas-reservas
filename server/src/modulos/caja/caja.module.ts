import { Module } from '@nestjs/common';
import {
  CONFIGURACION,
  type Configuracion,
} from '../../compartido/infraestructura/configuracion/configuracion';
import { PostgresEscucha } from '../../compartido/infraestructura/tiempo-real/postgres-escucha';
import { SesionesModule } from '../sesiones/api-sesiones';
import { CajaService } from './aplicacion/caja.service';
import { PagosDigitalesService } from './aplicacion/pagos-digitales.service';
import { CANAL_DE_CORRECCIONES } from './dominio/aviso-de-correccion';
import {
  CajaDeAdministracionController,
  CajaDeRecepcionController,
} from './infraestructura/http/caja.controller';
import { PrismaCajaRepository } from './infraestructura/persistencia/prisma-caja.repository';
import {
  CajaGateway,
  ESCUCHA_DE_CORRECCIONES,
} from './infraestructura/tiempo-real/caja.gateway';

@Module({
  imports: [SesionesModule],
  controllers: [CajaDeAdministracionController, CajaDeRecepcionController],
  providers: [
    CajaService,
    PagosDigitalesService,
    PrismaCajaRepository,
    CajaGateway,
    {
      provide: ESCUCHA_DE_CORRECCIONES,
      useFactory: (configuracion: Configuracion) =>
        new PostgresEscucha(configuracion.urlBaseDeDatos, CANAL_DE_CORRECCIONES),
      inject: [CONFIGURACION],
    },
  ],
})
export class CajaModule {}
