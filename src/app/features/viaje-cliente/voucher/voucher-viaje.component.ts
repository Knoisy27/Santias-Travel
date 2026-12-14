import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { fechaLarga, ViajeDetalle, VoucherViaje } from '../viaje-cliente.models';
import { mensajeError, ViajeClienteService } from '../viaje-cliente.service';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-voucher-viaje',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './voucher-viaje.component.html',
  styleUrl: './voucher-viaje.component.scss'
})
export class VoucherViajeComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly viajeService = inject(ViajeClienteService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  readonly voucher = signal<VoucherViaje | null>(null);
  readonly error = signal('');
  readonly fechaLarga = fechaLarga;

  constructor() {
    inject(Title).setTitle('Voucher | Santias Travel');
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.viajeService.voucher(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (dato) => this.voucher.set(dato),
      error: (fallo) => this.error.set(mensajeError(fallo))
    });
  }

  incluye(viaje: ViajeDetalle): string[] {
    const items = [`Alojamiento en ${viaje.hospedaje} (${viaje.ciclo})`];
    items.push(`Alimentación: ${this.alimentacion(viaje)}`);
    if (viaje.asistenciaMedica) {
      items.push('Asistencia médica durante el viaje');
    }
    if (viaje.vueloIda || viaje.vueloRegreso) {
      const tramo = [viaje.vueloIda ? 'ida' : '', viaje.vueloRegreso ? 'regreso' : ''].filter(Boolean).join(' y ');
      items.push(`Tiquetes aéreos de ${tramo} (${viaje.ciudadSalida} - ${viaje.ciudadDestino})`);
    }
    if (viaje.traslado) {
      items.push('Traslados');
    }
    if (viaje.tour) {
      items.push(`Tour ${viaje.tour}`);
    }
    return items;
  }

  alimentacion(viaje: ViajeDetalle): string {
    if (viaje.tipoAlimentacion === 'ALL_INCLUSIVE' && viaje.detalleAlimentacion) {
      return `${viaje.alimentacionEtiqueta}. ${viaje.detalleAlimentacion}`;
    }
    return viaje.alimentacionEtiqueta;
  }

  imprimir(): void {
    window.print();
  }

  volver(): string {
    const rol = this.auth.user()?.role;
    return rol === 'admin' || rol === 'agent' ? '/admin/viajes-cliente' : '/mi-viaje';
  }

  textoVolver(): string {
    return this.volver() === '/mi-viaje' ? 'Volver a Mi viaje' : 'Volver a viajes';
  }
}
