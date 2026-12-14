import { Injectable, Provider } from '@angular/core';
import { DateAdapter, MAT_DATE_FORMATS, MAT_DATE_LOCALE, MAT_NATIVE_DATE_FORMATS, NativeDateAdapter } from '@angular/material/core';

/** Fechas en día/mes/año. El adaptador nativo interpreta lo escrito como mes/día. */
@Injectable()
export class FechaDmyAdapter extends NativeDateAdapter {
  override parse(value: unknown): Date | null {
    if (typeof value !== 'string') {
      return value instanceof Date ? value : null;
    }
    const texto = value.trim();
    if (!texto) {
      return null;
    }
    const partes = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(texto);
    if (!partes) {
      return this.invalid();
    }
    const [, dia, mes, anio] = partes.map(Number);
    const fecha = new Date(anio, mes - 1, dia);
    // Date acepta 31/02 y lo corre a marzo
    return fecha.getDate() === dia && fecha.getMonth() === mes - 1 ? fecha : this.invalid();
  }
}

export const FECHA_DMY_PROVIDERS: Provider[] = [
  { provide: MAT_DATE_LOCALE, useValue: 'es-CO' },
  { provide: DateAdapter, useClass: FechaDmyAdapter },
  {
    provide: MAT_DATE_FORMATS,
    useValue: {
      ...MAT_NATIVE_DATE_FORMATS,
      display: {
        ...MAT_NATIVE_DATE_FORMATS.display,
        dateInput: { day: '2-digit', month: '2-digit', year: 'numeric' }
      }
    }
  }
];
