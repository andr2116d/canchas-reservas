import { Controller, Get, Query } from '@nestjs/common';
import { RequerirPermiso } from '../../../sesiones/api-sesiones';
import { ConsultarDashboardUseCase } from '../../aplicacion/consultar-dashboard.use-case';
import { FiltroDeDashboardDto } from './reportes.dto';

@Controller('administracion/reportes')
@RequerirPermiso('panel:administracion')
export class ReportesController {
  constructor(private readonly dashboard: ConsultarDashboardUseCase) {}

  @Get('dashboard')
  consultar(@Query() filtros: FiltroDeDashboardDto) {
    return this.dashboard.consultar(
      filtros.periodo,
      filtros.indicador,
      filtros.mes,
    );
  }
}
