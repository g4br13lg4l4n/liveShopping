import { IsString, IsOptional, IsUUID, IsBoolean, MaxLength } from 'class-validator';

export class CreateCategoriaDto {
  @IsString()
  @MaxLength(80)
  nombre!: string;

  /** Si se omite, la categoria se crea como categoria raiz (de primer nivel). */
  @IsOptional()
  @IsUUID()
  categoriaPadreId?: string;

  @IsOptional()
  @IsBoolean()
  activa?: boolean;
}
