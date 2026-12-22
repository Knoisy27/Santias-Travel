import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AcompananteVista,
  CrearViaje,
  DatosContrato,
  DatosPersona,
  Ficha,
  SolicitudCambio,
  RegistroViajero,
  ViajeDetalle,
  ViajeResumen,
  ViajeroOpcion,
  VoucherViaje
} from './viaje-cliente.models';

export type DatosAcompanante = Omit<AcompananteVista, 'id' | 'tipoDocumentoEtiqueta' | 'fotosRequeridas' | 'fotosSubidas' | 'faltaFrente' | 'faltaReverso' | 'pideFotoPasaporte' | 'faltaPasaporte'>;

@Injectable({ providedIn: 'root' })
export class ViajeClienteService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  pedirCodigo(correo: string, proposito: 'REGISTRO' | 'INGRESO'): Observable<{ mensaje: string }> {
    return this.http.post<{ mensaje: string }>(`${this.base}/auth/codigo`, { correo, proposito });
  }

  registrar(datos: RegistroViajero, frente: File, reverso: File | null): Observable<{ correo: string; mensaje: string }> {
    return this.http.post<{ correo: string; mensaje: string }>(
      `${this.base}/auth/registro`,
      this.formulario(datos, frente, reverso)
    );
  }

  viajeros(): Observable<ViajeroOpcion[]> {
    return this.http.get<ViajeroOpcion[]>(`${this.base}/viajeros`);
  }

  crear(datos: CrearViaje): Observable<ViajeDetalle> {
    return this.http.post<ViajeDetalle>(`${this.base}/viajes-asignados`, datos);
  }

  listar(): Observable<ViajeResumen[]> {
    return this.http.get<ViajeResumen[]>(`${this.base}/viajes-asignados`);
  }

  mios(): Observable<ViajeResumen[]> {
    return this.http.get<ViajeResumen[]>(`${this.base}/viajes-asignados/mios`);
  }

  detalle(id: number): Observable<ViajeDetalle> {
    return this.http.get<ViajeDetalle>(`${this.base}/viajes-asignados/${id}`);
  }

  voucher(id: number): Observable<VoucherViaje> {
    return this.http.get<VoucherViaje>(`${this.base}/viajes-asignados/${id}/voucher`);
  }

  subirDocumentoAgencia(id: number, tipo: string, file: File): Observable<string> {
    const form = new FormData();
    form.append('file', file);
    const params = new HttpParams().set('tipo', tipo);
    return this.http.post(`${this.base}/viajes-asignados/${id}/documentos`, form, {
      params,
      responseType: 'text'
    });
  }

  agregarAcompanante(id: number, datos: DatosAcompanante): Observable<ViajeDetalle> {
    return this.http.post<ViajeDetalle>(`${this.base}/viajes-asignados/${id}/acompanantes`, datos);
  }

  visibilidadVoucher(id: number, visible: boolean): Observable<ViajeDetalle> {
    const params = new HttpParams().set('visible', String(visible));
    return this.http.post<ViajeDetalle>(`${this.base}/viajes-asignados/${id}/voucher-visible`, null, { params });
  }

  registrarNovedad(id: number, datos: { motivo: string; estado: string; fechaSalida: string; fechaRegreso: string }): Observable<ViajeDetalle> {
    return this.http.post<ViajeDetalle>(`${this.base}/viajes-asignados/${id}/novedad`, datos);
  }

  firmar(id: number, firma: Blob): Observable<ViajeDetalle> {
    const form = new FormData();
    form.append('firma', firma, 'firma.png');
    return this.http.post<ViajeDetalle>(`${this.base}/viajes-asignados/${id}/firma`, form);
  }

  subirFotoAcompanante(id: number, idAcompanante: number, lado: string, file: File): Observable<ViajeDetalle> {
    const form = new FormData();
    form.append('file', file);
    const params = new HttpParams().set('lado', lado);
    return this.http.post<ViajeDetalle>(
      `${this.base}/viajes-asignados/${id}/acompanantes/${idAcompanante}/documento`,
      form,
      { params }
    );
  }

  archivo(id: number, tipo: string, acompananteId?: number): Observable<Blob> {
    let params = new HttpParams().set('tipo', tipo);
    if (acompananteId != null) {
      params = params.set('acompananteId', String(acompananteId));
    }
    return this.http.get(`${this.base}/viajes-asignados/${id}/archivo`, {
      params,
      responseType: 'blob'
    });
  }

  actualizarContrato(id: number, datos: DatosContrato): Observable<ViajeDetalle> {
    return this.http.put<ViajeDetalle>(`${this.base}/viajes-asignados/${id}/contrato`, datos);
  }

  ficha(idViajero: number): Observable<Ficha> {
    return this.http.get<Ficha>(`${this.base}/viajeros/${idViajero}/ficha`);
  }

  editarPersona(idViajero: number, idAcompanante: number | null, datos: DatosPersona): Observable<Ficha> {
    let params = new HttpParams();
    if (idAcompanante != null) {
      params = params.set('idAcompanante', String(idAcompanante));
    }
    return this.http.put<Ficha>(`${this.base}/viajeros/${idViajero}/datos`, datos, { params });
  }

  misDatos(): Observable<Ficha> {
    return this.http.get<Ficha>(`${this.base}/mis-datos`);
  }

  solicitarCambio(idAcompanante: number | null, datos: DatosPersona, comentario: string | null): Observable<unknown> {
    return this.http.post(`${this.base}/mis-datos/solicitudes`, { idAcompanante, datos, comentario });
  }

  solicitudesPendientes(): Observable<SolicitudCambio[]> {
    return this.http.get<SolicitudCambio[]>(`${this.base}/solicitudes-cambio`);
  }

  resolverSolicitud(id: number, aprobar: boolean, respuesta: string | null): Observable<void> {
    return this.http.post<void>(`${this.base}/solicitudes-cambio/${id}/resolver`, { aprobar, respuesta });
  }

  private formulario(datos: RegistroViajero, frente: File, reverso: File | null): FormData {
    const form = new FormData();
    form.append('datos', new Blob([JSON.stringify(datos)], { type: 'application/json' }));
    form.append('frente', frente);
    if (reverso) {
      form.append('reverso', reverso);
    }
    return form;
  }
}

export function mensajeError(error: HttpErrorResponse): string {
  const cuerpo = error.error;
  if (cuerpo && Array.isArray(cuerpo.error) && cuerpo.error.length > 0) {
    return String(cuerpo.error[0]);
  }
  if (typeof cuerpo?.message === 'string' && cuerpo.message && cuerpo.message !== 'Invalid request') {
    return cuerpo.message;
  }
  if (error.status === 0) {
    return 'No se puede conectar con el servidor.';
  }
  return 'No se pudo completar la operación.';
}
