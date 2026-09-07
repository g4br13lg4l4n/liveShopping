import {
  IsOptional,
  IsEnum,
  IsString,
  IsNumber,
  IsUUID,
  Min,
  Max,
  IsDateString,
  MaxLength,
} from 'class-validator';
import { TipoEntrega, EstadoEntrega } from '../enums/tipo-entrega.enum.js';

export class UpdateEntregaDto {
  @IsOptional()
  @IsEnum(TipoEntrega)
  tipoEntrega?: TipoEntrega;

  // Cambiar a otra direccion guardada del cliente: toma su texto/lat/lng
  // como nuevo snapshot (ver PedidosService.actualizarEntrega).
  @IsOptional()
  @IsUUID()
  direccionId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  direccionEntrega?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  zonaEntrega?: string;

  // Ajuste manual del pin en el mapa sin ligarlo a una direccion guardada.
  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latEntrega?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  lngEntrega?: number;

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
