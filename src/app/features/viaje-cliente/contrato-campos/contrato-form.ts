import { FormArray, FormBuilder, FormControl, Validators } from '@angular/forms';
import { DatosContrato } from '../viaje-cliente.models';

export function grupoCuota(fb: FormBuilder, cantidad = 1, tipo = 'INICIAL', valor: number | null = null) {
  return fb.group({
    cantidad: [cantidad as number | null, [Validators.required, Validators.min(1), Validators.max(120)]],
    tipo: [tipo, Validators.required],
    valor: [valor, [Validators.required, Validators.min(0.01)]]
  });
}

export function grupoContrato(fb: FormBuilder) {
  return fb.group({
    nombrePlan: ['', [Validators.required, Validators.maxLength(200)]],
    tarifa: ['', [Validators.required, Validators.maxLength(100)]],
    moneda: ['COP', Validators.required],
    incluye: ['', [Validators.required, Validators.maxLength(4000)]],
    noIncluye: ['', Validators.maxLength(4000)],
    habitaciones: fb.array(
      [0, 0, 0, 0, 0, 0].map(() => new FormControl(0, [Validators.min(0), Validators.max(100)]))
    ),
    cuotas: fb.array([grupoCuota(fb)]),
    valorTotal: [null as number | null, [Validators.required, Validators.min(0)]]
  });
}

export type GrupoContrato = ReturnType<typeof grupoContrato>;

export function sinHabitaciones(grupo: GrupoContrato): boolean {
  return grupo.controls.habitaciones.controls.every((control) => !Number(control.value));
}

export function leerContrato(grupo: GrupoContrato): DatosContrato {
  const valor = grupo.getRawValue();
  return {
    nombrePlan: valor.nombrePlan!.trim(),
    tarifa: valor.tarifa!.trim(),
    moneda: valor.moneda!,
    incluye: valor.incluye!.trim(),
    noIncluye: valor.noIncluye?.trim() || null,
    habitaciones: valor.habitaciones.map((cantidad) => Number(cantidad) || 0),
    cuotas: valor.cuotas.map((cuota) => ({
      cantidad: Number(cuota.cantidad),
      tipo: cuota.tipo!,
      valor: Number(cuota.valor)
    })),
    valorTotal: Number(valor.valorTotal)
  };
}

export function reiniciarContrato(fb: FormBuilder, grupo: GrupoContrato, datos?: DatosContrato): void {
  const cuotas = grupo.controls.cuotas as FormArray;
  cuotas.clear();
  for (const cuota of datos?.cuotas?.length ? datos.cuotas : [null]) {
    cuotas.push(cuota ? grupoCuota(fb, cuota.cantidad, cuota.tipo, cuota.valor) : grupoCuota(fb));
  }
  grupo.reset({
    nombrePlan: datos?.nombrePlan ?? '',
    tarifa: datos?.tarifa ?? '',
    moneda: datos?.moneda || 'COP',
    incluye: datos?.incluye ?? '',
    noIncluye: datos?.noIncluye ?? '',
    habitaciones: datos?.habitaciones?.length === 6 ? datos.habitaciones : [0, 0, 0, 0, 0, 0],
    cuotas: cuotas.getRawValue(),
    valorTotal: datos ? datos.valorTotal : null
  });
}
