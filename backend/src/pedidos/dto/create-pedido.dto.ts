import {
  IsUUID,
  IsOptional,
  IsEnum,
  IsArray,
  ValidateNested,
  ArrayMinSize,
  IsNumber,
  Min,
  IsString,
  IsDateString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CreatePedidoItemDto } from './create-pedido-item.dto.js';
import { CreateClienteDto } from '../../clientes/dto/create-cliente.dto.js';
import { CanalVenta } from '../enums/canal-venta.enum.js';
import { TipoEntrega } from '../enums/tipo-entrega.enum.js';

export class CreatePedidoDto {
  // O bien un cliente ya existente (clienteId)...
  @ValidateIf((o) => !o.cliente)
  @IsUUID()
  clienteId?: string;

  // ...o los datos para buscar/crear uno nuevo (autocompletado de clientes).
  @ValidateIf((o) => !o.clienteId)
  @ValidateNested()
  @Type(() => CreateClienteDto)
  cliente?: CreateClienteDto;

  @IsOptional()
  @IsUUID()
  liveId?: string;

  @IsEnum(CanalVenta)
  canal!: CanalVenta;

  @IsArray()
  @ArrayMinSize(1, { message: 'El pedido debe tener al menos un producto' })
  @ValidateNested({ each: true })
  @Type(() => CreatePedidoItemDto)
  items!: CreatePedidoItemDto[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  descuento?: number;

  @IsOptional()
  @IsEnum(TipoEntrega)
  tipoEntrega?: TipoEntrega;

  // Direccion guardada en el historial del cliente a la que se entrega
  // este pedido. Si se indica, su texto/lat/lng se usan como snapshot
  // salvo que direccionEntrega/zonaEntrega vengan escritos a mano abajo.
  @IsOptional()
  @IsUUID()
  direccionId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  direccionEntrega?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  zonaEntrega?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  costoEnvio?: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  responsableEntrega?: string;

  @IsOptional()
  @IsDateString()
  fechaProgramada?: string;

  @IsOptional()
  @IsString()
  notas?: string;
}
