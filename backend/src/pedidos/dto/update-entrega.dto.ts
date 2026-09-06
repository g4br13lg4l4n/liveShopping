import { IsOptional, IsEnum, IsString, IsNumber, Min, IsDateString, MaxLength } from 'class-validator';
import { TipoEntrega, EstadoEntrega } from '../enums/tipo-entrega.enum.js';

export class UpdateEntregaDto {
  @IsOptional()
  @IsEnum(TipoEntrega)
  tipoEntrega?: TipoEntrega;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  direccionEntrega?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  zonaEntrega?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  costoEnvio?: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  responsableEntrega?: string;

  @IsOptional()
  @IsDateString()
  fechaProgramada?: string;

  @IsOptional()
  @IsEnum(EstadoEntrega)
  estadoEntrega?: EstadoEntrega;
}
