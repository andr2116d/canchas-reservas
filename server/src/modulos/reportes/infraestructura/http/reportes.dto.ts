import { IsIn, IsOptional, Matches, ValidateIf } from 'class-validator';
import {
  INDICADORES,
  type Indicador,
} from '../../dominio/indicadores-del-dashboard';
import {
  FORMATO_DE_MES,
  PERIODOS,
  type Periodo,
} from '../../dominio/periodo-del-reporte';

export class FiltroDeDashboardDto {
  @IsOptional()
  @IsIn(PERIODOS, { message: 'Elige hoy, semana o mes.' })
  periodo?: Periodo;

  @ValidateIf((filtro: FiltroDeDashboardDto) => filtro.periodo === 'mes')
  @IsOptional()
  @Matches(FORMATO_DE_MES, {
    message: 'Elige un mes válido en formato AAAA-MM.',
  })
  mes?: string;

  @IsOptional()
  @IsIn(INDICADORES, { message: 'Elige un indicador del dashboard.' })
  indicador?: Indicador;
}
