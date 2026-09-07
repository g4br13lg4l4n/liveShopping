import { IsString, IsOptional, IsNumber, Min, Max, MaxLength } from 'class-validator';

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
  notas?: string;

  // Estos campos no se guardan en Cliente: son un atajo para sembrar la
  // primera Direccion del historial al crear un cliente nuevo (ver
  // ClientesService.crear/buscarOCrear). Para editar direcciones despues
  // se usan los endpoints de /clientes/:id/direcciones.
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
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng?: number;
}
