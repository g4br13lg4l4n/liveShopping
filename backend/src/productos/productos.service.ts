import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Producto } from './entities/producto.entity.js';
import { CreateProductoDto } from './dto/create-producto.dto.js';
import { UpdateProductoDto } from './dto/update-producto.dto.js';
import { calcularPrecioSugerido } from './pricing.util.js';
import { CategoriasService } from '../categorias/categorias.service.js';
import { EstadosProductoService } from '../estados-producto/estados-producto.service.js';

@Injectable()
export class ProductosService {
  constructor(
    @InjectRepository(Producto)
    private readonly productosRepo: Repository<Producto>,
    private readonly categoriasService: CategoriasService,
    private readonly estadosProductoService: EstadosProductoService,
  ) {}

  private calcularSugerido(datos: {
    costoUnitario: number;
    empaque: number;
    envio: number;
    comisionPct: number;
    descuentoEsperadoPct: number;
    mermaPct: number;
    margenObjetivoPct: number;
  }): number | null {
    return calcularPrecioSugerido(datos, datos.margenObjetivoPct);
  }

  async listar(filtros?: {
    estadoId?: string;
    categoriaId?: string;
    disponibleParaVenta?: boolean;
  }) {
    // Filtrar por una categoria raiz tambien incluye sus subcategorias, para
    // que el filtro sea util de verdad (ver CategoriasService.idsParaFiltro).
    const categoriaIds = filtros?.categoriaId
      ? await this.categoriasService.idsParaFiltro(filtros.categoriaId)
      : null;

    return this.productosRepo.find({
      where: {
        ...(filtros?.estadoId ? { estadoId: filtros.estadoId } : {}),
        ...(categoriaIds ? { categoriaId: In(categoriaIds) } : {}),
        // El armador de pedidos solo quiere productos vendibles, sin
        // conocer que estado especifico del catalogo significa eso.
        ...(filtros?.disponibleParaVenta ? { estado: { disponibleParaVenta: true } } : {}),
      },
      relations: { categoria: true, estado: true, proveedor: true },
      order: { creadoEn: 'DESC' },
    });
  }

  async obtenerPorId(id: string): Promise<Producto> {
    const producto = await this.productosRepo.findOne({
      where: { id },
      relations: { categoria: true, estado: true, proveedor: true },
    });
    if (!producto) throw new NotFoundException('Producto no encontrado');
    return producto;
  }

  async obtenerPorSku(sku: string): Promise<Producto | null> {
    return this.productosRepo.findOne({ where: { sku } });
  }

  async crear(dto: CreateProductoDto): Promise<Producto> {
    const existente = await this.obtenerPorSku(dto.sku);
    if (existente) {
      throw new ConflictException(`Ya existe un producto con el SKU ${dto.sku}`);
    }

    if (dto.categoriaId) {
      // Lanza NotFoundException si no existe: evita guardar un producto
      // apuntando a una categoria inexistente.
      await this.categoriasService.obtenerPorId(dto.categoriaId);
    }

    // Si no se indica estado, se usa el marcado como predeterminado en el
    // catalogo (antes: EstadoProducto.PRUEBA a secas).
    const estadoId = dto.estadoId
      ? (await this.estadosProductoService.obtenerPorId(dto.estadoId)).id
      : (await this.estadosProductoService.obtenerPredeterminado()).id;

    const empaque = dto.empaque ?? 0;
    const envio = dto.envio ?? 0;
    const comisionPct = dto.comisionPct ?? 0;
    const descuentoEsperadoPct = dto.descuentoEsperadoPct ?? 0;
    const mermaPct = dto.mermaPct ?? 0;
    const margenObjetivoPct = dto.margenObjetivoPct ?? 0.5;

    const precioSugerido = this.calcularSugerido({
      costoUnitario: dto.costoUnitario,
      empaque,
      envio,
      comisionPct,
      descuentoEsperadoPct,
      mermaPct,
      margenObjetivoPct,
    });

    const producto = this.productosRepo.create({
      ...dto,
      estadoId,
      empaque: String(empaque),
      envio: String(envio),
      comisionPct: String(comisionPct),
      descuentoEsperadoPct: String(descuentoEsperadoPct),
      mermaPct: String(mermaPct),
      margenObjetivoPct: String(margenObjetivoPct),
      costoUnitario: String(dto.costoUnitario),
      precioSugerido: precioSugerido !== null ? String(precioSugerido) : null,
    });

    return this.productosRepo.save(producto);
  }

