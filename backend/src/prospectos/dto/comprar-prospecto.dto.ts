import { IsString, IsOptional, IsInt, IsUUID, Min, MaxLength } from 'class-validator';

/** Datos que le faltan al prospecto para nacer como producto del catalogo. */
export class ComprarProspectoDto {
  @IsString()
  @MaxLength(60)
  sku!: string;

  @IsInt()
  @Min(0)
  stockDisponible!: number;

  @IsOptional() @IsUUID() categoriaId?: string;
  @IsOptional() @IsUUID() estadoId?: string;
  @IsOptional() @IsString() @MaxLength(80) temporada?: string;
}
