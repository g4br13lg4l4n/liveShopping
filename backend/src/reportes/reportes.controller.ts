import { Controller, Get, Query } from '@nestjs/common';
import { ReportesService } from './reportes.service.js';
import {
  ProductosGanadoresQueryDto,
  ReposicionSugeridaQueryDto,
  RangoFechasDto,
} from './dto/rango-fechas.dto.js';

@Controller('reportes')
export class ReportesController {
  constructor(private readonly reportesService: ReportesService) {}

  @Get('productos-ganadores')
  productosGanadores(@Query() query: ProductosGanadoresQueryDto) {
    return this.reportesService.productosGanadores(query.desde, query.hasta, query.limite);
  }

  @Get('reposicion-sugerida')
  reposicionSugerida(@Query() query: ReposicionSugeridaQueryDto) {
    return this.reportesService.reposicionSugerida(query.diasHistorial, query.diasCobertura);
  }

  @Get('desempeno-por-plataforma')
  desempenoPorPlataforma(@Query() query: RangoFechasDto) {
    return this.reportesService.desempenoPorPlataforma(query.desde, query.hasta);
  }
}
