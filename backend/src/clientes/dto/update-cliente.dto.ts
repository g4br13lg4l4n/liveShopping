import { PartialType, OmitType } from '@nestjs/mapped-types';
import { CreateClienteDto } from './create-cliente.dto.js';

// La direccion ya no se edita junto con los datos basicos del cliente:
// zona/direccion/referenciasEntrega/lat/lng en CreateClienteDto solo
// sirven para sembrar la primera direccion al CREAR; para editar
// direcciones (agregar, cambiar la predeterminada, etc.) se usan los
// endpoints de /clientes/:id/direcciones.
export class UpdateClienteDto extends PartialType(
  OmitType(CreateClienteDto, ['zona', 'direccion', 'referenciasEntrega', 'lat', 'lng']),
) {}
