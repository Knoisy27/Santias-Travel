import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { HttpErrorResponse } from '@angular/common/http';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AuthService } from '../../../core/services/auth.service';
import {
  describirCiclo,
  fechaLarga,
  pesos,
  TIPOS_ALIMENTACION,
  ViajeResumen,
  ViajeroOpcion
} from '../viaje-cliente.models';
import { mensajeError, ViajeClienteService } from '../viaje-cliente.service';
import { ContratoCamposComponent } from '../contrato-campos/contrato-campos.component';
import { grupoContrato, leerContrato, reiniciarContrato, sinHabitaciones } from '../contrato-campos/contrato-form';
import { FichaAgenciaComponent } from '../datos/ficha-agencia.component';
import { SolicitudesComponent } from '../datos/solicitudes.component';

type Seccion = 'inicio' | 'viajeros' | 'viajes' | 'vouchers';

@Component({
  selector: 'app-viaje-asignado-admin',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatSnackBarModule,
    NgTemplateOutlet,
    ContratoCamposComponent,
    FichaAgenciaComponent,
    SolicitudesComponent
  ],
  templateUrl: './viaje-asignado-admin.component.html',
  styleUrl: './viaje-asignado-admin.component.scss'
})
export class ViajeAsignadoAdminComponent {
  private readonly fb = inject(FormBuilder);
  private readonly viajeService = inject(ViajeClienteService);
  private readonly auth = inject(AuthService);
  private readonly snack = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  /** Viaje al que apunta el enlace del correo de firma (?viaje=). */
  private viajePedido = Number(this.route.snapshot.queryParamMap.get('viaje')) || null;

  readonly alimentacion = TIPOS_ALIMENTACION;
  readonly contrato = grupoContrato(this.fb);
  readonly edicionContrato = grupoContrato(this.fb);
  readonly contratoAbierto = signal<number | null>(null);
  readonly guardandoContrato = signal(false);
  readonly destacado = signal<number | null>(null);
  readonly viajeros = signal<ViajeroOpcion[]>([]);
  readonly viajes = signal<ViajeResumen[]>([]);
  readonly guardando = signal(false);
  readonly seccion = signal<Seccion>('inicio');
  readonly vistaViajes = signal<'proximos' | 'resto'>('proximos');
  readonly abierto = signal<number | null>(null);
  readonly novedadAbierta = signal<number | null>(null);
  readonly revisionNovedad = signal(0);
  readonly guardandoNovedad = signal(false);
  readonly revision = signal(0);
  readonly busqueda = signal('');
  readonly filtroDestino = signal('');
  readonly filtroDocumento = signal('');
  readonly filtroEstado = signal('');
  readonly filtroMes = signal('');
  readonly filtroVisible = signal('');
  readonly pesos = pesos;
  readonly fechaLarga = fechaLarga;
  readonly esAdmin = () => this.auth.user()?.role === 'admin';
  readonly authNombre = this.auth.user;

  readonly form = this.fb.group({
    idViajero: [null as number | null, Validators.required],
    destino: ['', [Validators.required, Validators.maxLength(200)]],
    alcance: ['', Validators.required],
    fechaSalida: ['', Validators.required],
    fechaRegreso: ['', Validators.required],
    ciudadSalida: ['', [Validators.required, Validators.maxLength(150)]],
    ciudadDestino: ['', [Validators.required, Validators.maxLength(150)]],
    hospedaje: ['', [Validators.required, Validators.maxLength(300)]],
    traslado: [null as boolean | null, Validators.required],
    tipoAlimentacion: ['', Validators.required],
    detalleAlimentacion: [''],
    tour: [''],
    asistenciaMedica: [null as boolean | null, Validators.required],
    vueloIda: [null as boolean | null, Validators.required],
    vueloRegreso: [null as boolean | null, Validators.required]
  });

  readonly novedad = this.fb.nonNullable.group({
    motivo: ['', [Validators.required, Validators.maxLength(500)]],
    estado: ['', Validators.required],
    fechaSalida: ['', Validators.required],
    fechaRegreso: ['', Validators.required]
  });

  constructor() {
    inject(Title).setTitle('Escritorio | Santias Travel');
    this.recargarViajeros();
  }

