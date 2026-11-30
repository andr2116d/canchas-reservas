import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  RequerirPermiso,
  SesionDeLaSolicitud,
  type SesionValida,
} from '../../../sesiones/api-sesiones';
import { ReglaInvalidaError } from '../../../../compartido/dominio/dominio.error';
import { CajaService } from '../../aplicacion/caja.service';
import {
  CerrarCajaDto,
  ConciliarCajaDto,
  FiltrosDeCajaDto,
  ReabrirCajaDto,
} from './caja.dto';

@Controller('recepcion/caja')
@RequerirPermiso('caja:cerrar-propia')
export class CajaDeRecepcionController {
  constructor(private readonly caja: CajaService) {}

  @Get()
  consultar(@SesionDeLaSolicitud() sesion: SesionValida) {
    return this.caja.consultar(sesion.usuarioId);
  }

  @Post('cierres')
  cerrar(
    @SesionDeLaSolicitud() sesion: SesionValida,
    @Body() datos: CerrarCajaDto,
  ) {
    return this.caja.cerrar(sesion.usuarioId, datos);
  }

  @Post('reaperturas/:id/correccion')
  corregir(
    @SesionDeLaSolicitud() sesion: SesionValida,
    @Param(
      'id',
      new ParseIntPipe({
        errorHttpStatusCode: 400,
        exceptionFactory: () =>
          new ReglaInvalidaError({ id: 'Elige una reapertura válida.' }),
      }),
    )
    id: number,
    @Body() datos: ConciliarCajaDto,
  ) {
    return this.caja.corregir(sesion.usuarioId, id, datos);
  }
}

@Controller('administracion/caja')
@RequerirPermiso('caja:administrar')
export class CajaDeAdministracionController {
  constructor(private readonly caja: CajaService) {}

  @Get('cierres')
  listar(@Query() filtros: FiltrosDeCajaDto) {
    return this.caja.listar(filtros);
  }

  @Post('cierres/:id/reaperturas')
  reabrir(
    @SesionDeLaSolicitud() sesion: SesionValida,
    @Param(
      'id',
      new ParseIntPipe({
        exceptionFactory: () =>
          new ReglaInvalidaError({ id: 'Elige un cierre válido.' }),
      }),
    )
    id: number,
    @Body() datos: ReabrirCajaDto,
  ) {
    return this.caja.reabrir(id, sesion.usuarioId, datos.motivo);
  }
}
