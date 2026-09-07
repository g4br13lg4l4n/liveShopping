import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ProductosService } from './productos.service.js';
import { CreateProductoDto } from './dto/create-producto.dto.js';
import { UpdateProductoDto } from './dto/update-producto.dto.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { Rol } from '../common/enums/rol.enum.js';

@Controller('productos')
export class ProductosController {
  constructor(private readonly productosService: ProductosService) {}

  @Get()
  listar(
    @Query('estadoId') estadoId?: string,
    @Query('categoriaId') categoriaId?: string,
    // 'true' filtra solo productos cuyo estado tiene disponibleParaVenta
    // (lo usa el armador de pedidos, ver PedidosRegistro).
    @Query('disponibleParaVenta') disponibleParaVenta?: string,
  ) {
    return this.productosService.listar({
      estadoId,
      categoriaId,
      disponibleParaVenta: disponibleParaVenta === 'true' ? true : undefined,
    });
  }

  @Get(':id')
  obtener(@Param('id', ParseUUIDPipe) id: string) {
    return this.productosService.obtenerPorId(id);
  }

  @Post()
  crear(@Body() dto: CreateProductoDto) {
    return this.productosService.crear(dto);
  }

  @Patch(':id')
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateProductoDto) {
    return this.productosService.actualizar(id, dto);
  }

  // Borrar catalogo (no historial de ventas) se restringe a admin.
  @Roles(Rol.ADMIN)
  @Delete(':id')
  eliminar(@Param('id', ParseUUIDPipe) id: string) {
    return this.productosService.eliminar(id);
  }
}
