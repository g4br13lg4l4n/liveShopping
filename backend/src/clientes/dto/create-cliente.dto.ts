import { IsString, IsOptional, MaxLength } from 'class-validator';

export class CreateClienteDto {
  @IsString()
  @MaxLength(150)
  nombre!: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  telefono?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  zona?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  direccion?: string;

  @IsOptional()
  @IsString()
  referenciasEntrega?: string;

  @IsOptional()
  @IsString()
  notas?: string;
}
