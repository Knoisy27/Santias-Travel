import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { formatoDocumento, fotosRequeridas, mensajeFormatoDocumento, normalizarDocumento, RegistroViajero, TIPOS_TITULAR } from '../viaje-cliente.models';
import { mensajeError, ViajeClienteService } from '../viaje-cliente.service';
import { aplicarDigito, borrarDigito, pegarDigitos, pintarDigitos } from '../../../shared/codigo-casillas';

@Component({
  selector: 'app-registro-viajero',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, MatSnackBarModule],
  templateUrl: './registro-viajero.component.html',
  styleUrl: './registro-viajero.component.scss'
})
export class RegistroViajeroComponent {
  private readonly fb = inject(FormBuilder);
  private readonly viajeService = inject(ViajeClienteService);
  private readonly snack = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  readonly tipos = TIPOS_TITULAR;
  readonly pasos = [
    { n: 1, titulo: 'Tus datos' },
    { n: 2, titulo: 'Documento' },
    { n: 3, titulo: 'Aceptación' },
    { n: 4, titulo: 'Código' }
  ];
  readonly mayoria = new Date(new Date().setFullYear(new Date().getFullYear() - 18)).toISOString().slice(0, 10);
  readonly paso = signal(1);
  readonly revision = signal(0);
  readonly fotosIntentadas = signal(false);
  readonly enviando = signal(false);
  readonly segundos = signal(0);
  readonly cajas = [0, 1, 2, 3, 4, 5];
  private readonly digitos = ['', '', '', '', '', ''];
  private pegando = false;
  frente: File | null = null;
  reverso: File | null = null;
  nombreFrente = '';
  nombreReverso = '';
  private temporizador = 0;

  readonly form = this.fb.nonNullable.group({
    nombres: ['', [Validators.required, Validators.maxLength(100)]],
    apellidos: ['', [Validators.required, Validators.maxLength(100)]],
    tipoDocumento: ['', Validators.required],
    numeroDocumento: ['', [Validators.required, Validators.maxLength(30), formatoDocumento]],
    fechaNacimiento: ['', [Validators.required, mayorDeEdad]],
    celular: ['', [Validators.required, Validators.maxLength(20), Validators.pattern(/^[0-9+\s()-]{7,20}$/)]],
    correo: ['', [Validators.required, Validators.email, Validators.maxLength(100)]],
    codigo: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
    aceptoTerminos: [false, Validators.requiredTrue]
  });

