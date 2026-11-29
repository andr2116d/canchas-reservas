import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { IsISO8601, Matches, ValidateIf } from 'class-validator';
import {
  RequerirPermiso,
  SesionDeLaSolicitud,
  type SesionValida,
} from '../../../sesiones/api-sesiones';
import { FinalizarTurnoUseCase } from '../../aplicacion/finalizar-turno.use-case';

class FinalizarTurnoDto {
  @ValidateIf((_dto, valor) => valor !== undefined)
  @IsISO8601(
    { strict: true, strictSeparator: true },
    { message: 'Ingresa una fecha y hora válidas.' },
  )
  @Matches(/T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/, {
    message: 'La hora real debe incluir la zona horaria.',
  })
  finReal?: string;
}

@Controller('recepcion/reservas/:codigo/finalizacion')
@RequerirPermiso('reservas:finalizar')
export class FinalizacionDeReservaController {
  constructor(private readonly finalizar: FinalizarTurnoUseCase) {}

  @Get()
  consultar(@Param('codigo') codigo: string) {
    return this.finalizar.consultar(codigo);
  }

  @Post()
  registrar(
    @Param('codigo') codigo: string,
    @Body() datos: FinalizarTurnoDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.finalizar.registrar(codigo, sesion.usuarioId, datos.finReal);
  }
}
