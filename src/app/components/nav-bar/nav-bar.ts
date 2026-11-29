import { ViewportScroller } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideMenu, LucideX } from '@lucide/angular';
import { AuthService } from '../../services/auth-service/auth-service';

@Component({
  selector: 'app-nav-bar',
  imports: [RouterLink, LucideMenu, LucideX],
  templateUrl: './nav-bar.html',
  styleUrl: './nav-bar.css',
  host: { '(document:keydown.escape)': 'menuAbierto.set(false)' },
})
export class NavBar {
  isLogged = signal(false);
  auth= inject(AuthService);
  menuAbierto = signal(false);   // solo se usa en celular (menú hamburguesa)

  constructor() {
    // la barra es fixed: al bajar a /#contacto el título quedaría tapado, así que el scroll deja 72px arriba
    inject(ViewportScroller).setOffset([0, 72]);
  }
}
