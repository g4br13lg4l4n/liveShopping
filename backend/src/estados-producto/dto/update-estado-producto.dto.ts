import { PartialType } from '@nestjs/mapped-types';
import { CreateEstadoProductoDto } from './create-estado-producto.dto.js';

export class UpdateEstadoProductoDto extends PartialType(CreateEstadoProductoDto) {}
