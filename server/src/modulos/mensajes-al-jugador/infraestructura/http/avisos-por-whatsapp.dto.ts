import { IsBoolean } from 'class-validator';

export class ElegirAvisosPorWhatsappDto {
  @IsBoolean({ message: 'Indica si se aceptan los avisos por WhatsApp.' })
  acepta!: boolean;
}
