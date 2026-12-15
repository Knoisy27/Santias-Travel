import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DatosPersona, Ficha, fechaLarga, PersonaFicha, ETIQUETAS_CAMPO } from '../viaje-cliente.models';
import { mensajeError, ViajeClienteService } from '../viaje-cliente.service';
import { PersonaFormComponent } from './persona-form.component';

@Component({
  selector: 'app-ficha-agencia',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatSnackBarModule, NgTemplateOutlet, PersonaFormComponent],
  templateUrl: './ficha-agencia.component.html',
  styleUrl: './datos.scss'
})
export class FichaAgenciaComponent implements OnInit {
  private readonly viajeService = inject(ViajeClienteService);
  private readonly snack = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  readonly etiquetas = ETIQUETAS_CAMPO;
  readonly idViajero = input.required<number>();
  readonly cambiado = output<void>();
  readonly ficha = signal<Ficha | null>(null);
  readonly editando = signal<string | null>(null);
  readonly ocupado = signal(false);
  readonly fechaLarga = fechaLarga;

  ngOnInit(): void {
    this.viajeService.ficha(this.idViajero()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (ficha) => this.ficha.set(ficha),
      error: (error: HttpErrorResponse) => this.avisar(mensajeError(error))
    });
  }

  /** El acompañante pertenece a un viaje, así que su id basta para distinguirlo. */
  clave(persona: PersonaFicha): string {
    return String(persona.idAcompanante ?? 'titular');
  }

  guardar(persona: PersonaFicha, datos: DatosPersona): void {
    this.ocupado.set(true);
    this.viajeService.editarPersona(this.idViajero(), persona.idAcompanante, datos)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (ficha) => {
          this.ocupado.set(false);
          this.editando.set(null);
          this.ficha.set(ficha);
          this.avisar('Datos actualizados');
          this.cambiado.emit();
        },
        error: (error: HttpErrorResponse) => {
          this.ocupado.set(false);
          this.avisar(mensajeError(error));
        }
      });
  }

  private avisar(texto: string): void {
    this.snack.open(texto, 'Cerrar', { duration: 5000 });
  }
}
