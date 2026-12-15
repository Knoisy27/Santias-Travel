import { formatearPesos } from '../../../../shared/precio';
import { Component, OnInit, OnDestroy, inject, ChangeDetectorRef, NgZone, SecurityContext } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MaterialModule } from '../../../../shared/material/material.module';
import { TripsService, ViajeGrupal, isViajeAgotado } from '../../../../core/services/trips.service';
import { UtilsService } from '../../../../core/services/utils.service';
import { APP_CONSTANTS } from '../../../../core/constants/app.constants';
import { Subject, takeUntil } from 'rxjs';
import { DomSanitizer } from '@angular/platform-browser';
import { VIAJES_GRUPALES_CONFIG } from '../../config/viajes-grupales.config';

import { CTA_SECTION_CONFIG } from '../../../home/config/cta-section.config';
import { GroupTripsSliderComponent } from '../../../home/components/group-trips-slider/group-trips-slider.component';
import { CtaSectionComponent } from '../../../home/components/cta-section/cta-section.component';

@Component({
  selector: 'app-viajes-grupales-detalle',
  standalone: true,
  imports: [CommonModule, MaterialModule, MatProgressSpinnerModule, GroupTripsSliderComponent, CtaSectionComponent],
  templateUrl: './viajes-grupales-detalle.component.html',
  styleUrl: './viajes-grupales-detalle.component.scss'
})
export class ViajesGrupalesDetalleComponent implements OnInit, OnDestroy {
  viaje: ViajeGrupal | null = null;
  isLoading = true;
  private destroy$ = new Subject<void>();
  readonly config = VIAJES_GRUPALES_CONFIG;
  readonly ctaConfig = CTA_SECTION_CONFIG;

  // Estados de los desplegables
  isIncluyeExpanded = false;
  isNoIncluyeExpanded = false;
  isItinerarioExpanded = false;
  isSugerenciasExpanded = false;

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private tripsService = inject(TripsService);
  private snackBar = inject(MatSnackBar);
  private utilsService = inject(UtilsService);
  private sanitizer = inject(DomSanitizer);

  constructor(
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone
  ) { }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      const idNumber = parseInt(id, 10);
      if (!isNaN(idNumber)) {
        this.cargarViaje(idNumber);
      } else {
        this.snackBar.open(this.config.detail.messages.invalidId, 'Cerrar', { duration: this.config.errors.edit.duration });
        this.router.navigate(['/viajes-grupales']);
      }
    } else {
      this.snackBar.open(this.config.detail.messages.noIdProvided, 'Cerrar', { duration: this.config.errors.edit.duration });
      this.router.navigate(['/viajes-grupales']);
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  cargarViaje(id: number): void {
    this.isLoading = true;
    this.tripsService.getViajeGrupal(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (viaje) => {
          this.viaje = viaje;
          this.isLoading = false;

          this.ngZone.run(() => {
            this.cdr.markForCheck();
            this.cdr.detectChanges();
          });
        },
        error: (error) => {
          console.error('Error al cargar viaje grupal:', error);
          this.isLoading = false;
          this.snackBar.open(this.config.detail.messages.loadError, 'Cerrar', { duration: this.config.errors.edit.duration });

          this.ngZone.run(() => {
            this.cdr.markForCheck();
            this.cdr.detectChanges();
          });

          setTimeout(() => {
            this.router.navigate(['/viajes-grupales']);
          }, 2000);
        }
      });
  }

  formatearPrecio(valor: number): string {
    if (!valor) return formatearPesos(0);
    return formatearPesos(valor);
  }

  formatearFecha(fechaStr: string): string {
    if (!fechaStr) return '';
    const fechaObj = new Date(fechaStr);
    const meses = [
      'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
      'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
    ];
    const dia = fechaObj.getDate();
    const mes = meses[fechaObj.getMonth()];
    return `${dia} de ${mes}`;
  }

  formatearRangoFechas(fechaInicio: string, fechaFin: string): string {
    if (!fechaInicio || !fechaFin) return '';
    const inicio = this.formatearFecha(fechaInicio);
    const fin = this.formatearFecha(fechaFin);
    return `${inicio} al ${fin}`;
  }

  isAgotado(viaje: ViajeGrupal): boolean {
    return isViajeAgotado(viaje);
  }

  volverAViajes(): void {
    this.router.navigate(['/viajes-grupales']);
  }

  consultarInformacion(): void {
    if (!this.viaje) return;

    const precio = this.viaje.valor ? this.formatearPrecio(this.viaje.valor) : undefined;
    const fechas = (this.viaje.fechaInicio && this.viaje.fechaFin)
      ? this.formatearRangoFechas(this.viaje.fechaInicio, this.viaje.fechaFin)
      : undefined;

    const mensaje = this.config.detail.messages.whatsappMessage(
      this.viaje.nombre,
      this.viaje.descripcion,
      precio,
      fechas
    );

    const whatsappNumber = APP_CONSTANTS.AGENCY_INFO.whatsapp;
    this.utilsService.openWhatsApp(whatsappNumber, mensaje);
  }

  // Métodos para sanitizar HTML
  sanitizeHtml(html: string | undefined): string {
    if (!html) return '';
    // Se limpia con el sanitizador de Angular: conserva el formato del editor
    // (párrafos, listas, negritas, enlaces) y quita scripts y atributos on*.
    return this.sanitizer.sanitize(SecurityContext.HTML, html) ?? '';
  }

  getIncluyeHtml(): string {
    return this.sanitizeHtml(this.viaje?.incluye);
  }

  getNoIncluyeHtml(): string {
    return this.sanitizeHtml(this.viaje?.noIncluye);
  }

  getItinerarioHtml(): string {
    return this.sanitizeHtml(this.viaje?.itinerario);
  }

  getSugerenciasHtml(): string {
    return this.sanitizeHtml(this.viaje?.sugerencias);
  }

  // Métodos para controlar los desplegables
  toggleIncluye(): void {
    const wasExpanded = this.isIncluyeExpanded;
    this.cerrarTodos();
    this.isIncluyeExpanded = !wasExpanded;
  }

  toggleNoIncluye(): void {
    const wasExpanded = this.isNoIncluyeExpanded;
    this.cerrarTodos();
    this.isNoIncluyeExpanded = !wasExpanded;
  }

  toggleItinerario(): void {
    const wasExpanded = this.isItinerarioExpanded;
    this.cerrarTodos();
    this.isItinerarioExpanded = !wasExpanded;
  }

  toggleSugerencias(): void {
    const wasExpanded = this.isSugerenciasExpanded;
    this.cerrarTodos();
    this.isSugerenciasExpanded = !wasExpanded;
  }

  private cerrarTodos(): void {
    this.isIncluyeExpanded = false;
    this.isNoIncluyeExpanded = false;
    this.isItinerarioExpanded = false;
    this.isSugerenciasExpanded = false;
  }
}

