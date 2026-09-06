import { IsEnum, IsDateString, IsOptional, IsArray, IsUUID } from 'class-validator';
import { PlataformaLive } from '../enums/plataforma-live.enum.js';

export class CreateLiveDto {
  @IsDateString()
  fecha!: string;

  @IsEnum(PlataformaLive)
  plataforma!: PlataformaLive;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  productosMostrados?: string[];
}
