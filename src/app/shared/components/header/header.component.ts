import { Component, OnInit, effect, inject, signal } from '@angular/core';
import { CommonModule, TitleCasePipe } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { MaterialModule } from '../../material/material.module';
import { AgencyService } from '../../../core/services/agency.service';
import { AgencyInfo } from '../../../core/interfaces/agency.interface';
import { AuthService, User } from '../../../core/services/auth.service';
import { MockDataService } from '../../../core/services/mock-data.service';
import { APP_CONSTANTS } from '../../../core/constants/app.constants';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterModule, MaterialModule, TitleCasePipe],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss'
})
export class HeaderComponent implements OnInit {
  private agencyService = inject(AgencyService);
  private mockDataService = inject(MockDataService);
  private router = inject(Router);
  private authService = inject(AuthService);
  
  agencyInfo = signal<AgencyInfo | null>(null);
  isMenuOpen = signal(false);
  isUserMenuOpen = signal(false);
  
  // Con el menú móvil abierto, la página de fondo no se desplaza.
  private bloquearFondo = effect(() => {
    document.body.style.overflow = this.isMenuOpen() ? 'hidden' : '';
    document.body.classList.toggle('menu-abierto', this.isMenuOpen());
  });

  ngOnInit(): void {
    this.loadAgencyInfo();
  }

  private loadAgencyInfo(): void {
    // TODO: Comentado temporalmente hasta que el backend esté listo
    // this.agencyService.getAgencyInfo().subscribe({
    //   next: (info) => this.agencyInfo.set(info),
    //   error: (error) => console.error('Error cargando información de la agencia:', error)
    // });
    
    // Usar datos mock centralizados
    this.mockDataService.getAgencyInfo().subscribe({
      next: (info) => this.agencyInfo.set(info),
      error: (error) => {
        this.agencyInfo.set(APP_CONSTANTS.AGENCY_INFO);
      }
    });
  }

  toggleMenu(): void {
    this.isMenuOpen.update(isOpen => !isOpen);
  }

  closeMenu(): void {
    this.isMenuOpen.set(false);
  }

  scrollToSection(sectionId: string): void {
    this.closeMenu();
    
    // Si estamos en la página home, hacer scroll directo
    if (this.router.url === '/') {
      this.scrollToElement(sectionId);
    } else {
      // Si no estamos en home, navegar y luego hacer scroll
      this.router.navigate(['/']).then(() => {
        setTimeout(() => this.scrollToElement(sectionId), 100);
      });
    }
  }

  private scrollToElement(elementId: string): void {
    const element = document.getElementById(elementId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  openWhatsApp(): void {
    const agencyInfo = this.agencyInfo();
    if (agencyInfo?.whatsapp) {
      const cleanPhone = agencyInfo.whatsapp.replace(/\D/g, '');
      const message = encodeURIComponent('¡Hola! Me interesa conocer más sobre sus destinos de viaje.');
      window.open(`https://wa.me/${cleanPhone}?text=${message}`, '_blank');
    }
  }

  /** El logo lleva al inicio y arriba de la página. */
  onBrandClick(event: Event): void {
    this.onInicioClick(event);
  }

  /**
   * Manejar click en "Inicio"
   * - Hace scroll al inicio de la página
   */
  onInicioClick(event: Event): void {
    // Si estamos en home, hacer scroll
    if (this.router.url === '/') {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      this.closeMenu();
    }
    // Si no estamos en home, el routerLink navegará y luego haremos scroll
    else {
      this.closeMenu();
      this.router.navigate(['/']).then(() => {
        setTimeout(() => {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }, 100);
      });
    }
  }

  /**
   * Obtener el usuario autenticado
   */
  get currentUser(): User | null {
    return this.authService.user();
  }

  /**
   * Verificar si el usuario está autenticado
   */
  get isAuthenticated(): boolean {
    return this.authService.isAuthenticated();
  }

  /**
   * Toggle del menú de usuario
   */
  toggleUserMenu(): void {
    this.isUserMenuOpen.update(isOpen => !isOpen);
  }

  /**
   * Cerrar menú de usuario
   */
  closeUserMenu(): void {
    this.isUserMenuOpen.set(false);
    this.closeMenu();
  }

  /**
   * Cerrar sesión
   */
  logout(): void {
    // Cerrar menú primero
    this.closeUserMenu();
    
    // El back invalida los tokens y borra las cookies HttpOnly; luego se limpia el estado local
    this.authService.cerrarSesion().subscribe(() => {
      this.router.navigate(['/']).then(() => {
        // Forzar recarga de la página para limpiar cualquier estado residual
        window.location.reload();
      });
    });
  }
}
