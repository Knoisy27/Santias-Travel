export function aplicarDigito(digitos: string[], indice: number, crudo: string): number {
  const valor = crudo.replace(/\D/g, '').slice(-1);
  digitos[indice] = valor;
  return valor ? Math.min(indice + 1, digitos.length - 1) : indice;
}

export function pegarDigitos(digitos: string[], indice: number, texto: string): number {
  const limpio = texto.replace(/\D/g, '');
  if (!limpio) {
    return indice;
  }
  const cantidad = Math.min(limpio.length, digitos.length - indice);
  for (let i = 0; i < cantidad; i++) {
    digitos[indice + i] = limpio[i];
  }
  return Math.min(indice + cantidad, digitos.length - 1);
}

export function borrarDigito(digitos: string[], indice: number, tieneValor: boolean): number {
  if (tieneValor) {
    digitos[indice] = '';
    return indice;
  }
  if (indice === 0) {
    return 0;
  }
  digitos[indice - 1] = '';
  return indice - 1;
}

export function pintarDigitos(origen: HTMLInputElement, digitos: string[], foco: number): void {
  const cajas = origen.parentElement?.querySelectorAll('input');
  if (!cajas) {
    return;
  }
  cajas.forEach((caja, i) => {
    caja.value = digitos[i] ?? '';
  });
  cajas[foco]?.focus();
}
