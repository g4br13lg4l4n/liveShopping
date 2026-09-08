import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Prospecto } from './entities/prospecto.entity.js';
import { CreateProspectoDto } from './dto/create-prospecto.dto.js';
import { UpdateProspectoDto } from './dto/update-prospecto.dto.js';
import { CambiarEstadoProspectoDto } from './dto/cambiar-estado-prospecto.dto.js';
import { ComprarProspectoDto } from './dto/comprar-prospecto.dto.js';
import { ImportarProspectosDto } from './dto/importar-prospectos.dto.js';
import { EstadoProspecto, TRANSICIONES_PROSPECTO } from './enums/estado-prospecto.enum.js';
import { FuenteProspecto } from './enums/fuente-prospecto.enum.js';
import { evaluarProspecto, type EvaluacionProspecto } from './prospecto.util.js';
import { ProductosService } from '../productos/productos.service.js';

export interface ResultadoImportacion {
  creados: number;
  actualizados: number;
  omitidos: number;
}

@Injectable()
export class ProspectosService {
  constructor(
    @InjectRepository(Prospecto)
    private readonly prospectosRepo: Repository<Prospecto>,
    private readonly productosService: ProductosService,
  ) {}

  /** La evaluacion financiera nunca se guarda: se recalcula al leer, igual
   * que el resto de los numeros derivados del sistema. */
  evaluar(prospecto: Prospecto): EvaluacionProspecto {
    return evaluarProspecto({
      precioPaquete: prospecto.precioPaquete !== null ? Number(prospecto.precioPaquete) : null,
      piezasPaquete: prospecto.piezasPaquete,
      empaque: Number(prospecto.empaque),
      envio: Number(prospecto.envio),
      comisionPct: Number(prospecto.comisionPct),
      mermaPct: Number(prospecto.mermaPct),
      margenObjetivoPct: Number(prospecto.margenObjetivoPct),
      precioMercado: prospecto.precioMercado !== null ? Number(prospecto.precioMercado) : null,
    });
  }

  async listar(filtros?: { estado?: EstadoProspecto; fuente?: FuenteProspecto }): Promise<Prospecto[]> {
    return this.prospectosRepo.find({
      where: {
        ...(filtros?.estado ? { estado: filtros.estado } : {}),
        ...(filtros?.fuente ? { fuente: filtros.fuente } : {}),
      },
      relations: { proveedor: true, producto: true },
      // Los que mas subieron primero: es la señal mas accionable.
      order: { creadoEn: 'DESC' },
    });
  }

  async obtenerPorId(id: string): Promise<Prospecto> {
    const prospecto = await this.prospectosRepo.findOne({
      where: { id },
      relations: { proveedor: true, producto: true },
    });
    if (!prospecto) throw new NotFoundException('Prospecto no encontrado');
    return prospecto;
  }

  private datosDesdeDto(dto: CreateProspectoDto | UpdateProspectoDto): Partial<Prospecto> {
    const num = (v: number | undefined) => (v !== undefined ? String(v) : undefined);
    return {
      ...(dto.nombre !== undefined ? { nombre: dto.nombre.trim() } : {}),
      ...(dto.marca !== undefined ? { marca: dto.marca?.trim() || null } : {}),
      ...(dto.gtin !== undefined ? { gtin: dto.gtin?.trim() || null } : {}),
      ...(dto.fotoUrl !== undefined ? { fotoUrl: dto.fotoUrl || null } : {}),
      ...(dto.notas !== undefined ? { notas: dto.notas?.trim() || null } : {}),
      ...(dto.fuente !== undefined ? { fuente: dto.fuente } : {}),
      ...(dto.fuenteDetalle !== undefined ? { fuenteDetalle: dto.fuenteDetalle?.trim() || null } : {}),
      ...(dto.disponibilidad !== undefined ? { disponibilidad: dto.disponibilidad?.trim() || null } : {}),
      ...(dto.rankingPopularidad !== undefined ? { rankingPopularidad: dto.rankingPopularidad } : {}),
      ...(dto.cambioRanking !== undefined ? { cambioRanking: dto.cambioRanking } : {}),
      ...(dto.fechaSenal !== undefined ? { fechaSenal: dto.fechaSenal } : {}),
      ...(dto.precioMercadoMin !== undefined ? { precioMercadoMin: num(dto.precioMercadoMin) } : {}),
      ...(dto.precioMercadoMax !== undefined ? { precioMercadoMax: num(dto.precioMercadoMax) } : {}),
      ...(dto.precioMercado !== undefined ? { precioMercado: num(dto.precioMercado) } : {}),
      ...(dto.proveedorId !== undefined ? { proveedorId: dto.proveedorId ?? null } : {}),
      ...(dto.urlCompra !== undefined ? { urlCompra: dto.urlCompra || null } : {}),
      ...(dto.precioPaquete !== undefined ? { precioPaquete: num(dto.precioPaquete) } : {}),
      ...(dto.piezasPaquete !== undefined ? { piezasPaquete: dto.piezasPaquete } : {}),
      ...(dto.empaque !== undefined ? { empaque: num(dto.empaque) } : {}),
      ...(dto.envio !== undefined ? { envio: num(dto.envio) } : {}),
      ...(dto.comisionPct !== undefined ? { comisionPct: num(dto.comisionPct) } : {}),
      ...(dto.mermaPct !== undefined ? { mermaPct: num(dto.mermaPct) } : {}),
      ...(dto.margenObjetivoPct !== undefined ? { margenObjetivoPct: num(dto.margenObjetivoPct) } : {}),
      ...(dto.motivoDecision !== undefined ? { motivoDecision: dto.motivoDecision?.trim() || null } : {}),
    } as Partial<Prospecto>;
  }

