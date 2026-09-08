import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { BreakpointObserver } from '@angular/cdk/layout';
import { map } from 'rxjs';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatListModule } from '@angular/material/list';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  LucideLayoutDashboard,
  LucideClipboardList,
  LucideWallet,
  LucideTruck,
  LucideUsers,
  LucidePackage,
  LucideTags,
  LucideFlag,
  LucideStore,
  LucideTrendingUp,
  LucideRadio,
  LucideChartColumn,
  LucideLogOut,
  LucideMenu,
  LucideSun,
  LucideMoon,
} from '@lucide/angular';
import { AuthService } from '../../core/services/auth.service';
import { ThemeService } from '../../core/services/theme.service';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatListModule,
    MatButtonModule,
    MatSlideToggleModule,
    MatTooltipModule,
    LucideLayoutDashboard,
    LucideClipboardList,
    LucideWallet,
    LucideTruck,
    LucideUsers,
    LucidePackage,
    LucideTags,
    LucideFlag,
  LucideStore,
  LucideTrendingUp,
    LucideRadio,
    LucideChartColumn,
    LucideLogOut,
    LucideMenu,
    LucideSun,
    LucideMoon,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly breakpointObserver = inject(BreakpointObserver);
  protected readonly themeService = inject(ThemeService);

  readonly usuario = this.authService.usuario;
  readonly menuAbierto = signal(false);

  readonly esMovil = toSignal(
    this.breakpointObserver.observe('(max-width: 840px)').pipe(map((r) => r.matches)),
    { initialValue: false },
  );

  salir() {
    this.authService.logout().subscribe(() => this.router.navigateByUrl('/login'));
  }
}
