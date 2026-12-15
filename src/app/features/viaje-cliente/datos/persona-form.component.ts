import { ChangeDetectionStrategy, Component, OnInit, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DatosPersona, TIPOS_DOCUMENTO } from '../viaje-cliente.models';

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
    numeroDocumento: ['', [Validators.required, Validators.maxLength(30)]],
    pasaporte: ['', Validators.maxLength(30)],
    fechaNacimiento: ['', Validators.required],
    celular: ['', [Validators.required, Validators.maxLength(20)]],
    correo: ['', [Validators.required, Validators.email, Validators.maxLength(100)]],
    comentario: ['', Validators.maxLength(500)]
  });

  ngOnInit(): void {
    const datos = this.inicial();
    this.form.patchValue({ ...datos, pasaporte: datos.pasaporte ?? '' });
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
    this.enviar.emit({ datos, comentario: comentario.trim() || null });
  }
}
