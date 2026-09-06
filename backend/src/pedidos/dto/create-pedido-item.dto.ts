import { IsUUID, IsInt, IsNumber, Min } from 'class-validator';

export class CreatePedidoItemDto {
  @IsUUID()
  productoId!: string;

  @IsInt()
  @Min(1)
  cantidad!: number;

  @IsNumber()
  @Min(0)
  precioUnitarioVendido!: number;
}
