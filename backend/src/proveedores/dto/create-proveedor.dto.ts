import { IsString, IsOptional, IsBoolean, MaxLength } from 'class-validator';

export class CreateProveedorDto {
  @IsString()
  @MaxLength(120)
  nombre!: string;

  @IsOptional()
  @IsString()
  notas?: string;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
