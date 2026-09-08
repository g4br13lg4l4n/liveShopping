import {
  IsString,
  IsOptional,
  IsEnum,
  IsUUID,
  IsNumber,
  IsInt,
  Min,
  Max,
  IsUrl,
  IsDateString,
  MaxLength,
} from 'class-validator';
import { FuenteProspecto } from '../enums/fuente-prospecto.enum.js';

export class CreateProspectoDto {
  @IsString()
  @MaxLength(300)
  nombre!: string;

  @IsOptional() @IsString() @MaxLength(120) marca?: string;
  @IsOptional() @IsString() @MaxLength(60) gtin?: string;
  @IsOptional() @IsUrl() @MaxLength(500) fotoUrl?: string;
  @IsOptional() @IsString() notas?: string;

  @IsOptional() @IsEnum(FuenteProspecto) fuente?: FuenteProspecto;
  @IsOptional() @IsString() @MaxLength(255) fuenteDetalle?: string;
  @IsOptional() @IsString() @MaxLength(60) disponibilidad?: string;
  @IsOptional() @IsInt() @Min(1) rankingPopularidad?: number;
  /** Se puede capturar a mano copiando el "+657" que enseña Google en su
   * web (el CSV exportado no lo incluye). */
  @IsOptional() @IsInt() cambioRanking?: number;
  @IsOptional() @IsDateString() fechaSenal?: string;

  @IsOptional() @IsNumber() @Min(0) precioMercadoMin?: number;
  @IsOptional() @IsNumber() @Min(0) precioMercadoMax?: number;
  @IsOptional() @IsNumber() @Min(0) precioMercado?: number;

  @IsOptional() @IsUUID() proveedorId?: string;
  @IsOptional() @IsUrl() @MaxLength(500) urlCompra?: string;
  @IsOptional() @IsNumber() @Min(0) precioPaquete?: number;
  @IsOptional() @IsInt() @Min(1) piezasPaquete?: number;

  @IsOptional() @IsNumber() @Min(0) empaque?: number;
  @IsOptional() @IsNumber() @Min(0) envio?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(1) comisionPct?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(1) mermaPct?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(1) margenObjetivoPct?: number;

  @IsOptional() @IsString() motivoDecision?: string;
}
