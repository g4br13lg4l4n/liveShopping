import { IsEnum, IsNumber, IsOptional, IsString, IsUrl, IsDateString, Min, MaxLength } from 'class-validator';
import { MetodoPago } from '../enums/metodo-pago.enum.js';

export class CreatePagoDto {
  @IsEnum(MetodoPago)
  metodo!: MetodoPago;

  @IsNumber()
  @Min(0.01)
  monto!: number;

  @IsOptional()
  @IsUrl({}, { message: 'La evidencia debe ser una URL valida' })
  @MaxLength(500)
  evidenciaUrl?: string;

  @IsOptional()
  @IsDateString()
  fechaLimite?: string;

  @IsOptional()
  @IsString()
  notas?: string;
}
