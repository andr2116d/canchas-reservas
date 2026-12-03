import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { IsOptional, IsString } from 'class-validator';
import {
  RequerirPermiso,
  SesionDeLaSolicitud,
  type SesionValida,
} from '../../../sesiones/api-sesiones';
import { ClientesDeRecepcionUseCase } from '../../aplicacion/clientes-de-recepcion.use-case';
import { BuscarClienteDto } from './buscar-cliente.dto';
import { COMO_TEXTO, DatosPersonalesDto } from './datos-personales.dto';

class RegistrarClienteDto extends DatosPersonalesDto {
  @IsOptional()
  @IsString(COMO_TEXTO)
  correo?: string;

  @IsString({ message: 'Confirma que informaste el aviso de privacidad.' })
  versionDelAviso: string;
}

@Controller('recepcion/clientes')
@RequerirPermiso('reservas:gestionar-en-recepcion')
export class ClientesDeRecepcionController {
  constructor(private readonly clientes: ClientesDeRecepcionUseCase) {}

  @Post('buscar')
  @HttpCode(200)
  buscar(@Body() datos: BuscarClienteDto) {
    return this.clientes.buscar(datos);
  }

  @Post()
  registrar(
    @Body() datos: RegistrarClienteDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.clientes.registrar(datos, sesion.usuarioId);
  }
}
