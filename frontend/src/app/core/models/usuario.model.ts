export type Rol = 'admin' | 'operador';

export interface Usuario {
  id: string;
  email: string;
  nombre: string;
  rol: Rol;
}
