import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../../core/services/auth.service';
import {
  fechaLarga,
  pesos,
  TIPOS_DOCUMENTO,
  ViajeDetalle,
  ViajeResumen,
  formatoDocumento,
  mensajeFormatoDocumento,
  normalizarDocumento
} from '../viaje-cliente.models';
import { mensajeError, ViajeClienteService } from '../viaje-cliente.service';
import { MisDatosComponent } from '../datos/mis-datos.component';

@Component({
  selector: 'app-mi-viaje',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, MatSnackBarModule, NgTemplateOutlet, MisDatosComponent],
  templateUrl: './mi-viaje.component.html',
  styleUrl: './mi-viaje.component.scss'
})
export class MiViajeComponent {
  private readonly fb = inject(FormBuilder);
  private readonly viajeService = inject(ViajeClienteService);
  private readonly auth = inject(AuthService);
  private readonly snack = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  readonly tipos = TIPOS_DOCUMENTO;
  readonly hoy = new Date().toISOString().slice(0, 10);
  readonly viajes = signal<ViajeResumen[]>([]);
  readonly detalle = signal<ViajeDetalle | null>(null);
  readonly cargando = signal(true);
  readonly guardando = signal(false);
  readonly panel = signal<'viaje' | 'acompanantes'>('viaje');
  readonly pestana = signal<'alta' | 'fotos'>('alta');
  private readonly fotosAbiertasIds = signal<ReadonlySet<number>>(new Set());
  readonly revision = signal(0);
  readonly nombre = this.auth.user;
  readonly pesos = pesos;
  readonly fechaLarga = fechaLarga;

  readonly form = this.fb.nonNullable.group({
    nombres: ['', [Validators.required, Validators.maxLength(100)]],
    apellidos: ['', [Validators.required, Validators.maxLength(100)]],
    tipoDocumento: ['', Validators.required],
    numeroDocumento: ['', [Validators.required, Validators.maxLength(30), formatoDocumento]],
    pasaporte: ['', [Validators.maxLength(30)]],
    fechaNacimiento: ['', Validators.required],
    celular: ['', [Validators.required, Validators.maxLength(20)]],
    correo: ['', [Validators.required, Validators.email, Validators.maxLength(100)]]
  });

