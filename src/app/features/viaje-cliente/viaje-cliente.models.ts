import { AbstractControl, ValidationErrors } from '@angular/forms';

export interface RegistroViajero {
  nombres: string;
  apellidos: string;
  tipoDocumento: string;
  numeroDocumento: string;
  fechaNacimiento: string;
  celular: string;
  correo: string;
  codigo: string;
  aceptoTerminos: boolean;
}

export interface ViajeroOpcion {
  idViajero: number;
  nombres: string;
  apellidos: string;
  correo: string;
  numeroDocumento: string;
  tipoDocumento: string;
  fechaRegistro: string;
  fotosCompletas: boolean;
}

export interface ViajeResumen {
  id: number;
  destino: string;
  fechaSalida: string;
  fechaRegreso: string;
  ciclo: string;
  hospedaje: string;
  valorTotal: number;
  codigoVoucher: string;
  titular: string;
  cotizacionCargada: boolean;
  contratoCargado: boolean;
  estadoCuentaCargado: boolean;
  estado: string;
  cerrado: boolean;
  idViajero: number;
  numeroDocumento: string;
  voucherVisible: boolean;
  firmado: boolean;
  fechaSalidaContratada: string;
  fechaRegresoContratada: string;
}

export interface PersonaVista {
  nombres: string;
  apellidos: string;
  tipoDocumento: string;
  tipoDocumentoEtiqueta: string;
  numeroDocumento: string;
  pasaporte: string;
  fechaNacimiento: string;
  celular: string;
  correo: string;
}

export interface AcompananteVista {
  id: number;
  nombres: string;
  apellidos: string;
  tipoDocumento: string;
  tipoDocumentoEtiqueta: string;
  numeroDocumento: string;
  pasaporte: string;
  fechaNacimiento: string;
  celular: string;
  correo: string;
  fotosRequeridas: number;
  fotosSubidas: number;
  faltaFrente: boolean;
  faltaReverso: boolean;
  pideFotoPasaporte: boolean;
  faltaPasaporte: boolean;
}

export interface ViajeDetalle {
  id: number;
  destino: string;
  fechaSalida: string;
  fechaRegreso: string;
  ciclo: string;
  ciudadSalida: string;
  ciudadDestino: string;
  hospedaje: string;
  traslado: boolean;
  trasladoEtiqueta: string;
  tipoAlimentacion: string;
  alimentacionEtiqueta: string;
  detalleAlimentacion: string | null;
  tour: string | null;
  asistenciaMedica: boolean;
  asistenciaEtiqueta: string;
  vueloIda: boolean;
  vueloRegreso: boolean;
  vuelosEtiqueta: string;
  acomodacion: string;
  acomodacionEtiqueta: string;
  valorTotal: number;
  codigoVoucher: string;
  cotizacionCargada: boolean;
  contratoCargado: boolean;
  estadoCuentaCargado: boolean;
  titular: PersonaVista;
  documentosRequeridos: number;
  documentosSubidos: number;
  documentosCompletos: boolean;
  acompanantes: AcompananteVista[];
  alcance: string;
  estado: string;
  vigente: boolean;
  lineaCambio: string | null;
  voucherVisible: boolean;
  firmado: boolean;
  firmadoEn: string | null;
}

export interface VoucherViaje {
  viaje: ViajeDetalle;
  agencia: string;
  nit: string;
  rnt: string;
  direccion: string;
  telefono: string;
}

export interface CrearViaje {
  idViajero: number;
  destino: string;
  alcance: string;
  fechaSalida: string;
  fechaRegreso: string;
  ciudadSalida: string;
  ciudadDestino: string;
  hospedaje: string;
  traslado: boolean;
  tipoAlimentacion: string;
  detalleAlimentacion: string | null;
  tour: string | null;
  asistenciaMedica: boolean;
  vueloIda: boolean;
  vueloRegreso: boolean;
  acomodacion: string;
  valorTotal: number;
}

export const TIPOS_DOCUMENTO = [
  { value: 'CC', label: 'Cédula de ciudadanía' },
  { value: 'CE', label: 'Cédula de extranjería' },
  { value: 'TI', label: 'Tarjeta de identidad' },
  { value: 'RC', label: 'Registro civil' },
  { value: 'PASAPORTE', label: 'Pasaporte' },
  { value: 'PPT', label: 'Permiso por protección temporal' }
];

export const TIPOS_TITULAR = TIPOS_DOCUMENTO.filter((tipo) => tipo.value !== 'TI' && tipo.value !== 'RC');

export const TIPOS_ALIMENTACION = [
  { value: 'DESAYUNO', label: 'Desayuno' },
  { value: 'DESAYUNO_CENA', label: 'Desayuno y cena' },
  { value: 'PENSION_SIN_BEBIDAS', label: 'Desayuno, almuerzo y cena sin bebidas' },
  { value: 'ALL_INCLUSIVE', label: 'Todo incluido' }
];

export const ACOMODACIONES = [
  { value: 'SENCILLA', label: 'Sencilla' },
  { value: 'DOBLE', label: 'Doble' },
  { value: 'MULTIPLE', label: 'Múltiple' }
];

export function fotosRequeridas(tipo: string): number {
  if (tipo === 'CC' || tipo === 'CE' || tipo === 'TI') {
    return 2;
  }
  if (tipo === 'RC' || tipo === 'PASAPORTE' || tipo === 'PPT') {
    return 1;
  }
  return 0;
}

export function describirCiclo(salida: string, regreso: string): string | null {
  if (!salida || !regreso) {
    return null;
  }
  const inicio = new Date(`${salida}T00:00:00`);
  const fin = new Date(`${regreso}T00:00:00`);
  const noches = Math.round((fin.getTime() - inicio.getTime()) / 86400000);
  if (Number.isNaN(noches) || noches < 0) {
    return null;
  }
  const dias = noches + 1;
  const textoDias = dias === 1 ? '1 día' : `${dias} días`;
  const textoNoches = noches === 1 ? '1 noche' : `${noches} noches`;
  return `${textoDias} y ${textoNoches}`;
}

export function pesos(valor: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0
  }).format(valor);
}

export function fechaLarga(iso: string): string {
  const fecha = new Date(`${iso}T00:00:00`);
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'long' }).format(fecha);
}

const FORMATOS_DOCUMENTO: Record<string, RegExp> = {
  CC: /^\d{5,10}$/,
  CE: /^\d{3,10}$/,
  TI: /^\d{7,11}$/,
  RC: /^\d{7,11}$/,
  PPT: /^\d{5,15}$/,
  PASAPORTE: /^[A-Z0-9]{5,20}$/
};

/** Quita espacios, puntos y guiones; el back aplica la misma limpieza y el mismo formato. */
export function normalizarDocumento(numero: string): string {
  return (numero ?? '').trim().replace(/[\s.\-]/g, '').toUpperCase();
}

export function mensajeFormatoDocumento(tipo: string): string {
  return tipo === 'PASAPORTE'
    ? 'El pasaporte solo lleva letras y números (5 a 20)'
    : 'Escribe solo los dígitos del documento';
}

/** Valida el número contra el tipo elegido en el mismo formulario. */
export function formatoDocumento(control: AbstractControl): ValidationErrors | null {
  const tipo = control.parent?.get('tipoDocumento')?.value as string | undefined;
  const valor = control.value as string;
  const formato = tipo ? FORMATOS_DOCUMENTO[tipo] : undefined;
  if (!formato || !valor) {
    return null;
  }
  return formato.test(normalizarDocumento(valor)) ? null : { formato: true };
}
