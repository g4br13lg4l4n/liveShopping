import {
  IsString,
  IsOptional,
  IsNumber,
  IsInt,
  IsUUID,
  Min,
  Max,
  MaxLength,
  IsUrl,
} from 'class-validator';

export class CreateProductoDto {
  @IsString()
  @MaxLength(40)
  sku!: string;

  @IsString()
  @MaxLength(150)
  nombre!: string;

  // Referencia al catalogo de categorias (modulo `categorias`); puede ser
  // una categoria raiz o una subcategoria.
  @IsOptional()
  @IsUUID()
  categoriaId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  temporada?: string;

  @IsNumber()
  @Min(0)
  costoUnitario!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  empaque?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  envio?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  comisionPct?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  descuentoEsperadoPct?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  mermaPct?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  margenObjetivoPct?: number;

  @IsInt()
  @Min(0)
  stockDisponible!: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  proveedor?: string;

  @IsOptional()
  @IsUrl({}, { message: 'La foto debe ser una URL valida' })
  @MaxLength(500)
  fotoUrl?: string;

  // Referencia al catalogo de estados (modulo `estados-producto`). Si se
  // omite, ProductosService usa el estado marcado como predeterminado.
  @IsOptional()
  @IsUUID()
  estadoId?: string;
}