  constructor() {
    inject(Title).setTitle('Registro de viajero | Santias Travel');
    this.destroyRef.onDestroy(() => window.clearInterval(this.temporizador));
    this.form.controls.tipoDocumento.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.form.controls.numeroDocumento.updateValueAndValidity());
  }

  mensaje(campo: 'nombres' | 'apellidos' | 'tipoDocumento' | 'numeroDocumento' | 'fechaNacimiento' | 'celular' | 'correo' | 'aceptoTerminos' | 'codigo'): string {
    this.revision();
    const control = this.form.controls[campo];
    if (!control.touched || control.valid) {
      return '';
    }
    if (campo === 'correo' && control.hasError('email')) {
      return 'Ingresa un correo electrónico válido';
    }
    if (campo === 'fechaNacimiento' && control.hasError('menor')) {
      return 'La cuenta la abre un mayor de 18 años';
    }
    if (campo === 'celular' && control.hasError('pattern')) {
      return 'Ingresa un celular válido';
    }
    if (campo === 'codigo' && control.hasError('pattern')) {
      return 'El código tiene 6 dígitos';
    }
    if (campo === 'aceptoTerminos') {
      return 'Acepta los términos y la privacidad';
    }
    if (campo === 'tipoDocumento') {
      return 'Elige el tipo de documento';
    }
    if (campo === 'numeroDocumento' && control.hasError('formato')) {
      return mensajeFormatoDocumento(this.form.controls.tipoDocumento.value);
    }
    if (campo === 'numeroDocumento') {
      return 'Escribe el número del documento';
    }
    if (campo === 'fechaNacimiento') {
      return 'Indica tu fecha de nacimiento';
    }
    return 'Este campo es obligatorio';
  }

  faltaFoto(): string {
    this.fotosIntentadas();
    if (!this.fotosIntentadas()) {
      return '';
    }
    if (!this.frente) {
      return 'Sube la foto del frente';
    }
    if (this.fotos() === 2 && !this.reverso) {
      return 'Sube también la foto del reverso';
    }
    return '';
  }

  etiquetaNumero(): string {
    const tipo = this.tipos.find((item) => item.value === this.form.controls.tipoDocumento.value);
    return tipo ? `Número de ${tipo.label.toLowerCase()}` : 'Número del documento';
  }

  digito(event: Event, indice: number): void {
    if (this.pegando) {
      return;
    }
    const input = event.target as HTMLInputElement;
    const foco = aplicarDigito(this.digitos, indice, input.value);
    this.form.controls.codigo.setValue(this.digitos.join(''));
    pintarDigitos(input, this.digitos, foco);
  }

  pegar(event: ClipboardEvent, indice: number): void {
    event.preventDefault();
    this.pegando = true;
    const input = event.target as HTMLInputElement;
    const foco = pegarDigitos(this.digitos, indice, event.clipboardData?.getData('text') ?? '');
    this.form.controls.codigo.setValue(this.digitos.join(''));
    pintarDigitos(input, this.digitos, foco);
    queueMicrotask(() => {
      this.pegando = false;
    });
  }

  tecla(event: KeyboardEvent, indice: number): void {
    if (event.key !== 'Backspace') {
      return;
    }
    event.preventDefault();
    const input = event.target as HTMLInputElement;
    const foco = borrarDigito(this.digitos, indice, input.value.length > 0);
    this.form.controls.codigo.setValue(this.digitos.join(''));
    pintarDigitos(input, this.digitos, foco);
  }

  reloj(): string {
    const total = this.segundos();
    const minutos = Math.floor(total / 60).toString().padStart(2, '0');
    const resto = (total % 60).toString().padStart(2, '0');
    return `${minutos}:${resto}`;
  }

  continuar(): void {
    if (this.paso() === 1 && this.datosListos()) {
      this.paso.set(2);
      return;
    }
    if (this.paso() === 2) {
      this.fotosIntentadas.set(true);
      if (!this.frente || (this.fotos() === 2 && !this.reverso)) {
        return;
      }
      this.paso.set(3);
      return;
    }
    if (this.paso() === 3) {
      this.form.controls.aceptoTerminos.markAsTouched();
      this.revision.update((valor) => valor + 1);
      if (!this.form.controls.aceptoTerminos.value) {
        return;
      }
      this.pedirCodigo();
      return;
    }
    if (this.paso() === 4) {
      this.enviar();
    }
  }

  private datosListos(): boolean {
    const campos = ['nombres', 'apellidos', 'tipoDocumento', 'numeroDocumento', 'fechaNacimiento', 'celular', 'correo'] as const;
    let listo = true;
    for (const campo of campos) {
      this.form.controls[campo].markAsTouched();
      if (this.form.controls[campo].invalid) {
        listo = false;
      }
    }
    this.revision.update((valor) => valor + 1);
    return listo;
  }

  fotos(): number {
    return fotosRequeridas(this.form.controls.tipoDocumento.value);
  }

  elegirFrente(event: Event): void {
    const archivo = this.archivo(event);
    this.frente = archivo;
    this.nombreFrente = archivo?.name ?? '';
  }

  elegirReverso(event: Event): void {
    const archivo = this.archivo(event);
    this.reverso = archivo;
    this.nombreReverso = archivo?.name ?? '';
  }

  pedirCodigo(): void {
    const correo = this.form.controls.correo;
    correo.markAsTouched();
    if (correo.invalid || this.enviando()) {
      return;
    }
    this.enviando.set(true);
    this.viajeService.pedirCodigo(correo.value.trim().toLowerCase(), 'REGISTRO')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.enviando.set(false);
          this.paso.set(4);
          this.iniciarCuenta();
        },
        error: (error) => {
          this.enviando.set(false);
          this.snack.open(mensajeError(error), 'Cerrar', { duration: 6000 });
        }
      });
  }

  enviar(): void {
    this.form.controls.codigo.markAsTouched();
    this.revision.update((valor) => valor + 1);
    if (this.form.controls.codigo.invalid || this.enviando()) {
      return;
    }
    if (!this.frente || (this.fotos() === 2 && !this.reverso)) {
      this.snack.open('Falta la foto del documento', 'Cerrar', { duration: 4000 });
      return;
    }
    const valor = this.form.getRawValue();
    const datos: RegistroViajero = {
      nombres: valor.nombres.trim(),
      apellidos: valor.apellidos.trim(),
      tipoDocumento: valor.tipoDocumento,
      numeroDocumento: normalizarDocumento(valor.numeroDocumento),
      fechaNacimiento: valor.fechaNacimiento,
      celular: valor.celular.trim(),
      correo: valor.correo.trim().toLowerCase(),
      codigo: valor.codigo.trim(),
      aceptoTerminos: valor.aceptoTerminos
    };
    this.enviando.set(true);
    this.viajeService.registrar(datos, this.frente, this.fotos() === 2 ? this.reverso : null)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.enviando.set(false);
          this.paso.set(5);
        },
        error: (error) => {
          this.enviando.set(false);
          this.snack.open(mensajeError(error), 'Cerrar', { duration: 6000 });
        }
      });
  }

  private iniciarCuenta(): void {
    window.clearInterval(this.temporizador);
    this.segundos.set(600);
    this.temporizador = window.setInterval(() => {
      this.segundos.update((valor) => Math.max(0, valor - 1));
      if (this.segundos() === 0) {
        window.clearInterval(this.temporizador);
      }
    }, 1000);
  }

  private archivo(event: Event): File | null {
    const input = event.target as HTMLInputElement;
    return input.files && input.files.length > 0 ? input.files[0] : null;
  }
}

function mayorDeEdad(control: AbstractControl): ValidationErrors | null {
  if (!control.value) {
    return null;
  }
  const nacimiento = new Date(`${control.value}T00:00:00`);
  const limite = new Date();
  limite.setHours(0, 0, 0, 0);
  limite.setFullYear(limite.getFullYear() - 18);
  return nacimiento > limite ? { menor: true } : null;
}
