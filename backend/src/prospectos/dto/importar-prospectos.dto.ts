import {
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsNumber,
  IsInt,
  Min,
  ValidateNested,
  ArrayMinSize,
  ArrayMaxSize,
  MaxLength,
  IsDateString,
} from 'class-validator';
import { Type } from 'class-transformer';
import { FuenteProspecto } from '../enums/fuente-prospecto.enum.js';

export class FilaImportacionDto {
  @IsString()
  @MaxLength(300)
  nombre!: string;

  @IsOptional() @IsString() @MaxLength(120) marca?: string;
  @IsOptional() @IsString() @MaxLength(60) gtin?: string;
  @IsOptional() @IsString() @MaxLength(60) disponibilidad?: string;
  @IsOptional() @IsInt() @Min(1) rankingPopularidad?: number;
  @IsOptional() @IsNumber() @Min(0) precioMercadoMin?: number;
  @IsOptional() @IsNumber() @Min(0) precioMercadoMax?: number;
}

/**
 * Importacion de una seleccion del reporte de origen (ej. el CSV de
 * Merchant Center). Deliberadamente NO recibe el archivo completo: un
 * export de una sola categoria trae ~9,000 productos y volcarlos todos
 * convertiria el catalogo de prospectos en ruido. El filtrado ocurre
 * antes, en la pantalla.
 */
export class ImportarProspectosDto {
  @IsEnum(FuenteProspecto)
  fuente!: FuenteProspecto;

  @IsOptional() @IsString() @MaxLength(255) fuenteDetalle?: string;
  @IsOptional() @IsDateString() fechaSenal?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => FilaImportacionDto)
  filas!: FilaImportacionDto[];
}
