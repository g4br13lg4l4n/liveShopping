import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
  },
  {
    path: '',
    loadComponent: () => import('./features/shell/shell').then((m) => m.Shell),
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'resumen' },
      {
        path: 'resumen',
        loadComponent: () => import('./features/resumen/resumen').then((m) => m.Resumen),
      },
      {
        path: 'pedidos',
        loadComponent: () =>
          import('./features/pedidos/pedidos-list/pedidos-list').then((m) => m.PedidosList),
      },
      {
        path: 'pagos',
        loadComponent: () => import('./features/pagos/pagos').then((m) => m.Pagos),
      },
      {
        path: 'entregas',
        loadComponent: () => import('./features/entregas/entregas').then((m) => m.Entregas),
      },
      {
        path: 'productos',
        loadComponent: () =>
          import('./features/productos/productos-list/productos-list').then(
            (m) => m.ProductosList,
          ),
      },
      {
        path: 'clientes',
        loadComponent: () =>
          import('./features/clientes/clientes-list/clientes-list').then(
            (m) => m.ClientesList,
          ),
      },
      {
        path: 'categorias',
        loadComponent: () =>
          import('./features/categorias/categorias').then((m) => m.Categorias),
      },
      {
        path: 'estados-producto',
        loadComponent: () =>
          import('./features/estados-producto/estados-producto').then((m) => m.EstadosProducto),
      },
      {
        path: 'proveedores',
        loadComponent: () =>
          import('./features/proveedores/proveedores').then((m) => m.Proveedores),
      },
      {
        path: 'prospectos',
        loadComponent: () =>
          import('./features/prospectos/prospectos').then((m) => m.Prospectos),
      },
      {
        path: 'lives',
        loadComponent: () => import('./features/lives/lives').then((m) => m.Lives),
      },
      {
        path: 'reportes',
        loadComponent: () => import('./features/reportes/reportes').then((m) => m.Reportes),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
