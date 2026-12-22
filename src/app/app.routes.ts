import { Routes } from '@angular/router';
import { AuthGuard } from './core/guards/auth.guard';
import { soloVisitantes } from './core/guards/solo-visitantes.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./layouts/components/main-layout/main-layout.component').then(m => m.MainLayoutComponent),
    children: [
      {
        path: '',
        loadComponent: () => import('./features/home/components/home/home.component').then(m => m.HomeComponent),
        data: { preload: true } // Preload para la página principal
      },
      {
        path: 'viajes-a-tu-medida',
        loadComponent: () => import('./features/viajes-a-tu-medida/components/viajes-a-tu-medida/viajes-a-tu-medida.component').then(m => m.ViajesATuMedidaComponent)
      },
      {
        path: 'viajes-a-tu-medida/:id',
        loadComponent: () => import('./features/viajes-a-tu-medida/components/viajes-a-tu-medida-detalle/viajes-a-tu-medida-detalle.component').then(m => m.ViajesATuMedidaDetalleComponent)
      },
      {
        path: 'viajes-grupales',
        loadComponent: () => import('./features/viajes-grupales/components/viajes-grupales/viajes-grupales.component').then(m => m.ViajesGrupalesComponent),
        data: { preload: true } // Preload para página importante
      },
      {
        path: 'viajes-grupales/:id',
        loadComponent: () => import('./features/viajes-grupales/components/viajes-grupales-detalle/viajes-grupales-detalle.component').then(m => m.ViajesGrupalesDetalleComponent)
      },
      {
        path: 'sobre-nosotros',
        loadComponent: () => import('./features/about/components/about/about.component').then(m => m.AboutComponent)
      },
      {
        path: 'contacto',
        loadComponent: () => import('./features/contact/components/contact/contact.component').then(m => m.ContactComponent)
      },
      {
        path: 'login',
        canActivate: [soloVisitantes],
        loadComponent: () => import('./features/auth/components/login/login.component').then(m => m.LoginComponent),
        data: { skipPrerender: true }
      },
      {
        path: 'registro',
        canActivate: [soloVisitantes],
        loadComponent: () => import('./features/viaje-cliente/registro/registro-viajero.component').then(m => m.RegistroViajeroComponent)
      },
      {
        path: 'mi-viaje/:id/contrato',
        canActivate: [AuthGuard],
        data: { roles: ['USER'] },
        loadComponent: () => import('./features/viaje-cliente/contrato/contrato-viaje.component').then(m => m.ContratoViajeComponent)
      },
      {
        path: 'mi-viaje',
        canActivate: [AuthGuard],
        data: { roles: ['USER'] },
        loadComponent: () => import('./features/viaje-cliente/mi-viaje/mi-viaje.component').then(m => m.MiViajeComponent)
      },
      {
        path: 'terminos',
        loadComponent: () => import('./features/legal/components/terms/terms.component').then(m => m.TermsComponent)
      },
      {
        path: 'privacidad',
        loadComponent: () => import('./features/legal/components/privacy/privacy.component').then(m => m.PrivacyComponent)
      },
      {
        path: 'admin',
        canActivate: [AuthGuard],
        data: { roles: ['ADMIN', 'AGENT'] },
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'viajes' },
          {
            path: 'viajes',
            loadComponent: () => import('./features/trips-admin/components/trips-admin.component').then(m => m.TripsAdminComponent),
            data: { skipPrerender: true }
          },
              {
                path: 'viajes/viajes-grupales',
                loadComponent: () => import('./features/trips-admin/components/viajes-grupales-form/viajes-grupales-form.component').then(m => m.ViajesGrupalesFormComponent),
                data: { skipPrerender: true }
              },
              {
                path: 'viajes/viajes-grupales/:id',
                loadComponent: () => import('./features/trips-admin/components/viajes-grupales-form/viajes-grupales-form.component').then(m => m.ViajesGrupalesFormComponent),
                data: { skipPrerender: true }
              },
              {
                path: 'viajes/viajes-individuales',
                loadComponent: () => import('./features/trips-admin/components/viajes-individuales-form/viajes-individuales-form.component').then(m => m.ViajesIndividualesFormComponent),
                data: { skipPrerender: true }
              },
              {
                path: 'viajes/viajes-individuales/:id',
                loadComponent: () => import('./features/trips-admin/components/viajes-individuales-form/viajes-individuales-form.component').then(m => m.ViajesIndividualesFormComponent),
                data: { skipPrerender: true }
              },
              {
                path: 'viajes-cliente',
                loadComponent: () => import('./features/viaje-cliente/admin/viaje-asignado-admin.component').then(m => m.ViajeAsignadoAdminComponent),
                data: { skipPrerender: true }
              }
        ]
      }
    ]
  },
  {
    path: 'mi-viaje/:id/voucher',
    canActivate: [AuthGuard],
    data: { roles: ['USER', 'ADMIN', 'AGENT'], skipPrerender: true },
    loadComponent: () => import('./features/viaje-cliente/voucher/voucher-viaje.component').then(m => m.VoucherViajeComponent)
  },
  {
    path: '**',
    redirectTo: ''
  }
];