  ciclo(): string | null {
    return describirCiclo(this.form.controls.fechaSalida.value || '', this.form.controls.fechaRegreso.value || '');
  }

  todoIncluido(): boolean {
    return this.form.controls.tipoAlimentacion.value === 'ALL_INCLUSIVE';
  }

  mensaje(campo: 'idViajero' | 'destino' | 'alcance' | 'fechaSalida' | 'fechaRegreso' | 'ciudadSalida' | 'ciudadDestino' | 'hospedaje' | 'traslado' | 'tipoAlimentacion' | 'detalleAlimentacion' | 'asistenciaMedica' | 'vueloIda' | 'vueloRegreso'): string {
    this.revision();
    const control = this.form.controls[campo];
    if (campo === 'detalleAlimentacion') {
      if (this.todoIncluido() && this.form.controls.detalleAlimentacion.touched && !this.form.controls.detalleAlimentacion.value?.trim()) {
        return 'Escribe qué incluye el plan';
      }
      return '';
    }
    if (campo === 'fechaRegreso' && this.form.controls.fechaSalida.value && this.form.controls.fechaRegreso.value && !this.ciclo()) {
      return 'La fecha de regreso no puede ser anterior a la de salida';
    }
    if (!control.touched || control.valid) {
      return '';
    }
    if (campo === 'idViajero') {
      return 'Elige el titular';
    }
    if (campo === 'alcance') {
      return 'Indica si el viaje es nacional o internacional';
    }
    return 'Este campo es obligatorio';
  }

  viajesProximos(): number {
    return this.viajes().filter((viaje) => !viaje.cerrado && viaje.estado === 'PROGRAMADO').length;
  }

  contratosPorFirmar(): number {
    return this.viajes().filter((viaje) => !viaje.cerrado && !viaje.firmado).length;
  }

  fotosPendientes(): number {
    return this.viajeros().filter((viajero) => !viajero.fotosCompletas).length;
  }

  viajerosFiltrados(): ViajeroOpcion[] {
    const texto = this.busqueda().trim().toLowerCase();
    if (!texto) {
      return this.viajeros();
    }
    return this.viajeros().filter((viajero) => viajero.numeroDocumento.toLowerCase().includes(texto));
  }

  viajesDe(idViajero: number): ViajeResumen[] {
    return this.viajes().filter((viaje) => viaje.idViajero === idViajero);
  }

  gruposProximos(): { mes: string; viajes: ViajeResumen[] }[] {
    const grupos = new Map<string, ViajeResumen[]>();
    const lista = this.aplicarFiltros(this.viajes().filter((viaje) => !viaje.cerrado && viaje.estado === 'PROGRAMADO'));
    lista.sort((a, b) => a.fechaSalida.localeCompare(b.fechaSalida));
    for (const viaje of lista) {
      const mes = viaje.fechaSalida.slice(0, 7);
      grupos.set(mes, [...(grupos.get(mes) ?? []), viaje]);
    }
    return [...grupos.entries()].map(([mes, viajes]) => ({ mes: this.nombreMes(mes), viajes }));
  }

  resto(): ViajeResumen[] {
    return this.aplicarFiltros(this.viajes().filter((viaje) => viaje.cerrado || viaje.estado !== 'PROGRAMADO'));
  }

  vouchers(): ViajeResumen[] {
    return this.aplicarFiltros(this.viajes(), true).sort((a, b) => a.id - b.id);
  }

  crearDesde(idViajero: number): void {
    this.seccion.set('viajes');
    this.form.controls.idViajero.setValue(idViajero);
  }

  cicloNovedad(): string | null {
    return describirCiclo(this.novedad.controls.fechaSalida.value, this.novedad.controls.fechaRegreso.value);
  }

  mensajeNovedad(campo: 'motivo' | 'estado' | 'fechaSalida' | 'fechaRegreso'): string {
    this.revisionNovedad();
    const control = this.novedad.controls[campo];
    if (campo === 'fechaRegreso' && this.novedad.controls.fechaSalida.value && this.novedad.controls.fechaRegreso.value && !this.cicloNovedad()) {
      return 'La fecha de regreso no puede ser anterior a la de salida';
    }
    if (!control.touched || control.valid) {
      return '';
    }
    if (campo === 'motivo') {
      return 'Escribe qué pasó';
    }
    if (campo === 'estado') {
      return 'Elige el estado';
    }
    return 'Esta fecha es obligatoria';
  }

