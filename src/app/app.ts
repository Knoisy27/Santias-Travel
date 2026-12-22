import { Component, signal, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { NavigationEnd, NavigationStart, Router, RouterOutlet } from '@angular/router';
import { SEOService } from './core/services/seo.service';
import { SessionManagerService } from './core/services/session-manager.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  protected readonly title = signal('Santias Travel');
  
  // Inyectar SessionManagerService para inicialización automática
  private sessionManager = inject(SessionManagerService);
  
  constructor() {
    const router = inject(Router);
    const seo = inject(SEOService);
    const titulo = inject(Title);
    const ruta = (url: string) => url.split(/[?#]/)[0];
    router.events.subscribe(evento => {
      // Antes de activar la página: cada componente puede poner después su propio título
      if (evento instanceof NavigationStart && ruta(evento.url) !== ruta(router.url)) {
        titulo.setTitle('Santias Travel - Agencia de Viajes en Colombia | Viajes Grupales e Individuales');
      }
      if (evento instanceof NavigationEnd) {
        seo.updateCanonicalUrl('https://santiastravel.com' + ruta(evento.urlAfterRedirects));
      }
    });
    // El SessionManagerService se inicializa automáticamente en su constructor
    // Detecta si hay sesión activa y comienza el monitoreo
  }
}
