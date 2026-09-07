import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  LucideLayoutDashboard,
  LucideCirclePlus,
  LucideClipboardList,
  LucideWallet,
  LucideTruck,
  LucideUsers,
  LucidePackage,
  LucideRadio,
  LucideChartColumn,
  LucideLogOut,
} from '@lucide/angular';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    LucideLayoutDashboard,
    LucideCirclePlus,
    LucideClipboardList,
    LucideWallet,
    LucideTruck,
    LucideUsers,
    LucidePackage,
    LucideRadio,
    LucideChartColumn,
    LucideLogOut,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly usuario = this.authService.usuario;

  salir() {
    this.authService.logout().subscribe(() => this.router.navigateByUrl('/login'));
  }
}
