import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DatosPersona, Ficha, PersonaFicha, ETIQUETAS_CAMPO } from '../viaje-cliente.models';
import { mensajeError, ViajeClienteService } from '../viaje-cliente.service';
import { PersonaFormComponent } from './persona-form.component';

/** El viajero ve sus datos y pide cambios; no los edita directamente. */
@Component({
  selector: 'app-mis-datos',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatSnackBarModule, NgTemplateOutlet, PersonaFormComponent],
  templateUrl: './mis-datos.component.html',
  styleUrl: './datos.scss'
})
export class MisDatosComponent {
  private readonly viajeService = inject(ViajeClienteService);
  private readonly snack = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  readonly etiquetas = ETIQUETAS_CAMPO;
  readonly ficha = signal<Ficha | null>(null);
  readonly pidiendo = signal<string | null>(null);
  readonly ocupado = signal(false);
  readonly estados = { PENDIENTE: 'En revisión', APLICADA: 'Aplicada', RECHAZADA: 'Rechazada' };

  constructor() {
    this.cargar();
  }

  clave(persona: PersonaFicha): string {
    return String(persona.idAcompanante ?? 'titular');
  }

  solicitar(persona: PersonaFicha, pedido: { datos: DatosPersona; comentario: string | null }): void {
    this.ocupado.set(true);
    this.viajeService.solicitarCambio(persona.idAcompanante, pedido.datos, pedido.comentario)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.ocupado.set(false);
          this.pidiendo.set(null);
          this.avisar('Solicitud enviada. La agencia la revisará.');
          this.cargar();
        },
        error: (error: HttpErrorResponse) => {
          this.ocupado.set(false);
          this.avisar(mensajeError(error));
        }
      });
  }

  private cargar(): void {
    this.viajeService.misDatos().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (ficha) => this.ficha.set(ficha),
      error: (error: HttpErrorResponse) => this.avisar(mensajeError(error))
    });
  }

  private avisar(texto: string): void {
    this.snack.open(texto, 'Cerrar', { duration: 5000 });
  }
}