  async crear(dto: CreateProspectoDto): Promise<Prospecto> {
    const datos = this.datosDesdeDto(dto);
    // Si no se dio un precio de referencia pero si el intervalo, se toma
    // el minimo: es el precio con el que hay que competir.
    if (datos.precioMercado === undefined && datos.precioMercadoMin !== undefined) {
      datos.precioMercado = datos.precioMercadoMin;
    }
    const prospecto = this.prospectosRepo.create(datos);
    return this.prospectosRepo.save(prospecto);
  }

  async actualizar(id: string, dto: UpdateProspectoDto): Promise<Prospecto> {
    const prospecto = await this.prospectosRepo.findOne({ where: { id } });
    if (!prospecto) throw new NotFoundException('Prospecto no encontrado');
    if (prospecto.estado === EstadoProspecto.COMPRADO) {
      throw new BadRequestException(
        'Este prospecto ya se compro y vive como producto del catalogo; editalo desde Productos',
      );
    }
    Object.assign(prospecto, this.datosDesdeDto(dto));
    await this.prospectosRepo.save(prospecto);
    return this.obtenerPorId(id);
  }

  async cambiarEstado(id: string, dto: CambiarEstadoProspectoDto): Promise<Prospecto> {
    const prospecto = await this.prospectosRepo.findOne({ where: { id } });
    if (!prospecto) throw new NotFoundException('Prospecto no encontrado');

    const permitidas = TRANSICIONES_PROSPECTO[prospecto.estado];
    if (!permitidas.includes(dto.estado)) {
      throw new BadRequestException(
        `No se puede pasar de "${prospecto.estado}" a "${dto.estado}". Desde aqui: ${permitidas.join(', ') || 'ninguna (estado final)'}`,
      );
    }
    // "Comprado" solo se alcanza por el endpoint de comprar, que ademas
    // crea el producto: llegar ahi sin producto dejaria el prospecto
    // mintiendo sobre lo que paso.
    if (dto.estado === EstadoProspecto.COMPRADO) {
      throw new BadRequestException(
        'Para marcarlo como comprado usa la accion de comprar, que ademas lo da de alta en Productos',
      );
    }

    prospecto.estado = dto.estado;
    if (dto.motivo) prospecto.motivoDecision = dto.motivo.trim();
    await this.prospectosRepo.save(prospecto);
    return this.obtenerPorId(id);
  }