  constructor() {
    inject(Title).setTitle('Mi viaje | Santias Travel');
    this.form.controls.tipoDocumento.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.form.controls.numeroDocumento.updateValueAndValidity());
    this.viajeService.mios().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (lista) => {
        this.viajes.set(lista);
        this.cargando.set(false);
        const abierto = lista.find((viaje) => !viaje.cerrado);
        if (abierto) {
          this.elegir(abierto.id);
        }
      },
      error: (error: HttpErrorResponse) => {
        this.cargando.set(false);
        this.snack.open(mensajeError(error), 'Cerrar', { duration: 5000 });
      }
    });
  }

  elegir(id: number): void {
    this.viajeService.detalle(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (viaje) => this.detalle.set(viaje),
      error: (error: HttpErrorResponse) => this.snack.open(mensajeError(error), 'Cerrar', { duration: 5000 })
    });
  }

  anteriores(): ViajeResumen[] {
    return this.viajes().filter((viaje) => viaje.cerrado);
  }

  alcance(viaje: ViajeDetalle): string {
    return viaje.alcance === 'INTERNACIONAL' ? 'Internacional' : 'Nacional';
  }

  abrirAcompanantes(pestana: 'alta' | 'fotos'): void {
    this.pestana.set(pestana);
    this.panel.set('acompanantes');
  }

  fotosAbiertas(id: number): boolean {
    return this.fotosAbiertasIds().has(id);
  }

  alternarFotos(id: number): void {
    const siguiente = new Set(this.fotosAbiertasIds());
    if (siguiente.has(id)) {
      siguiente.delete(id);
    } else {
      siguiente.add(id);
    }
    this.fotosAbiertasIds.set(siguiente);
  }

  pidePasaporteEnAlta(viaje: ViajeDetalle): boolean {
    const tipo = this.form.controls.tipoDocumento.value;
    return viaje.alcance === 'INTERNACIONAL' && !!tipo && tipo !== 'PASAPORTE';
  }

  mensajeAlta(campo: 'nombres' | 'apellidos' | 'tipoDocumento' | 'numeroDocumento' | 'fechaNacimiento' | 'celular' | 'correo' | 'pasaporte'): string {
    this.revision();
    const control = this.form.controls[campo];
    if (!control.touched || control.valid) {
      if (campo === 'pasaporte' && control.touched && !control.value.trim()) {
        return 'En un viaje internacional hace falta el número de pasaporte';
      }
      return '';
    }
    if (campo === 'correo' && control.hasError('email')) {
      return 'Ingresa un correo electrónico válido';
    }
    if (campo === 'tipoDocumento') {
      return 'Elige el tipo de documento';
    }
    if (campo === 'numeroDocumento' && control.hasError('formato')) {
      return mensajeFormatoDocumento(this.form.controls.tipoDocumento.value);
    }
    return 'Este campo es obligatorio';
  }

  progresoFotos(viaje: ViajeDetalle): string {
    const pedidas = viaje.acompanantes.reduce((total, persona) => total + persona.fotosRequeridas, 0);
    const listas = viaje.acompanantes.reduce((total, persona) => total + persona.fotosSubidas, 0);
    if (pedidas === 0) {
      return 'No hay fotos por subir';
    }
    return `${listas} de ${pedidas} fotos`;
  }

  avisoFoto(persona: ViajeDetalle['acompanantes'][number]): string {
    const faltan = persona.fotosRequeridas - persona.fotosSubidas;
    if (faltan <= 0) {
      return `${persona.fotosRequeridas} de ${persona.fotosRequeridas} completa`;
    }
    return faltan === 1 ? 'Falta 1 foto' : `Faltan ${faltan} de ${persona.fotosRequeridas} fotos`;
  }

  exigeReverso(persona: ViajeDetalle['acompanantes'][number]): boolean {
    return persona.pideFotoPasaporte ? persona.fotosRequeridas === 3 : persona.fotosRequeridas === 2;
  }

  porcentajeFotos(viaje: ViajeDetalle): number {
    const pedidas = viaje.acompanantes.reduce((total, persona) => total + persona.fotosRequeridas, 0);
    if (pedidas === 0) {
      return 0;
    }
    const listas = viaje.acompanantes.reduce((total, persona) => total + persona.fotosSubidas, 0);
    return Math.round((listas / pedidas) * 100);
  }

  textoDocumentos(viaje: ViajeDetalle): string {
    if (viaje.acompanantes.length === 0) {
      return 'Este viaje no tiene acompañantes. No falta ninguna foto.';
    }
    if (viaje.documentosCompletos) {
      return `Subiste las ${viaje.documentosSubidos} fotos de los documentos.`;
    }
    const faltan = viaje.documentosRequeridos - viaje.documentosSubidos;
    const fotos = faltan === 1 ? '1 foto' : `${faltan} fotos`;
    return `Subiste ${viaje.documentosSubidos} de ${viaje.documentosRequeridos}. Faltan ${fotos}.`;
  }

  agregar(): void {
    const viaje = this.detalle();
    const campos = ['nombres', 'apellidos', 'tipoDocumento', 'numeroDocumento', 'fechaNacimiento', 'celular', 'correo'] as const;
    campos.forEach((campo) => this.form.controls[campo].markAsTouched());
    if (viaje && this.pidePasaporteEnAlta(viaje)) {
      this.form.controls.pasaporte.markAsTouched();
    }
    this.revision.update((valor) => valor + 1);
    if (!viaje || this.form.invalid || this.guardando()) {
      return;
    }
    const valor = this.form.getRawValue();
    if (this.pidePasaporteEnAlta(viaje) && !valor.pasaporte.trim()) {
      return;
    }
    this.guardando.set(true);
    const idsPrevios = new Set(viaje.acompanantes.map((persona) => persona.id));
    this.viajeService.agregarAcompanante(viaje.id, {
      nombres: valor.nombres.trim(),
      apellidos: valor.apellidos.trim(),
      tipoDocumento: valor.tipoDocumento,
      numeroDocumento: normalizarDocumento(valor.numeroDocumento),
      pasaporte: valor.pasaporte.trim(),
      fechaNacimiento: valor.fechaNacimiento,
      celular: valor.celular.trim(),
      correo: valor.correo.trim().toLowerCase()
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (actualizado) => {
        this.detalle.set(actualizado);
        this.form.reset();
        this.guardando.set(false);
        const nuevo = actualizado.acompanantes.find((persona) => !idsPrevios.has(persona.id));
        this.panel.set('viaje');
        if (nuevo) {
          const abiertas = new Set(this.fotosAbiertasIds());
          abiertas.add(nuevo.id);
          this.fotosAbiertasIds.set(abiertas);
        }
      },
      error: (error: HttpErrorResponse) => {
        this.guardando.set(false);
        this.snack.open(mensajeError(error), 'Cerrar', { duration: 5000 });
      }
    });
  }

  subir(idAcompanante: number, lado: 'frente' | 'reverso' | 'pasaporte', event: Event): void {
    const viaje = this.detalle();
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files.length > 0 ? input.files[0] : null;
    if (!viaje || !file) {
      return;
    }
    this.viajeService.subirFotoAcompanante(viaje.id, idAcompanante, lado, file)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (actualizado) => {
          this.detalle.set(actualizado);
          input.value = '';
        },
        error: (error: HttpErrorResponse) => this.snack.open(mensajeError(error), 'Cerrar', { duration: 5000 })
      });
  }

  abrir(tipo: string, acompananteId?: number): void {
    const viaje = this.detalle();
    if (!viaje) {
      return;
    }
    this.viajeService.archivo(viaje.id, tipo, acompananteId).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
      },
      error: () => this.snack.open('No se pudo abrir el archivo', 'Cerrar', { duration: 4000 })
    });
  }

  alimentacion(viaje: ViajeDetalle): string {
    if (viaje.tipoAlimentacion === 'ALL_INCLUSIVE' && viaje.detalleAlimentacion) {
      return `${viaje.alimentacionEtiqueta}. ${viaje.detalleAlimentacion}`;
    }
    return viaje.alimentacionEtiqueta;
  }
}
