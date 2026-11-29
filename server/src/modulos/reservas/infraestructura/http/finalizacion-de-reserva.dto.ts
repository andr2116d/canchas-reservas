import { IsISO8601, Matches, ValidateIf } from 'class-validator';

/** La hora real de término, solo si se indica: con fecha, hora y zona horaria; `null` no vale. */
export class FinalizacionDeReservaDto {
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
