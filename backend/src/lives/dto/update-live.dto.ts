import { IsOptional, IsString, IsArray, IsUUID, IsBoolean } from 'class-validator';

export class UpdateLiveDto {
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  productosMostrados?: string[];

  @IsOptional()
  @IsString()
  comentarios?: string;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
