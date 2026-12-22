import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { HABITACIONES } from '../viaje-cliente.models';
import { GrupoContrato, grupoCuota } from './contrato-form';

@Component({
  selector: 'app-contrato-campos',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  templateUrl: './contrato-campos.component.html',
  styleUrl: './contrato-campos.component.scss'
})
export class ContratoCamposComponent {
  private readonly fb = inject(FormBuilder);

  readonly grupo = input.required<GrupoContrato>();
  readonly habitaciones = HABITACIONES;

  agregarCuota(): void {
    this.grupo().controls.cuotas.push(grupoCuota(this.fb, 1, 'FINANCIACION'));
  }

  quitarCuota(indice: number): void {
    this.grupo().controls.cuotas.removeAt(indice);
  }

  falla(campo: 'nombrePlan' | 'tarifa' | 'incluye' | 'valorTotal'): boolean {
    const control = this.grupo().controls[campo];
    return control.touched && control.invalid;
  }
}
