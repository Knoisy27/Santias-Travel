import { Component, DestroyRef, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable } from 'rxjs';
import { MaterialModule } from '../../../shared/material/material.module';
import { TripsService, isViajeAgotado } from '../../../core/services/trips.service';
import { formatearPesos } from '../../../shared/precio';

/** Fila común para listar viajes grupales e individuales. */
export interface FilaViaje {
  id: number;
  nombre: string;
  valor?: number;
  fechaInicio?: string;
  fechaFin?: string;
  agotado: boolean;
}

type Estado = 'cargando' | 'listo' | 'error';

@Component({
  selector: 'app-trips-admin',
  standalone: true,
  imports: [CommonModule, MaterialModule, RouterModule],
  templateUrl: './trips-admin.component.html',
  styleUrl: './trips-admin.component.scss'
})
export class TripsAdminComponent {
  private tripsService = inject(TripsService);
  private snackBar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);

  readonly grupales = signal<FilaViaje[]>([]);
  readonly individuales = signal<FilaViaje[]>([]);
  readonly estadoGrupales = signal<Estado>('cargando');
  readonly estadoIndividuales = signal<Estado>('cargando');
  readonly precio = formatearPesos;

  constructor() {
    this.cargarGrupales();
    this.cargarIndividuales();
  }

  cargarGrupales(): void {
    this.estadoGrupales.set('cargando');
    this.tripsService.getViajesGrupales().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (viajes) => {
        this.grupales.set(viajes.filter((v) => v.idVigr !== undefined).map((v) => ({
          id: v.idVigr!, nombre: v.nombre, valor: v.valor, fechaInicio: v.fechaInicio, fechaFin: v.fechaFin,
          agotado: isViajeAgotado(v)
        })));
        this.estadoGrupales.set('listo');
      },
      error: () => this.estadoGrupales.set('error')
    });
  }

  cargarIndividuales(): void {
    this.estadoIndividuales.set('cargando');
    this.tripsService.getViajesIndividuales().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (viajes) => {
        this.individuales.set(viajes.filter((v) => v.id !== undefined).map((v) => ({
          id: v.id!, nombre: v.nombre, valor: v.valor, fechaInicio: v.fechaInicio, fechaFin: v.fechaFin,
          agotado: isViajeAgotado(v)
        })));
        this.estadoIndividuales.set('listo');
      },
      error: () => this.estadoIndividuales.set('error')
    });
  }

  fechas(fila: FilaViaje): string {
    const corta = (iso?: string) => {
      if (!iso) {
        return '';
      }
      const [anio, mes, dia] = iso.substring(0, 10).split('-');
      return `${dia}/${mes}/${anio}`;
    };
    return fila.fechaInicio && fila.fechaFin ? `${corta(fila.fechaInicio)} – ${corta(fila.fechaFin)}` : '';
  }

  eliminarGrupal(fila: FilaViaje): void {
    this.eliminar(fila, this.tripsService.deleteViajeGrupal(fila.id), this.grupales);
  }

  eliminarIndividual(fila: FilaViaje): void {
    this.eliminar(fila, this.tripsService.deleteViajeIndividual(fila.id), this.individuales);
  }

  private eliminar(fila: FilaViaje, peticion: Observable<unknown>, lista: typeof this.grupales): void {
    if (!confirm(`¿Eliminar el viaje "${fila.nombre}"? Esta acción no se puede deshacer.`)) {
      return;
    }
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        lista.update((filas) => filas.filter((f) => f.id !== fila.id));
        this.snackBar.open('Viaje eliminado', 'Cerrar', { duration: 3000 });
      },
      error: (error) => {
        const mensaje = error?.status === 403 ? 'No tienes permiso para eliminar este viaje' : 'No se pudo eliminar el viaje';
        this.snackBar.open(mensaje, 'Cerrar', { duration: 4000 });
      }
    });
  }
}
