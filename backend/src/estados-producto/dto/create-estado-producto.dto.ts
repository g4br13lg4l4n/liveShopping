import { IsString, IsOptional, IsBoolean, IsIn, MaxLength } from 'class-validator';
import { COLORES_ESTADO_PRODUCTO, type ColorEstadoProducto } from '../entities/estado-producto.entity.js';

export class CreateEstadoProductoDto {
  @IsString()
  @MaxLength(60)
  nombre!: string;

  @IsOptional()
  @IsIn(COLORES_ESTADO_PRODUCTO)
  color?: ColorEstadoProducto;

  @IsOptional()
  @IsBoolean()
  disponibleParaVenta?: boolean;

  @IsOptional()
  @IsBoolean()
  bloqueaVenta?: boolean;

  @IsOptional()
  @IsBoolean()
  esEstadoAgotado?: boolean;

  @IsOptional()
  @IsBoolean()
  predeterminado?: boolean;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
