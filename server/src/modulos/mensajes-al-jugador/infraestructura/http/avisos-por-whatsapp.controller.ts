import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Put,
  UnauthorizedException,
} from '@nestjs/common';
import {
  RequerirPermiso,
  SesionDeLaSolicitud,
  type SesionValida,
} from '../../../sesiones/api-sesiones';
import {
  ElegirAvisosPorWhatsappUseCase,
  type PermisoVisible,
} from '../../aplicacion/elegir-avisos-por-whatsapp.use-case';
import { ElegirAvisosPorWhatsappDto } from './avisos-por-whatsapp.dto';

/** El jugador ve y cambia si recibe por WhatsApp los avisos de sus reservas. */
@Controller('cuenta/avisos-por-whatsapp')
@RequerirPermiso('avisos:whatsapp')
export class AvisosPorWhatsappController {
  constructor(private readonly elegir: ElegirAvisosPorWhatsappUseCase) {}

  @Get()
  async consultar(
    @SesionDeLaSolicitud() sesion: SesionValida,
  ): Promise<PermisoVisible> {
    const permiso = await this.elegir.consultar(sesion.usuarioId);
    if (!permiso) throw new UnauthorizedException();
    return permiso;
  }

  @Put()
  @HttpCode(HttpStatus.NO_CONTENT)
  async guardar(
    @SesionDeLaSolicitud() sesion: SesionValida,
    @Body() { acepta }: ElegirAvisosPorWhatsappDto,
  ): Promise<void> {
    if (!(await this.elegir.elegir(sesion.usuarioId, acepta)))
      throw new UnauthorizedException();
  }
}
