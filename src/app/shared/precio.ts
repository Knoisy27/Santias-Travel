const FORMATO_PESOS = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0
});

/** Formato único de precios en todo el sitio, p. ej. "$ 6.230.000". */
export function formatearPesos(valor?: number | null): string {
  if (valor === null || valor === undefined || isNaN(valor)) {
    return '';
  }
  return FORMATO_PESOS.format(valor);
}
