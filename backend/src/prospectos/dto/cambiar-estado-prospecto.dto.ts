import { IsEnum, IsOptional, IsString } from 'class-validator';
import { EstadoProspecto } from '../enums/estado-prospecto.enum.js';

export class CambiarEstadoProspectoDto {
  @IsEnum(EstadoProspecto)
  estado!: EstadoProspecto;

  /** Por que se aprobo o descarto. Lo importante de un descarte es no
   * volver a evaluarlo desde cero dentro de tres meses. */
  @IsOptional()
  @IsString()
  motivo?: string;
}
