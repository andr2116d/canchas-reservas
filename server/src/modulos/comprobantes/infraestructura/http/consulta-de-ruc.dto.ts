import { IsString, MaxLength } from 'class-validator';

/** Cuerpo de `POST /api/consultas-de-ruc` y `POST /api/reservas/:codigo/consulta-de-ruc`. */
export class ConsultaDeRucDto {
  @IsString({ message: 'Ingresa el RUC.' })
  @MaxLength(15, { message: 'El RUC tiene 11 dígitos.' })
  ruc!: string;
}