  /**
   * Convierte el prospecto en producto del catalogo: es el momento en que
   * la investigacion se vuelve inventario. El costo unitario sale del
   * paquete (precio / piezas) para no tener que dividir a mano.
   */
  async comprar(id: string, dto: ComprarProspectoDto): Promise<Prospecto> {
    const prospecto = await this.prospectosRepo.findOne({ where: { id } });
    if (!prospecto) throw new NotFoundException('Prospecto no encontrado');
    if (prospecto.estado === EstadoProspecto.COMPRADO) {
      throw new ConflictException('Este prospecto ya se compro');
    }
    if (!TRANSICIONES_PROSPECTO[prospecto.estado].includes(EstadoProspecto.COMPRADO)) {
      throw new BadRequestException(
        `Un prospecto en "${prospecto.estado}" no se puede comprar todavia; primero aprobalo`,
      );
    }

    const evaluacion = this.evaluar(prospecto);
    if (evaluacion.costoUnitario === null) {
      throw new BadRequestException(
        'Falta capturar el precio del paquete para saber cuanto cuesta cada pieza',
      );
    }

    const producto = await this.productosService.crear({
      sku: dto.sku.trim(),
      nombre: prospecto.nombre,
      categoriaId: dto.categoriaId,
      estadoId: dto.estadoId,
      temporada: dto.temporada,
      costoUnitario: evaluacion.costoUnitario,
      empaque: Number(prospecto.empaque),
      envio: Number(prospecto.envio),
      comisionPct: Number(prospecto.comisionPct),
      mermaPct: Number(prospecto.mermaPct),
      margenObjetivoPct: Number(prospecto.margenObjetivoPct),
      stockDisponible: dto.stockDisponible,
      proveedorId: prospecto.proveedorId ?? undefined,
      fotoUrl: prospecto.fotoUrl ?? undefined,
    });

    prospecto.estado = EstadoProspecto.COMPRADO;
    prospecto.productoId = producto.id;
    await this.prospectosRepo.save(prospecto);
    return this.obtenerPorId(id);
  }

  /**
   * Importa una seleccion de un reporte externo. Si un producto ya se
   * habia importado de la misma fuente, se actualiza en vez de duplicar y
   * se calcula cuanto subio o bajo de posicion: asi, de la segunda
   * importacion en adelante, la tendencia es historia propia (el CSV de
   * Merchant Center no trae el cambio de ranking que su web si enseña).
   *
   * Los prospectos ya comprados o descartados no se tocan: su decision ya
   * se tomo y reimportar el reporte no debe revivirlos.
   */
  async importar(dto: ImportarProspectosDto): Promise<ResultadoImportacion> {
    let creados = 0;
    let actualizados = 0;
    let omitidos = 0;

    for (const fila of dto.filas) {
      const nombre = fila.nombre.trim();
      if (!nombre) {
        omitidos++;
        continue;
      }

      const existente = await this.prospectosRepo
        .createQueryBuilder('p')
        .where('p.fuente = :fuente', { fuente: dto.fuente })
        .andWhere('lower(p.nombre) = lower(:nombre)', { nombre })
        .getOne();

      if (existente) {
        if (
          existente.estado === EstadoProspecto.COMPRADO ||
          existente.estado === EstadoProspecto.DESCARTADO
        ) {
          omitidos++;
          continue;
        }

        if (fila.rankingPopularidad !== undefined && existente.rankingPopularidad !== null) {
          existente.rankingAnterior = existente.rankingPopularidad;
          // Positivo = subio posiciones (1001 -> 344 son +657).
          existente.cambioRanking = existente.rankingPopularidad - fila.rankingPopularidad;
        }
        if (fila.rankingPopularidad !== undefined) existente.rankingPopularidad = fila.rankingPopularidad;
        if (fila.precioMercadoMin !== undefined) existente.precioMercadoMin = String(fila.precioMercadoMin);
        if (fila.precioMercadoMax !== undefined) existente.precioMercadoMax = String(fila.precioMercadoMax);
        if (fila.disponibilidad !== undefined) existente.disponibilidad = fila.disponibilidad;
        if (dto.fuenteDetalle) existente.fuenteDetalle = dto.fuenteDetalle;
        if (dto.fechaSenal) existente.fechaSenal = dto.fechaSenal;
        await this.prospectosRepo.save(existente);
        actualizados++;
        continue;
      }

      const nuevo = this.prospectosRepo.create({
        nombre,
        marca: fila.marca?.trim() || null,
        gtin: fila.gtin?.trim() || null,
        disponibilidad: fila.disponibilidad?.trim() || null,
        fuente: dto.fuente,
        fuenteDetalle: dto.fuenteDetalle ?? null,
        fechaSenal: dto.fechaSenal ?? null,
        rankingPopularidad: fila.rankingPopularidad ?? null,
        precioMercadoMin: fila.precioMercadoMin !== undefined ? String(fila.precioMercadoMin) : null,
        precioMercadoMax: fila.precioMercadoMax !== undefined ? String(fila.precioMercadoMax) : null,
        // Criterio conservador: se compite contra el precio mas bajo del intervalo.
        precioMercado: fila.precioMercadoMin !== undefined ? String(fila.precioMercadoMin) : null,
      });
      await this.prospectosRepo.save(nuevo);
      creados++;
    }

    return { creados, actualizados, omitidos };
  }

  async eliminar(id: string): Promise<void> {
    const prospecto = await this.obtenerPorId(id);
    await this.prospectosRepo.remove(prospecto);
  }
}
