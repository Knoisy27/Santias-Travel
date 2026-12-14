import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AuthService, LoginRequest } from '../../../../core/services/auth.service';
import { aplicarDigito, borrarDigito, pegarDigitos, pintarDigitos } from '../../../../shared/codigo-casillas';

type VistaIngreso = 'correo' | 'codigo' | 'agencia';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, MatSnackBarModule],
  styleUrl: './login.component.scss',
  templateUrl: './login.component.html'
})
export class LoginComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly snackBar = inject(MatSnackBar);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly vista = signal<VistaIngreso>('correo');
  readonly cargando = signal(false);
  readonly segundos = signal(0);
  readonly cajas = [0, 1, 2, 3, 4, 5];
  private readonly digitos = ['', '', '', '', '', ''];
  private temporizador = 0;
  private pegando = false;

  readonly form = this.fb.nonNullable.group({
    correo: ['', [Validators.required, Validators.email]],
    codigo: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
    usuario: ['', [Validators.required, Validators.minLength(3)]],
    password: ['', [Validators.required, Validators.minLength(6)]]
  });

  constructor() {
    this.destroyRef.onDestroy(() => window.clearInterval(this.temporizador));
  }

  enviarCodigo(): void {
    const correo = this.form.controls.correo;
    correo.markAsTouched();
    if (correo.invalid || this.cargando()) {
      return;
    }
    this.cargando.set(true);
    this.authService.pedirCodigo(correo.value.trim().toLowerCase(), 'INGRESO')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.cargando.set(false);
          this.form.controls.codigo.setValue('');
          this.vista.set('codigo');
          this.iniciarCuenta();
        },
        error: (error) => {
          this.cargando.set(false);
          this.snackBar.open(this.mensaje(error, 'No se pudo enviar el código'), 'Cerrar', { duration: 5000 });
        }
      });
  }

  entrarConCodigo(): void {
    const codigo = this.form.controls.codigo.value.trim();
    if (!/^\d{6}$/.test(codigo) || this.cargando()) {
      this.form.controls.codigo.markAsTouched();
      return;
    }
    this.cargando.set(true);
    this.authService.ingresarConCodigo(this.form.controls.correo.value.trim().toLowerCase(), codigo)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => this.entrar(response),
        error: (error) => {
          this.cargando.set(false);
          this.snackBar.open(this.mensaje(error, 'El código no es válido'), 'Cerrar', { duration: 5000 });
        }
      });
  }

  entrarAgencia(): void {
    const usuario = this.form.controls.usuario;
    const password = this.form.controls.password;
    usuario.markAsTouched();
    password.markAsTouched();
    if (usuario.invalid || password.invalid || this.cargando()) {
      return;
    }
    const credentials: LoginRequest = {
      username: usuario.value.trim(),
      password: password.value
    };
    this.cargando.set(true);
    this.authService.login(credentials).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => this.entrar(response),
      error: (error) => {
        this.cargando.set(false);
        this.snackBar.open(this.mensaje(error, 'No se pudo entrar'), 'Cerrar', { duration: 5000 });
      }
    });
  }

  cambiarCorreo(): void {
    window.clearInterval(this.temporizador);
    this.segundos.set(0);
    this.vista.set('correo');
  }

  digito(event: Event, indice: number): void {
    if (this.pegando) {
      return;
    }
    const input = event.target as HTMLInputElement;
    const foco = aplicarDigito(this.digitos, indice, input.value);
    this.form.controls.codigo.setValue(this.digitos.join(''));
    pintarDigitos(input, this.digitos, foco);
  }

  pegar(event: ClipboardEvent, indice: number): void {
    event.preventDefault();
    this.pegando = true;
    const input = event.target as HTMLInputElement;
    const foco = pegarDigitos(this.digitos, indice, event.clipboardData?.getData('text') ?? '');
    this.form.controls.codigo.setValue(this.digitos.join(''));
    pintarDigitos(input, this.digitos, foco);
    queueMicrotask(() => {
      this.pegando = false;
    });
  }

  tecla(event: KeyboardEvent, indice: number): void {
    if (event.key !== 'Backspace') {
      return;
    }
    event.preventDefault();
    const input = event.target as HTMLInputElement;
    const foco = borrarDigito(this.digitos, indice, input.value.length > 0);
    this.form.controls.codigo.setValue(this.digitos.join(''));
    pintarDigitos(input, this.digitos, foco);
  }

  reloj(): string {
    const total = this.segundos();
    const minutos = Math.floor(total / 60).toString().padStart(2, '0');
    const resto = (total % 60).toString().padStart(2, '0');
    return `${minutos}:${resto}`;
  }

  private iniciarCuenta(): void {
    window.clearInterval(this.temporizador);
    this.segundos.set(600);
    this.temporizador = window.setInterval(() => {
      this.segundos.update((valor) => Math.max(0, valor - 1));
      if (this.segundos() === 0) {
        window.clearInterval(this.temporizador);
      }
    }, 1000);
  }

  private entrar(response: { nombre: string; apellido: string; rol?: string }): void {
    this.cargando.set(false);
    const pedido = this.route.snapshot.queryParams['returnUrl'];
    const destino = pedido || (response.rol?.toLowerCase() === 'user' ? '/mi-viaje' : '/');
    this.router.navigateByUrl(destino);
  }

  private mensaje(error: { error?: { message?: string } }, respaldo: string): string {
    return error?.error?.message || respaldo;
  }
}
