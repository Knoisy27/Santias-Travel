import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, AbstractControl, ValidationErrors } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { MaterialModule } from '../../../../shared/material/material.module';
import { TripsService, ViajeIndividualCreateRequest, ViajeIndividual, FileUploadResponse, UploadProgress } from '../../../../core/services/trips.service';
import { AuthService } from '../../../../core/services/auth.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject, takeUntil } from 'rxjs';

@Component({
  selector: 'app-viajes-individuales-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MaterialModule],
  templateUrl: './viajes-individuales-form.component.html',
  styleUrl: './viajes-individuales-form.component.scss'
})
export class ViajesIndividualesFormComponent implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private tripsService = inject(TripsService);
  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private snackBar = inject(MatSnackBar);
  private destroy$ = new Subject<void>();

  viajeForm: FormGroup;
  isLoading = signal(false);
  isUploadingImage = signal(false);
  isUploadingVideo = signal(false);
  imageUploadProgress = signal(0);
  videoUploadProgress = signal(0);
  selectedImageFile: File | null = null;
  selectedListadoImageFile: File | null = null;
  selectedVideoFile: File | null = null;
  videoUploadDisabled = true;
  uploadedImageUrl = signal<string | null>(null);
  uploadedListadoImageUrl = signal<string | null>(null);
  uploadedVideoUrl = signal<string | null>(null);
  
  viajeId = signal<number | null>(null);
  isEditMode = signal(false);

  constructor() {
    this.viajeForm = this.createForm();
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      const idNumber = parseInt(id, 10);
      if (!isNaN(idNumber)) {
        this.viajeId.set(idNumber);
        this.isEditMode.set(true);
        this.cargarViaje(idNumber);
      }
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  cargarViaje(id: number): void {
    this.isLoading.set(true);
    this.tripsService.getViajeIndividual(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (viaje) => {
          this.viajeForm.patchValue({
            nombre: viaje.nombre,
            descripcionCorta: viaje.descripcionCorta || '',
            descripcion: viaje.descripcion,
            valor: viaje.valor || 0,
            fechaInicio: viaje.fechaInicio ? new Date(viaje.fechaInicio.split('T')[0] + 'T00:00:00') : '',
            fechaFin: viaje.fechaFin ? new Date(viaje.fechaFin.split('T')[0] + 'T00:00:00') : '',
            estado: viaje.estado || 'A'
          });

          this.uploadedListadoImageUrl.set(viaje.imagenListadoUrl || null);
          if (viaje.imagenUrl) {
            this.uploadedImageUrl.set(viaje.imagenUrl);
          }
          if (viaje.videoUrl) {
            this.uploadedVideoUrl.set(viaje.videoUrl);
          }

          this.isLoading.set(false);
        },
        error: (error) => {
          console.error('Error al cargar viaje:', error);
          this.isLoading.set(false);
          this.snackBar.open('Error al cargar el viaje. Redirigiendo...', 'Cerrar', { duration: 3000 });
          setTimeout(() => {
            this.router.navigate(['/admin/viajes']);
          }, 2000);
        }
      });
  }

  private createForm(): FormGroup {
    return this.fb.group({
      nombre: ['', [Validators.required, Validators.maxLength(200)]],
      descripcionCorta: ['', [Validators.maxLength(500)]],
      descripcion: ['', [Validators.required, Validators.minLength(10)]], // Sin maxLength
      valor: [0, [Validators.min(0)]], // Opcional
      fechaInicio: [''], // Opcional
      fechaFin: [''], // Opcional
      estado: ['A', [Validators.required]]
    }, { validators: this.dateRangeValidator });
  }

  // Validador personalizado para fechas (solo valida si ambas están presentes)
  private dateRangeValidator(control: AbstractControl): ValidationErrors | null {
    const fechaInicio = control.get('fechaInicio')?.value;
    const fechaFin = control.get('fechaFin')?.value;

    // Solo validar si ambas fechas están presentes
    if (fechaInicio && fechaFin) {
      const inicio = new Date(fechaInicio);
      const fin = new Date(fechaFin);
      
      if (inicio >= fin) {
        return { dateRange: true };
      }
    }

    return null;
  }

  // Getter para fecha mínima (hoy)
  get minDate(): Date {
    return new Date();
  }

  onSubmit(): void {
    if (this.viajeForm.valid) {
      this.isLoading.set(true);
      const user = this.authService.user();
      if (!user) {
        this.snackBar.open('Error: Usuario no autenticado.', 'Cerrar', { duration: 3000 });
        this.isLoading.set(false);
        return;
      }

      // Subir archivos primero si hay archivos seleccionados
      this.uploadFilesAndCreateViaje(user);
    } else {
      this.markFormGroupTouched();
      this.snackBar.open('Por favor, completa todos los campos requeridos.', 'Cerrar', { duration: 3000 });
    }
  }

  private uploadFilesAndCreateViaje(user: any): void {
    const uploadPromises: Promise<string | null>[] = [];

    if (this.selectedListadoImageFile) {
      uploadPromises.push(this.uploadImagePromise(this.selectedListadoImageFile));
    } else {
      uploadPromises.push(Promise.resolve(null));
    }

    if (this.selectedImageFile) {
      uploadPromises.push(this.uploadImagePromise(this.selectedImageFile));
    } else {
      uploadPromises.push(Promise.resolve(null));
    }

    const videoPromise = this.videoUploadDisabled
      ? Promise.resolve(null)
      : (this.selectedVideoFile ? this.uploadVideoPromise(this.selectedVideoFile) : Promise.resolve(null));
    uploadPromises.push(videoPromise);

    Promise.all(uploadPromises).then(([listImageUrl, imagenUrl, videoUrl]) => {
      if (this.isEditMode() && this.viajeId()) {
        this.updateViajeIndividual(this.viajeId()!, user, listImageUrl, imagenUrl, videoUrl);
      } else {
        this.createViajeIndividual(user, listImageUrl, imagenUrl, videoUrl);
      }
    }).catch((error) => {
      this.isLoading.set(false);
      this.snackBar.open('Error al subir archivos. Intenta nuevamente.', 'Cerrar', { duration: 5000 });
      console.error('Error subiendo archivos:', error);
    });
  }

  private uploadImagePromise(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      this.tripsService.uploadViajeImage(file).subscribe({
        next: (response: any) => resolve(response.url),
        error: (error: any) => reject(error)
      });
    });
  }

  private uploadVideoPromise(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      this.tripsService.uploadViajeImage(file).subscribe({
        next: (response: any) => resolve(response.url),
        error: (error: any) => reject(error)
      });
    });
  }

  /** Fecha del calendario como LocalDateTime, sin correrla por la zona horaria. */
  private aFechaLocal(fecha: Date | string | null) {
    return fecha ? new Date(fecha).toLocaleDateString('sv-SE') + 'T00:00:00' : undefined!;
  }

  private createViajeIndividual(user: any, listImageUrl: string | null, imagenUrl: string | null, videoUrl: string | null): void {
    const formValue = this.viajeForm.value;
    const newViaje: ViajeIndividualCreateRequest = {
      nombre: formValue.nombre,
      descripcionCorta: formValue.descripcionCorta || undefined,
      descripcion: formValue.descripcion,
      valor: formValue.valor || undefined, // Opcional
      imagenListadoUrl: listImageUrl || undefined,
      imagenUrl: imagenUrl || undefined,
      videoUrl: videoUrl || undefined,
      fechaInicio: this.aFechaLocal(formValue.fechaInicio), // Opcional
      fechaFin: this.aFechaLocal(formValue.fechaFin), // Opcional
      estado: formValue.estado,
      agotado: formValue.estado === 'AGOTADO',
      modificadoPor: user.username // Para viajes individuales es String
    };

    console.log('Creando viaje individual con datos:', newViaje);
    console.log('URLs de archivos - Imagen:', imagenUrl, 'Video:', videoUrl);

    this.tripsService.createViajeIndividual(newViaje).subscribe({
      next: (response) => {
        this.isLoading.set(false);
        this.snackBar.open('Viaje individual creado exitosamente!', 'Cerrar', { duration: 3000 });
        this.router.navigate(['/admin/viajes']);
      },
      error: (error) => {
        this.isLoading.set(false);
        console.error('Error detallado al crear viaje individual:', error);
        console.error('Status:', error.status);
        console.error('Error body:', error.error);
        console.error('Headers:', error.headers);
        
        let errorMessage = 'Error al crear el viaje individual. Intenta nuevamente.';
        if (error.status === 400) {
          if (error.error && error.error.message) {
            errorMessage = `Error de validación: ${error.error.message}`;
          } else if (error.error && Array.isArray(error.error)) {
            errorMessage = `Errores de validación: ${error.error.join(', ')}`;
          } else {
            errorMessage = 'Datos inválidos. Por favor, revisa el formulario.';
          }
        } else if (error.status === 403) {
          errorMessage = 'No tienes permisos para realizar esta acción.';
        } else if (error.status === 0) {
          errorMessage = 'No se pudo conectar con el servidor. Verifica tu conexión o el backend.';
        }
        this.snackBar.open(errorMessage, 'Cerrar', { duration: 5000 });
      }
    });
  }

  private updateViajeIndividual(id: number, user: any, listImageUrl: string | null, imagenUrl: string | null, videoUrl: string | null): void {
    const formValue = this.viajeForm.value;
    const updatedViaje: ViajeIndividualCreateRequest = {
      nombre: formValue.nombre,
      descripcionCorta: formValue.descripcionCorta || undefined,
      descripcion: formValue.descripcion,
      imagenListadoUrl: listImageUrl || (this.uploadedListadoImageUrl() || undefined),
      valor: formValue.valor || undefined,
      imagenUrl: imagenUrl || (this.uploadedImageUrl() || undefined),
      videoUrl: videoUrl || (this.uploadedVideoUrl() || undefined),
      fechaInicio: this.aFechaLocal(formValue.fechaInicio),
      fechaFin: this.aFechaLocal(formValue.fechaFin),
      estado: formValue.estado,
      agotado: formValue.estado === 'AGOTADO',
      modificadoPor: user.username
    };

    console.log('Actualizando viaje individual con datos:', updatedViaje);

    this.tripsService.updateViajeIndividual(id, updatedViaje)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          this.snackBar.open('Viaje individual actualizado exitosamente!', 'Cerrar', { duration: 3000 });
              this.router.navigate(['/viajes-a-tu-medida']);
        },
        error: (error) => {
          this.isLoading.set(false);
          console.error('Error detallado al actualizar viaje individual:', error);
          
          let errorMessage = 'Error al actualizar el viaje individual. Intenta nuevamente.';
          if (error.status === 400) {
            if (error.error && error.error.message) {
              errorMessage = `Error de validación: ${error.error.message}`;
            } else if (error.error && Array.isArray(error.error)) {
              errorMessage = `Errores de validación: ${error.error.join(', ')}`;
            } else {
              errorMessage = 'Datos inválidos. Por favor, revisa el formulario.';
            }
          } else if (error.status === 403) {
            errorMessage = 'No tienes permisos para realizar esta acción.';
          } else if (error.status === 404) {
            errorMessage = 'El viaje no fue encontrado.';
          } else if (error.status === 0) {
            errorMessage = 'No se pudo conectar con el servidor. Verifica tu conexión o el backend.';
          }
          this.snackBar.open(errorMessage, 'Cerrar', { duration: 5000 });
        }
      });
  }

  onCancel(): void {
    if (this.isEditMode()) {
              this.router.navigate(['/viajes-a-tu-medida']);
    } else {
      this.router.navigate(['/admin/viajes']);
    }
  }

  private markFormGroupTouched(): void {
    Object.keys(this.viajeForm.controls).forEach(key => {
      const control = this.viajeForm.get(key);
      control?.markAsTouched();
    });
  }

  getFieldError(fieldName: string): string {
    const control = this.viajeForm.get(fieldName);
    if (control?.errors && control.touched) {
      if (control.errors['required']) {
        return `${this.getFieldLabel(fieldName)} es requerido`;
      }
      if (control.errors['maxlength']) {
        return `${this.getFieldLabel(fieldName)} no puede exceder ${control.errors['maxlength'].requiredLength} caracteres`;
      }
      if (control.errors['min']) {
        return `${this.getFieldLabel(fieldName)} debe ser mayor a ${control.errors['min'].min}`;
      }
    }

    // Verificar errores del formulario completo (para validaciones cruzadas)
    if (this.viajeForm.errors && this.viajeForm.touched) {
      if (this.viajeForm.errors['dateRange']) {
        return 'La fecha de fin debe ser posterior a la fecha de inicio';
      }
    }

    return '';
  }

  private getFieldLabel(fieldName: string): string {
    const labels: { [key: string]: string } = {
      nombre: 'Nombre',
      descripcionCorta: 'Descripción corta',
      descripcion: 'Descripción',
      valor: 'Valor',
      fechaInicio: 'Fecha de Inicio',
      fechaFin: 'Fecha de Fin',
      estado: 'Estado'
    };
    return labels[fieldName] || fieldName;
  }

  // Métodos para manejo de archivos
  onImageSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      if (this.isValidImageType(file)) {
        this.selectedImageFile = file;
        // Solo mostrar preview, no subir aún
        this.showImagePreview(file);
      } else {
        this.snackBar.open(
          'Tipo de archivo no válido. Solo se permiten JPG, PNG y WebP.',
          'Cerrar',
          { duration: 5000 }
        );
        // Limpiar el input
        event.target.value = '';
      }
    }
  }

  onListadoImageSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      if (this.isValidImageType(file)) {
        this.selectedListadoImageFile = file;
        this.showListadoImagePreview(file);
      } else {
        this.snackBar.open(
          'Tipo de archivo no válido. Solo se permiten JPG, PNG y WebP.',
          'Cerrar',
          { duration: 5000 }
        );
        event.target.value = '';
      }
    }
  }

  onVideoSelected(event: any): void {
    if (this.videoUploadDisabled) {
      return;
    }

    const file = event.target.files[0];
    if (file) {
      if (this.isValidVideoType(file)) {
        this.selectedVideoFile = file;
        this.showVideoPreview(file);
      } else {
        this.snackBar.open(
          'Tipo de archivo no válido. Solo se permiten MP4 y WebM.',
          'Cerrar',
          { duration: 5000 }
        );
        event.target.value = '';
      }
    }
  }

  removeImage(): void {
    this.selectedImageFile = null;
    this.uploadedImageUrl.set(null);
    this.imageUploadProgress.set(0);
  }

  removeListadoImage(): void {
    this.selectedListadoImageFile = null;
    this.uploadedListadoImageUrl.set(null);
  }

  removeVideo(): void {
    this.selectedVideoFile = null;
    this.uploadedVideoUrl.set(null);
    this.videoUploadProgress.set(0);
  }

  // Métodos para mostrar previews
  private showImagePreview(file: File): void {
    const reader = new FileReader();
    reader.onload = (e: any) => {
      this.uploadedImageUrl.set(e.target.result);
    };
    reader.readAsDataURL(file);
  }

  private showVideoPreview(file: File): void {
    const reader = new FileReader();
    reader.onload = (e: any) => {
      this.uploadedVideoUrl.set(e.target.result);
    };
    reader.readAsDataURL(file);
  }

  private showListadoImagePreview(file: File): void {
    const reader = new FileReader();
    reader.onload = (e: any) => {
      this.uploadedListadoImageUrl.set(e.target.result);
    };
    reader.readAsDataURL(file);
  }

  // Métodos de validación de tipos de archivo
  private isValidImageType(file: File): boolean {
    const validImageTypes = [
      'image/jpeg',
      'image/png', 
      'image/webp'
    ];
    return validImageTypes.includes(file.type);
  }

  private isValidVideoType(file: File): boolean {
    const validVideoTypes = [
      'video/mp4',
      'video/webm'
    ];
    return validVideoTypes.includes(file.type);
  }
}
