import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';
import { ReglaInvalidaError } from '../../../../compartido/dominio/dominio.error';
import { leerId } from '../../../../compartido/dominio/id';
import {
  RequerirPermiso,
  SesionDeLaSolicitud,
  type SesionValida,
} from '../../../sesiones/api-sesiones';
import { EntregarMaterialUseCase } from '../../aplicacion/entregar-material.use-case';
import { CobroDto } from '../../../../compartido/infraestructura/http/cobro.dto';
import {
  RegistrarDevolucionDto,
  RegistrarEntregaDto,
} from './material-de-reserva.dto';

@Controller('recepcion/reservas/:codigo/material')
@RequerirPermiso('reservas:gestionar-en-recepcion')
export class MaterialDeReservaController {
  constructor(private readonly entregar: EntregarMaterialUseCase) {}

  @Get()
  consultar(@Param('codigo') codigo: string) {
    return this.entregar.consultar(codigo);
  }

  @Post('entregas')
  @HttpCode(200)
  registrarEntrega(
    @Param('codigo') codigo: string,
    @Body() { adicionalId, cantidadEntregada }: RegistrarEntregaDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.entregar.registrar(
      codigo,
      adicionalId,
      cantidadEntregada,
      sesion.usuarioId,
    );
  }

  @Delete('entregas/:adicionalId')
  quitarEntrega(
    @Param('codigo') codigo: string,
    @Param('adicionalId') adicionalId: string,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    const id = leerId(adicionalId);
    if (!id) {
      throw new ReglaInvalidaError({
        adicionalId: 'Elige un adicional válido.',
      });
    }
    return this.entregar.quitar(codigo, id, sesion.usuarioId);
  }

  @Post('devolucion')
  registrarDevolucion(
    @Param('codigo') codigo: string,
    @Body() datos: RegistrarDevolucionDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.entregar.devolver(codigo, datos, sesion.usuarioId);
  }

  @Post('cobro')
  registrarCobro(
    @Param('codigo') codigo: string,
    @Body() datos: CobroDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.entregar.cobrar(codigo, datos, sesion.usuarioId);
  }
}
