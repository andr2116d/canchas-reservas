import { Module } from '@nestjs/common';
import { ConsultarDashboardUseCase } from './aplicacion/consultar-dashboard.use-case';
import { ReportesController } from './infraestructura/http/reportes.controller';
import { PrismaReportesRepository } from './infraestructura/persistencia/prisma-reportes.repository';

@Module({
  controllers: [ReportesController],
  providers: [ConsultarDashboardUseCase, PrismaReportesRepository],
})
export class ReportesModule {}
