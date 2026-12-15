import { ChangeDetectionStrategy, Component, DestroyRef, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { SolicitudCambio, ETIQUETAS_CAMPO } from '../viaje-cliente.models';
import { mensajeError, ViajeClienteService } from '../viaje-cliente.service';

/** Cambios que pidieron los viajeros y esperan revisión de la agencia. */
@Component({
  selector: 'app-solicitudes-cambio',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatSnackBarModule],
  templateUrl: './solicitudes.component.html',
  styleUrl: './datos.scss'
})
export class SolicitudesComponent {
  private readonly viajeService = inject(ViajeClienteService);
  private readonly snack = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  readonly etiquetas = ETIQUETAS_CAMPO;
  readonly resuelta = output<void>();
  readonly solicitudes = signal<SolicitudCambio[]>([]);
  readonly ocupado = signal(false);

  constructor() {
    this.cargar();
  }

  resolver(solicitud: SolicitudCambio, aprobar: boolean, respuesta: string): void {
    if (this.ocupado()) {
      return;
    }
    this.ocupado.set(true);
    this.viajeService.resolverSolicitud(solicitud.id, aprobar, respuesta.trim() || null)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.ocupado.set(false);
          this.avisar(aprobar ? 'Cambio aplicado' : 'Solicitud rechazada');
          this.cargar();
          this.resuelta.emit();
        },
        error: (error: HttpErrorResponse) => {
          this.ocupado.set(false);
          this.avisar(mensajeError(error));
        }
      });
  }

  private cargar(): void {
    this.viajeService.solicitudesPendientes().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (lista) => this.solicitudes.set(lista),
      error: (error: HttpErrorResponse) => this.avisar(mensajeError(error))
    });
  }

  private avisar(texto: string): void {
    this.snack.open(texto, 'Cerrar', { duration: 5000 });
  }
}
