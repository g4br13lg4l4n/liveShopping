import { IsString, IsOptional, IsNumber, IsBoolean, Min, Max, MaxLength } from 'class-validator';

export class CreateDireccionDto {
  @IsOptional()
  @IsString()
  @MaxLength(60)
  etiqueta?: string;

  @IsString()
  @MaxLength(255)
  direccion!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  zona?: string;

  @IsOptional()
  @IsString()
  referenciasEntrega?: string;

  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng?: number;

  @IsOptional()
  @IsBoolean()
  predeterminada?: boolean;

  @IsOptional()
  @IsBoolean()
  activa?: boolean;
}