  async actualizar(id: string, dto: UpdateProductoDto): Promise<Producto> {
    // Se carga SIN relaciones (a diferencia de obtenerPorId): `categoria` y
    // `estado` son relaciones ManyToOne que conviven con su propia columna
    // FK explicita (categoriaId/estadoId). Si aqui cargaramos esas
    // relaciones y mas abajo solo reasignaramos el *Id* plano via
    // Object.assign, TypeORM guarda al hacer save() el valor de la
    // relacion vieja que sigue en memoria, no el *Id* nuevo — el cambio de
    // categoria/estado se veia aplicado en la respuesta pero no quedaba
    // persistido. Al no cargar la relacion, TypeORM usa la columna plana.
    const producto = await this.productosRepo.findOne({ where: { id } });
    if (!producto) throw new NotFoundException('Producto no encontrado');

    if (dto.sku && dto.sku !== producto.sku) {
      const existente = await this.obtenerPorSku(dto.sku);
      if (existente) {
        throw new ConflictException(`Ya existe un producto con el SKU ${dto.sku}`);
      }
    }

    if (dto.categoriaId && dto.categoriaId !== producto.categoriaId) {
      await this.categoriasService.obtenerPorId(dto.categoriaId);
    }

    if (dto.estadoId && dto.estadoId !== producto.estadoId) {
      await this.estadosProductoService.obtenerPorId(dto.estadoId);
    }

    const costoUnitario = dto.costoUnitario ?? Number(producto.costoUnitario);
    const empaque = dto.empaque ?? Number(producto.empaque);
    const envio = dto.envio ?? Number(producto.envio);
    const comisionPct = dto.comisionPct ?? Number(producto.comisionPct);
    const descuentoEsperadoPct = dto.descuentoEsperadoPct ?? Number(producto.descuentoEsperadoPct);
    const mermaPct = dto.mermaPct ?? Number(producto.mermaPct);
    const margenObjetivoPct = dto.margenObjetivoPct ?? Number(producto.margenObjetivoPct);

    const precioSugerido = this.calcularSugerido({
      costoUnitario,
      empaque,
      envio,
      comisionPct,
      descuentoEsperadoPct,
      mermaPct,
      margenObjetivoPct,
    });

    Object.assign(producto, {
      ...dto,
      costoUnitario: String(costoUnitario),
      empaque: String(empaque),
      envio: String(envio),
      comisionPct: String(comisionPct),
      descuentoEsperadoPct: String(descuentoEsperadoPct),
      mermaPct: String(mermaPct),
      margenObjetivoPct: String(margenObjetivoPct),
      precioSugerido: precioSugerido !== null ? String(precioSugerido) : null,
    });

    await this.productosRepo.save(producto);
    // Se relee CON relaciones para devolver la respuesta ya hidratada
    // (categoria.nombre, estado.nombre, etc.), igual que el resto de los
    // metodos que exponen el producto completo al frontend.
    return this.obtenerPorId(id);
  }

  async eliminar(id: string): Promise<void> {
    const producto = await this.productosRepo.findOne({
      where: { id },
      relations: { items: true },
    });
    if (!producto) throw new NotFoundException('Producto no encontrado');

    if (producto.items && producto.items.length > 0) {
      throw new ConflictException(
        'Este producto ya tiene pedidos asociados; cambia su estado a uno que lo marque como no disponible en vez de borrarlo, para no perder el historial de ventas.',
      );
    }

    await this.productosRepo.remove(producto);
  }
}
