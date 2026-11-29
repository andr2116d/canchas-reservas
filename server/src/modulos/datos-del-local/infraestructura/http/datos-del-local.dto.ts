import { IsOptional, IsString, MaxLength } from 'class-validator';
import type { EntradaDelLocal } from '../../dominio/datos-del-local';

const TEXTO = { message: 'Envía este dato como texto.' };
// Tope previo al dominio: nadie manda un texto enorme para gastar el servidor.
const TOPE = (maximo: number) =>
  MaxLength(maximo, { message: `No puede tener más de ${maximo} caracteres.` });

/** Cuerpo de `PUT /api/datos-del-local`; las reglas de cada dato las valida el dominio. */
export class DefinirDatosDelLocalDto implements EntradaDelLocal {
  @IsString(TEXTO) @TOPE(200) razonSocial: string;
  @IsString(TEXTO) @TOPE(20) ruc: string;
  @IsString(TEXTO) @TOPE(200) direccion: string;
  @IsString(TEXTO) @TOPE(40) distrito: string;
  @IsOptional() @IsString(TEXTO) @TOPE(20) celular: string = '';
  @IsOptional() @IsString(TEXTO) @TOPE(20) fijo: string = '';
  @IsString(TEXTO) @TOPE(300) correo: string;
}
