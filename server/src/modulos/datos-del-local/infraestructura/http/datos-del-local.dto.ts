import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDefined,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { VersionLeida } from '../../../../compartido/infraestructura/http/version-leida';
import type { PedidoDelLocal } from '../../aplicacion/definir-datos-del-local.use-case';

const TEXTO = { message: 'Envía este dato como texto.' };
// Tope previo al dominio: nadie manda un texto enorme para gastar el servidor.
const TOPE = (maximo: number) =>
  MaxLength(maximo, { message: `No puede tener más de ${maximo} caracteres.` });

/** Días y horas de oficina; que sean días reales y horas válidas lo valida el dominio. */
class HorarioDeOficinaDto {
  @IsArray({ message: 'Elige los días de atención.' })
  @ArrayMaxSize(7, { message: 'Elige como máximo los 7 días.' })
  @IsString({ each: true, ...TEXTO })
  @MaxLength(10, { each: true, message: 'Elige días de lunes a domingo.' })
  dias: string[];

  @IsString(TEXTO) @TOPE(5) abre: string;
  @IsString(TEXTO) @TOPE(5) cierra: string;
}

/** Cuerpo de `PUT /api/datos-del-local`; las reglas de cada dato las valida el dominio. */
export class DefinirDatosDelLocalDto implements PedidoDelLocal {
  @IsString(TEXTO) @TOPE(200) razonSocial: string;
  @IsString(TEXTO) @TOPE(20) ruc: string;
  @IsString(TEXTO) @TOPE(200) direccion: string;
  @IsString(TEXTO) @TOPE(40) distrito: string;
  @IsOptional() @IsString(TEXTO) @TOPE(20) celular: string = '';
  @IsOptional() @IsString(TEXTO) @TOPE(20) fijo: string = '';
  @IsString(TEXTO) @TOPE(300) correo: string;

  @IsDefined({ message: 'Indica el horario de oficina.' })
  @ValidateNested()
  @Type(() => HorarioDeOficinaDto)
  horarioDeOficina: HorarioDeOficinaDto;

  /** Vacía (null) si todavía no había datos guardados. */
  @VersionLeida()
  versionLeida: number | null;
}
