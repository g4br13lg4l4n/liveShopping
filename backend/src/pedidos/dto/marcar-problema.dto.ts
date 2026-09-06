import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class MarcarProblemaDto {
  @IsBoolean()
  problema!: boolean;

  @IsOptional()
  @IsString()
  problemaDetalle?: string;
}