  abrirNovedad(viaje: ViajeResumen): void {
    this.novedadAbierta.set(viaje.id);
    this.novedad.setValue({
      motivo: '',
      estado: '',
      fechaSalida: viaje.fechaSalida,
      fechaRegreso: viaje.fechaRegreso
    });
  }

  guardarNovedad(viaje: ViajeResumen): void {
    Object.values(this.novedad.controls).forEach((control) => control.markAsTouched());
    this.revisionNovedad.update((valor) => valor + 1);
    if (this.novedad.invalid || this.guardandoNovedad() || !this.cicloNovedad()) {
      return;
    }
    const valor = this.novedad.getRawValue();
    this.guardandoNovedad.set(true);
    this.viajeService.registrarNovedad(viaje.id, {
      motivo: valor.motivo.trim(),
      estado: valor.estado,
      fechaSalida: valor.fechaSalida,
      fechaRegreso: valor.fechaRegreso
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.guardandoNovedad.set(false);
        this.novedadAbierta.set(null);
        this.snack.open('Novedad registrada', 'Cerrar', { duration: 3000 });
        this.recargar();
      },
      error: (error: HttpErrorResponse) => {
        this.guardandoNovedad.set(false);
        this.snack.open(mensajeError(error), 'Cerrar', { duration: 6000 });
      }
    });
  }

  crear(): void {
    Object.values(this.form.controls).forEach((control) => control.markAsTouched());
    this.revision.update((valor) => valor + 1);
    this.contrato.markAllAsTouched();
    if (this.form.invalid || this.contrato.invalid || this.guardando() || !this.ciclo()) {
      return;
    }
    if (this.todoIncluido() && !this.form.controls.detalleAlimentacion.value?.trim()) {
      return;
    }
    if (sinHabitaciones(this.contrato)) {
      this.snack.open('Indica al menos una habitación', 'Cerrar', { duration: 5000 });
      return;
    }
    const valor = this.form.getRawValue();
    this.guardando.set(true);
    this.viajeService.crear({
      idViajero: valor.idViajero!,
      destino: valor.destino!.trim(),
      alcance: valor.alcance!,
      fechaSalida: valor.fechaSalida!,
      fechaRegreso: valor.fechaRegreso!,
      ciudadSalida: valor.ciudadSalida!.trim(),
      ciudadDestino: valor.ciudadDestino!.trim(),
      hospedaje: valor.hospedaje!.trim(),
      traslado: valor.traslado!,
      tipoAlimentacion: valor.tipoAlimentacion!,
      detalleAlimentacion: this.todoIncluido() ? valor.detalleAlimentacion!.trim() : null,
      tour: valor.tour?.trim() || null,
      asistenciaMedica: valor.asistenciaMedica!,
      vueloIda: valor.vueloIda!,
      vueloRegreso: valor.vueloRegreso!,
      contrato: leerContrato(this.contrato)
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.guardando.set(false);
        this.form.reset();
        reiniciarContrato(this.fb, this.contrato);
        this.snack.open('Viaje asignado', 'Cerrar', { duration: 3000 });
        this.recargar();
      },
      error: (error: HttpErrorResponse) => {
        this.guardando.set(false);
        this.snack.open(mensajeError(error), 'Cerrar', { duration: 6000 });
      }
    });
  }

  abrirContrato(viaje: ViajeResumen): void {
    this.viajeService.detalle(viaje.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (detalle) => {
        reiniciarContrato(this.fb, this.edicionContrato, detalle.contrato);
        this.contratoAbierto.set(viaje.id);
      },
      error: (error: HttpErrorResponse) => this.snack.open(mensajeError(error), 'Cerrar', { duration: 5000 })
    });
  }

  guardarContrato(viaje: ViajeResumen): void {
    this.edicionContrato.markAllAsTouched();
    if (this.edicionContrato.invalid || this.guardandoContrato()) {
      return;
    }
    if (sinHabitaciones(this.edicionContrato)) {
      this.snack.open('Indica al menos una habitación', 'Cerrar', { duration: 5000 });
      return;
    }
    this.guardandoContrato.set(true);
    this.viajeService.actualizarContrato(viaje.id, leerContrato(this.edicionContrato))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.guardandoContrato.set(false);
          this.contratoAbierto.set(null);
          this.snack.open('Contrato actualizado', 'Cerrar', { duration: 3000 });
          this.recargar();
        },
        error: (error: HttpErrorResponse) => {
          this.guardandoContrato.set(false);
          this.snack.open(mensajeError(error), 'Cerrar', { duration: 6000 });
        }
      });
  }

  verContrato(viaje: ViajeResumen): void {
    this.viajeService.archivo(viaje.id, 'contrato').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (blob) => window.open(URL.createObjectURL(blob), '_blank'),
      error: () => this.snack.open('No se pudo abrir el contrato', 'Cerrar', { duration: 5000 })
    });
  }

  recargarViajeros(): void {
    this.viajeService.viajeros().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (lista) => this.viajeros.set(lista),
      error: (error: HttpErrorResponse) => this.snack.open(mensajeError(error), 'Cerrar', { duration: 5000 })
    });
    this.recargar();
  }

  private mostrarPedido(lista: ViajeResumen[]): void {
    const viaje = lista.find((item) => item.id === this.viajePedido);
    this.viajePedido = null;
    if (!viaje) {
      return;
    }
    this.seccion.set('viajes');
    this.vistaViajes.set(!viaje.cerrado && viaje.estado === 'PROGRAMADO' ? 'proximos' : 'resto');
    this.destacado.set(viaje.id);
    setTimeout(() => document.getElementById(`viaje-${viaje.id}`)?.scrollIntoView({ block: 'center' }), 100);
  }

  cambiarVisibilidad(viaje: ViajeResumen): void {
    this.viajeService.visibilidadVoucher(viaje.id, !viaje.voucherVisible)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.recargar(),
        error: (error: HttpErrorResponse) => this.snack.open(mensajeError(error), 'Cerrar', { duration: 5000 })
      });
  }

  subir(viaje: ViajeResumen, tipo: 'cotizacion' | 'estado-cuenta', event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files.length > 0 ? input.files[0] : null;
    if (!file) {
      return;
    }
    this.viajeService.subirDocumentoAgencia(viaje.id, tipo, file)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          input.value = '';
          this.recargar();
          this.snack.open('Documento cargado', 'Cerrar', { duration: 3000 });
        },
        error: (error: HttpErrorResponse) => this.snack.open(mensajeError(error), 'Cerrar', { duration: 5000 })
      });
  }

  private aplicarFiltros(lista: ViajeResumen[], vouchers = false): ViajeResumen[] {
    const destino = this.filtroDestino().trim().toLowerCase();
    const documento = this.filtroDocumento().trim().toLowerCase();
    const estado = this.filtroEstado();
    const mes = this.filtroMes();
    const visible = this.filtroVisible();
    return lista.filter((viaje) => {
      if (destino && !viaje.destino.toLowerCase().includes(destino)) {
        return false;
      }
      if (documento && !viaje.numeroDocumento.toLowerCase().includes(documento)) {
        return false;
      }
      if (estado && viaje.estado !== estado) {
        return false;
      }
      if (mes && !viaje.fechaSalida.startsWith(mes)) {
        return false;
      }
      if (vouchers && visible === 'si' && !viaje.voucherVisible) {
        return false;
      }
      if (vouchers && visible === 'no' && viaje.voucherVisible) {
        return false;
      }
      return true;
    });
  }

  private nombreMes(iso: string): string {
    const fecha = new Date(`${iso}-01T00:00:00`);
    const texto = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' }).format(fecha);
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }

  private recargar(): void {
    this.viajeService.listar().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (lista) => {
        this.viajes.set(lista);
        if (this.viajePedido) {
          this.mostrarPedido(lista);
        }
      },
      error: (error: HttpErrorResponse) => this.snack.open(mensajeError(error), 'Cerrar', { duration: 5000 })
    });
  }
}
