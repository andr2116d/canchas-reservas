import { IsBoolean, IsISO8601, Matches, ValidateIf } from 'class-validator';

const CON_ZONA = /T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

/** Opciones del cierre: otra hora real tras el fin o liberar turnos sin empezar («Se fueron antes»). */
export class FinalizacionDeReservaDto {
  @ValidateIf((_dto, valor) => valor !== undefined)
  @IsISO8601({ strict: true, strictSeparator: true }, { message: 'Indica el fin programado que se mostró.' })
  @Matches(CON_ZONA, { message: 'El fin programado debe incluir la zona horaria.' })
  finVisto?: string;

  @ValidateIf((_dto, valor) => valor !== undefined)
  @IsISO8601(
    { strict: true, strictSeparator: true },
    { message: 'Ingresa una fecha y hora válidas.' },
  )
  @Matches(CON_ZONA, {
    message: 'La hora real debe incluir la zona horaria.',
  })
  finReal?: string;

  @ValidateIf((_dto, valor) => valor !== undefined)
  @IsBoolean({ message: 'Indica si se liberan los turnos sin empezar.' })
  liberarTurnos?: boolean;

  @ValidateIf((_dto, valor) => valor !== undefined)
  @IsISO8601(
    { strict: true, strictSeparator: true },
    { message: 'Ingresa una fecha y hora válidas.' },
  )
  @Matches(CON_ZONA, {
    message: 'La hora de liberación debe incluir la zona horaria.',
  })
  liberarDesde?: string;
}
