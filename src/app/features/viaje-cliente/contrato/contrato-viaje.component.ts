import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { fechaLarga, ViajeDetalle } from '../viaje-cliente.models';
import { mensajeError, ViajeClienteService } from '../viaje-cliente.service';

@Component({
  selector: 'app-contrato-viaje',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatSnackBarModule],
  templateUrl: './contrato-viaje.component.html',
  styleUrl: './contrato-viaje.component.scss'
})
export class ContratoViajeComponent {
  private readonly viajeService = inject(ViajeClienteService);
  private readonly route = inject(ActivatedRoute);
  private readonly snack = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);
  private readonly lienzo = viewChild<ElementRef<HTMLCanvasElement>>('lienzo');

  readonly viaje = signal<ViajeDetalle | null>(null);
  readonly enviando = signal(false);
  readonly errorFirma = signal('');
  readonly fechaLarga = fechaLarga;
  private trazado = false;
  private dibujando = false;

  constructor() {
    inject(Title).setTitle('Contrato | Santias Travel');
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.viajeService.detalle(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (dato) => this.viaje.set(dato),
      error: (error) => this.snack.open(mensajeError(error), 'Cerrar', { duration: 5000 })
    });
  }

  prepararLienzo(): void {
    const canvas = this.lienzo()?.nativeElement;
    if (!canvas) {
      return;
    }
    const contexto = canvas.getContext('2d');
    if (!contexto) {
      return;
    }
    contexto.fillStyle = '#ffffff';
    contexto.fillRect(0, 0, canvas.width, canvas.height);
    contexto.strokeStyle = '#1a1b20';
    contexto.lineWidth = 2.2;
    contexto.lineCap = 'round';
  }

  iniciar(event: PointerEvent): void {
    const canvas = this.lienzo()?.nativeElement;
    const contexto = canvas?.getContext('2d');
    if (!canvas || !contexto) {
      return;
    }
    canvas.setPointerCapture(event.pointerId);
    contexto.strokeStyle = '#1a1b20';
    contexto.lineWidth = 2.2;
    contexto.lineCap = 'round';
    this.dibujando = true;
    contexto.beginPath();
    contexto.moveTo(this.punto(event, canvas).x, this.punto(event, canvas).y);
  }

  trazar(event: PointerEvent): void {
    if (!this.dibujando) {
      return;
    }
    const canvas = this.lienzo()?.nativeElement;
    const contexto = canvas?.getContext('2d');
    if (!canvas || !contexto) {
      return;
    }
    const punto = this.punto(event, canvas);
    contexto.lineTo(punto.x, punto.y);
    contexto.stroke();
    this.trazado = true;
    this.errorFirma.set('');
  }

  soltar(): void {
    this.dibujando = false;
  }

  limpiar(): void {
    this.trazado = false;
    this.errorFirma.set('');
    this.prepararLienzo();
  }

  firmar(): void {
    const viaje = this.viaje();
    const canvas = this.lienzo()?.nativeElement;
    if (!viaje || this.enviando()) {
      return;
    }
    if (viaje.firmado) {
      this.errorFirma.set('El contrato ya está firmado');
      return;
    }
    if (!this.trazado || !canvas) {
      this.errorFirma.set('Firma en el recuadro antes de continuar');
      return;
    }
    this.enviando.set(true);
    canvas.toBlob((blob) => {
      if (!blob) {
        this.enviando.set(false);
        this.errorFirma.set('La firma no se pudo leer');
        return;
      }
      this.viajeService.firmar(viaje.id, blob).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (actualizado) => {
          this.enviando.set(false);
          this.viaje.set(actualizado);
        },
        error: (error) => {
          this.enviando.set(false);
          this.errorFirma.set(mensajeError(error));
        }
      });
    }, 'image/png');
  }

  verPdf(): void {
    const viaje = this.viaje();
    if (!viaje) {
      return;
    }
    this.viajeService.archivo(viaje.id, 'contrato').subscribe({
      next: (blob) => window.open(URL.createObjectURL(blob), '_blank'),
      error: () => this.errorFirma.set('No se pudo abrir el contrato')
    });
  }

  hora(iso: string): string {
    const fecha = new Date(iso);
    return new Intl.DateTimeFormat('es-CO', {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: 'America/Bogota'
    }).format(fecha);
  }

  private punto(event: PointerEvent, canvas: HTMLCanvasElement): { x: number; y: number } {
    const caja = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - caja.left) * (canvas.width / caja.width),
      y: (event.clientY - caja.top) * (canvas.height / caja.height)
    };
  }
}
