import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, input, output } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  DatosPersona,
  formatoDocumento,
  mensajeFormatoDocumento,
  normalizarDocumento,
  TIPOS_DOCUMENTO
} from '../viaje-cliente.models';

/** Formulario de una persona: la agencia edita con él y el viajero pide el cambio. */
@Component({
  selector: 'app-persona-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  templateUrl: './persona-form.component.html',
  styleUrl: './datos.scss'
})
export class PersonaFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly inicial = input.required<DatosPersona>();
  readonly textoBoton = input('Guardar cambios');
  readonly conComentario = input(false);
  readonly ocupado = input(false);
  readonly enviar = output<{ datos: DatosPersona; comentario: string | null }>();
  readonly cancelar = output<void>();
  readonly tipos = TIPOS_DOCUMENTO;

  readonly form = this.fb.nonNullable.group({
    nombres: ['', [Validators.required, Validators.maxLength(100)]],
    apellidos: ['', [Validators.required, Validators.maxLength(100)]],
    tipoDocumento: ['', Validators.required],
    numeroDocumento: ['', [Validators.required, Validators.maxLength(30), formatoDocumento]],
    pasaporte: ['', Validators.maxLength(30)],
    fechaNacimiento: ['', Validators.required],
    celular: ['', [Validators.required, Validators.maxLength(20)]],
    correo: ['', [Validators.required, Validators.email, Validators.maxLength(100)]],
    comentario: ['', Validators.maxLength(500)]
  });

  ngOnInit(): void {
    const datos = this.inicial();
    this.form.patchValue({ ...datos, pasaporte: datos.pasaporte ?? '' });
    this.form.controls.tipoDocumento.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.form.controls.numeroDocumento.updateValueAndValidity());
  }

  mensajeDocumento(): string {
    const control = this.form.controls.numeroDocumento;
    return control.touched && control.hasError('formato')
      ? mensajeFormatoDocumento(this.form.controls.tipoDocumento.value)
      : '';
  }

  falla(campo: keyof DatosPersona): boolean {
    const control = this.form.controls[campo];
    return control.touched && control.invalid;
  }

  guardar(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.ocupado()) {
      return;
    }
    const { comentario, ...datos } = this.form.getRawValue();
    this.enviar.emit({
      datos: { ...datos, numeroDocumento: normalizarDocumento(datos.numeroDocumento) },
      comentario: comentario.trim() || null
    });
  }
}
