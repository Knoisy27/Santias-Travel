import { Component, Inject } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

export interface SessionExpiredData {
  reason: string;
}

/** El motivo llega como texto interno; aquí se convierte en un mensaje para la persona. */
function textoDeCierre(motivo: string): { titulo: string; detalle: string } {
  if (motivo.includes('inactividad')) {
    return {
      titulo: 'Cerramos tu sesión',
      detalle: 'Pasó un buen rato sin actividad y la cerramos para proteger tu cuenta.'
    };
  }
  if (motivo.includes('por el usuario')) {
    return { titulo: 'Sesión cerrada', detalle: 'Saliste de tu cuenta. Vuelve cuando quieras.' };
  }
  return {
    titulo: 'Tu sesión terminó',
    detalle: 'Por seguridad, ingresa de nuevo para continuar.'
  };
}

@Component({
  selector: 'app-session-expired-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule, MatIconModule],
  template: `
    <div class="aviso">
      <div class="icono" aria-hidden="true"><mat-icon>lock_clock</mat-icon></div>
      <h2 mat-dialog-title>{{ texto.titulo }}</h2>
      <mat-dialog-content>
        <p>{{ texto.detalle }}</p>
      </mat-dialog-content>
      <mat-dialog-actions>
        <button mat-flat-button class="principal" (click)="goToLogin()" cdkFocusInitial>
          Iniciar sesión
        </button>
        <button mat-button class="secundario" (click)="goToHome()">
          Ir al inicio
        </button>
      </mat-dialog-actions>
    </div>
  `,
  styles: [`
    .aviso {
      padding: 28px 24px 16px;
      text-align: center;
    }

    .icono {
      width: 56px;
      height: 56px;
      margin: 0 auto;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: #fff1e6;
      color: #c2410c;
    }

    .icono mat-icon {
      width: 28px;
      height: 28px;
      font-size: 28px;
    }

    h2[mat-dialog-title] {
      margin: 0;
      padding: 16px 0 4px;
      font-size: 1.25rem;
      font-weight: 700;
      color: #111827;
    }

    h2[mat-dialog-title]::before {
      display: none;
    }

    mat-dialog-content.mat-mdc-dialog-content {
      padding: 0;
      color: #4b5563;
      line-height: 1.5;
    }

    mat-dialog-actions.mat-mdc-dialog-actions {
      flex-direction: column;
      gap: 8px;
      padding: 20px 0 0;
      min-height: 0;
    }

    button {
      width: 100%;
      height: 44px;
      margin: 0;
    }

    .principal {
      background: #1f2937;
      color: #fff;
    }

    .secundario {
      color: #4b5563;
    }
  `]
})
export class SessionExpiredDialogComponent {
  
  readonly texto: { titulo: string; detalle: string };

  constructor(
    public dialogRef: MatDialogRef<SessionExpiredDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: SessionExpiredData,
    private router: Router
  ) {
    this.texto = textoDeCierre(data.reason);
  }
  
  goToLogin(): void {
    this.dialogRef.close();
    this.router.navigate(['/login']);
  }

  goToHome(): void {
    this.dialogRef.close();
    this.router.navigate(['/']);
  }
}
