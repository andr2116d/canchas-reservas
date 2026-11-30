import { Inject, Injectable } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../../compartido/aplicacion/reloj.port';
import {
  calcularDashboard,
  type Indicador,
} from '../dominio/indicadores-del-dashboard';
import {
  periodoDelReporte,
  type Periodo,
} from '../dominio/periodo-del-reporte';
import { PrismaReportesRepository } from '../infraestructura/persistencia/prisma-reportes.repository';

@Injectable()
export class ConsultarDashboardUseCase {
  constructor(
    private readonly reportes: PrismaReportesRepository,
    @Inject(RELOJ) private readonly reloj: Reloj,
  ) {}

  async consultar(
    periodo: Periodo = 'hoy',
    indicador?: Indicador,
    mes?: string,
  ) {
    const { hoy, desde, hasta, inicio, antesDe } = periodoDelReporte(
      this.reloj.ahora(),
      periodo,
      mes,
    );
    const fuentes = await this.reportes.consultar(inicio, antesDe);
    return {
      periodo,
      hoy,
      desde,
      hasta,
      ...calcularDashboard(fuentes, indicador),
    };
  }
}
