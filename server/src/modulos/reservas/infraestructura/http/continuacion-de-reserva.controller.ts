import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  IsDefined,
  IsInt,
  IsISO8601,
  IsObject,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { MAXIMO_ID } from '../../../../compartido/dominio/id';
import { CobroDto } from '../../../../compartido/infraestructura/http/cobro.dto';
import {
  RequerirPermiso,
  SesionDeLaSolicitud,
  type SesionValida,
} from '../../../sesiones/api-sesiones';
import { ContinuarTurnoUseCase } from '../../aplicacion/continuar-turno.use-case';

const INSTANTE_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

class ContinuacionDeReservaDto {
  @IsInt({ message: 'Indica la cancha del turno mostrado.' })
  @Min(1, { message: 'Indica la cancha del turno mostrado.' })
  @Max(MAXIMO_ID, { message: 'Indica la cancha del turno mostrado.' })
  canchaId: number;

  @IsISO8601(
    { strict: true },
    { message: 'Indica el inicio del turno mostrado.' },
  )
  @Matches(INSTANTE_UTC, { message: 'Indica el inicio del turno mostrado.' })
  inicio: string;

  @IsISO8601({ strict: true }, { message: 'Indica el fin del turno mostrado.' })
  @Matches(INSTANTE_UTC, { message: 'Indica el fin del turno mostrado.' })
  fin: string;

  @Matches(/^\d{1,7}\.\d{2}$/, {
    message: 'Indica el precio del turno mostrado.',
  })
  precio: string;

  @IsDefined({ message: 'Registra el pago del siguiente turno.' })
  @IsObject({ message: 'Revisa los datos del cobro.' })
  @ValidateNested()
  @Type(() => CobroDto)
  cobro: CobroDto;
}

/** Recepción consulta y cobra un turno seguido de una reserva en juego. */
@Controller('recepcion/reservas/:codigo/continuacion')
@RequerirPermiso('reservas:gestionar-en-recepcion')
export class ContinuacionDeReservaController {
  constructor(private readonly continuar: ContinuarTurnoUseCase) {}

  @Get()
  consultar(@Param('codigo') codigo: string) {
    return this.continuar.consultar(codigo);
  }

  @Post()
  @HttpCode(200)
  confirmar(
    @Param('codigo') codigo: string,
    @Body() datos: ContinuacionDeReservaDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.continuar.confirmar(codigo, sesion.usuarioId, datos);
  }
}
