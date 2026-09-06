import { IsEnum, IsOptional, IsString } from 'class-validator';
import { EstadoPedido } from '../enums/estado-pedido.enum.js';

export class UpdateEstadoPedidoDto {
  @IsEnum(EstadoPedido)
  estado!: EstadoPedido;

  @IsOptional()
  @IsString()
  motivo?: string;
}
