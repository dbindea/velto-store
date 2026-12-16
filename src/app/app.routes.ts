import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { publicGuard } from './core/guards/public.guard';
import { permissionGuard } from './core/guards/permission.guard';
import { ROUTE_PERMISSIONS } from '@shared/utils/permissions.util';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full'
  },
  {
    path: 'login',
    data: { precargar: false },
    loadComponent: () => import('./login/login.component').then(m => m.LoginComponent),
    canActivate: [publicGuard]
  },
  {
    path: 'sign-contract/:token',
    data: { precargar: false },
    /**
     * ⚠️ **Lo que va en `title` es una CLAVE i18n**, y la resuelve
     * `TituloDeLaPantalla`. Las cuatro rutas de cliente lo llevan porque sin él
     * heredan el `<title>` del backoffice: ver la nota de esa estrategia.
     *
     * Reutiliza la clave que ya pinta la cabecera de la pantalla en vez de
     * estrenar una `pageTitle` con el mismo texto en tres idiomas. Nueve
     * cadenas duplicadas que `i18n:audit` no puede cazar —las dos claves
     * existirían y la paridad cuadraría— son peor que una compartida.
     */
    title: 'contracts.sign.title',
    loadComponent: () => import('./features/contracts/pages/sign-contract/sign-contract.component').then(m => m.SignContractComponent)
  },
  /**
   * Customer-facing document links. PUBLIC on purpose — a customer must never
   * be asked to log in to read their own quote.
   *
   * Normally Hosting rewrites `/d/**` to the `documentLink` function and this
   * route is never reached. It exists so that a missing rewrite degrades into
   * an extra redirect instead of a login screen.
   */
  {
    path: 'd/:id',
    data: { precargar: false },
    loadComponent: () => import('./features/documents/document-redirect.component').then(m => m.DocumentRedirectComponent)
  },
  /**
   * Pago desde el móvil del cliente. PÚBLICA, y va **antes** del bloque con
   * `authGuard` para que el router la resuelva primero: pedirle a un cliente
   * que inicie sesión para pagar es pedirle que no pague.
   *
   * El id del pago es el secreto, como en `/d/…`. La function que hay detrás
   * devuelve solo importe, concepto y marca.
   */
  /**
   * Verificación de un contrato desde su QR o su código impreso (N-9). PÚBLICA
   * y **antes** del bloque con `authGuard`: quien escanea el QR de un contrato
   * en papel no tiene cuenta ni tiene por qué tenerla.
   *
   * La ruta sin código sirve para teclearlo a mano, que es la salida de quien
   * lo copia mal de un papel.
   *
   * ⚠️ La function que hay detrás devuelve cinco datos y **ningún dato
   * personal**: un contrato olvidado en un mostrador no puede convertirse en la
   * ficha de nadie.
   */
  {
    path: 'v',
    data: { precargar: false },
    title: 'contracts.verify.subtitle',
    loadComponent: () => import('./features/contracts/pages/contract-verify/contract-verify.component').then(m => m.ContractVerifyComponent)
  },
  {
    path: 'v/:code',
    data: { precargar: false },
    title: 'contracts.verify.subtitle',
    loadComponent: () => import('./features/contracts/pages/contract-verify/contract-verify.component').then(m => m.ContractVerifyComponent)
  },
  {
    path: 'pay/:paymentId',
    data: { precargar: false },
    /**
     * ⚠️ **Es la ÚNICA de las cuatro con clave propia**, y tiene motivo: la
     * cabecera de la pantalla dice «Pago seguro» y la pestaña tiene que decir
     * de qué pago se trata, porque es lo que se lee en la lista de pestañas del
     * móvil y lo que previsualiza WhatsApp. Las otras tres reutilizan la clave
     * de su propia cabecera.
     */
    title: 'payments.checkout.pageTitle',
    loadComponent: () => import('./features/payments/pages/payment-checkout/payment-checkout.component').then(m => m.PaymentCheckoutComponent)
  },
  {
    path: '',
    loadComponent: () => import('./layout/private-layout/private-layout.component').then(m => m.PrivateLayoutComponent),
    canActivate: [authGuard],
    children: [
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent)
      },
      {
        path: 'calendar',
        loadComponent: () => import('./features/calendar/calendar.component').then(m => m.CalendarComponent)
      },
      {
        path: 'reservations',
        loadComponent: () => import('./features/reservations/reservations.component').then(m => m.ReservationsComponent),
        children: [
          {
            path: '',
            loadComponent: () => import('./features/reservations/pages/reservation-list/reservation-list.component').then(m => m.ReservationListComponent)
          },
          {
            path: 'new',
            loadComponent: () => import('./features/reservations/pages/reservation-create/reservation-create.component').then(m => m.ReservationCreateComponent)
          },
          // ⚠️ `:id/edit` va ANTES que `:id`. Al revés, `:id` captura «edit»
          // como si fuera el id de una reserva y la pantalla de edición no se
          // alcanza nunca — es la misma trampa de orden que el rewrite `/d/**`
          // delante del catch-all de la SPA en `firebase.json`.
          {
            path: ':id/edit',
            loadComponent: () => import('./features/reservations/pages/reservation-edit/reservation-edit.component').then(m => m.ReservationEditComponent)
          },
          {
            path: ':id',
            loadComponent: () => import('./features/reservations/pages/reservation-detail/reservation-detail.component').then(m => m.ReservationDetailComponent)
          }
        ]
      },
      {
        path: 'vehicles',
        loadComponent: () => import('./features/vehicles/vehicles.component').then(m => m.VehiclesComponent),
        children: [
          {
            path: '',
            loadComponent: () => import('./features/vehicles/pages/vehicle-list/vehicle-list.component').then(m => m.VehicleListComponent)
          },
          {
            path: 'new',
            loadComponent: () => import('./features/vehicles/pages/vehicle-form/vehicle-form.component').then(m => m.VehicleFormComponent)
          },
          {
            path: ':id',
            loadComponent: () => import('./features/vehicles/pages/vehicle-detail/vehicle-detail.component').then(m => m.VehicleDetailComponent)
          },
          {
            path: ':id/edit',
            loadComponent: () => import('./features/vehicles/pages/vehicle-form/vehicle-form.component').then(m => m.VehicleFormComponent)
          }
        ]
      },
      {
        path: 'clients',
        loadComponent: () => import('./features/clients/clients.component').then(m => m.ClientsComponent),
        children: [
          {
            path: '',
            loadComponent: () => import('./features/clients/pages/client-list/client-list.component').then(m => m.ClientListComponent)
          },
          {
            path: 'new',
            loadComponent: () => import('./features/clients/pages/client-form/client-form.component').then(m => m.ClientFormComponent)
          },
          {
            path: ':id',
            loadComponent: () => import('./features/clients/pages/client-detail/client-detail.component').then(m => m.ClientDetailComponent)
          },
          {
            path: ':id/edit',
            loadComponent: () => import('./features/clients/pages/client-form/client-form.component').then(m => m.ClientFormComponent)
          }
        ]
      },
      {
        path: 'payments',
        loadComponent: () => import('./features/payments/payments.component').then(m => m.PaymentsComponent),
        children: [
          {
            path: '',
            loadComponent: () => import('./features/payments/pages/payment-list/payment-list.component').then(m => m.PaymentListComponent)
          },
          {
            path: 'new',
            loadComponent: () => import('./features/payments/pages/payment-free/payment-free.component').then(m => m.PaymentFreeComponent)
          },
          {
            path: 'free',
            redirectTo: 'new',
            pathMatch: 'full'
          },
          {
            path: ':id',
            loadComponent: () => import('./features/payments/pages/payment-detail/payment-detail.component').then(m => m.PaymentDetailComponent)
          }
        ]
      },
      {
        path: 'expenses',
        // Gastos e Informes son la cuenta de resultados del negocio: información
        // de dueño, no de operación diaria. El permiso lo decide
        // `permissions.util.ts`, que es la única autoridad.
        canActivate: [permissionGuard(ROUTE_PERMISSIONS['expenses'])],
        loadComponent: () => import('./features/expenses/expenses.component').then(m => m.ExpensesComponent),
        children: [
          {
            path: '',
            loadComponent: () => import('./features/expenses/pages/expense-list/expense-list.component').then(m => m.ExpenseListComponent)
          },
          {
            path: 'new',
            loadComponent: () => import('./features/expenses/pages/expense-form/expense-form.component').then(m => m.ExpenseFormComponent)
          },
          {
            path: ':id/edit',
            loadComponent: () => import('./features/expenses/pages/expense-form/expense-form.component').then(m => m.ExpenseFormComponent)
          }
        ]
      },
      {
        path: 'invoices',
        // Facturación toca dinero y es irreversible —una factura emitida no se
        // borra—, así que sigue el mismo criterio que Gastos e Informes. El
        // permiso lo decide `permissions.util.ts`.
        canActivate: [permissionGuard(ROUTE_PERMISSIONS['invoices'])],
        loadComponent: () => import('./features/invoices/invoices.component').then(m => m.InvoicesComponent),
        children: [
          {
            path: '',
            loadComponent: () => import('./features/invoices/pages/invoice-list/invoice-list.component').then(m => m.InvoiceListComponent)
          },
          {
            path: 'new',
            loadComponent: () => import('./features/invoices/pages/invoice-form/invoice-form.component').then(m => m.InvoiceFormComponent)
          }
        ]
      },
      {
        // Eventos proximos: sin permiso, lo ve todo el equipo. «Limpiar coches»
        // es trabajo que hace la gente de la agencia; esconderlo obligaria a
        // decirselo por otra via y la pantalla no serviria de nada. Lo que si
        // es solo del dueno son las comisiones, que viven en otro modulo.
        path: 'events',
        loadComponent: () => import('./features/events/pages/event-list/event-list.component').then(m => m.EventListComponent)
      },
      {
        // Solicitudes de la web: «que me llamen». Sin permiso propio —llamar a
        // quien ha pedido un coche es trabajo de la agencia, como Eventos—, y
        // en su propia pantalla porque una solicitud no es una reserva a
        // medias: metida como estado habría empezado a bloquear el coche en la
        // web pública, donde todo estado no enumerado bloquea.
        path: 'booking-requests',
        loadComponent: () =>
          import('./features/booking-requests/booking-requests.component').then(
            m => m.BookingRequestsComponent
          )
      },
      {
        /**
         * ⚠️ **Es la dirección que lleva el correo de aviso, y sin esta ruta
         * caía en el catch-all y acababa en el panel.** Un botón que dice «Abrir
         * la solicitud» y deja al operador en otra pantalla, sin decir por qué,
         * es el mismo fallo silencioso que tuvo el rewrite `/d/**`.
         *
         * No es un componente aparte: es la misma lista, abierta por esa ficha.
         * Una solicitud son cuatro datos y cuatro acciones — una pantalla propia
         * para eso obligaría a volver atrás para ver si hay más.
         */
        path: 'booking-requests/:id',
        loadComponent: () =>
          import('./features/booking-requests/booking-requests.component').then(
            m => m.BookingRequestsComponent
          )
      },
      {
        path: 'collaborators',
        // Comerciales y sus comisiones: es lo que la empresa PAGA, así que
        // mismo criterio que Gastos e Informes — información de dueño. El
        // permiso lo decide `permissions.util.ts` y `firestore.rules` lo
        // impide de verdad; esconder el menú por sí solo sería decoración.
        canActivate: [permissionGuard(ROUTE_PERMISSIONS['collaborators'])],
        loadComponent: () => import('./features/collaborators/collaborators.component').then(m => m.CollaboratorsComponent),
        children: [
          {
            path: '',
            loadComponent: () => import('./features/collaborators/pages/collaborator-list/collaborator-list.component').then(m => m.CollaboratorListComponent)
          },
          {
            path: ':id',
            loadComponent: () => import('./features/collaborators/pages/collaborator-detail/collaborator-detail.component').then(m => m.CollaboratorDetailComponent)
          }
        ]
      },
      {
        path: 'contracts',
        loadComponent: () => import('./features/contracts/contracts.component').then(m => m.ContractsComponent),
        children: [
          {
            path: '',
            loadComponent: () => import('./features/contracts/pages/contract-list/contract-list.component').then(m => m.ContractListComponent)
          },
          {
            path: ':id',
            loadComponent: () => import('./features/contracts/pages/contract-detail/contract-detail.component').then(m => m.ContractDetailComponent)
          }
        ]
      },
      {
        path: 'inspections',
        loadComponent: () => import('./features/inspections/inspections.component').then(m => m.InspectionsComponent),
        children: [
          {
            path: '',
            loadComponent: () => import('./features/inspections/pages/inspection-list/inspection-list.component').then(m => m.InspectionListComponent)
          },
          {
            path: 'pickup/:reservationId',
            loadComponent: () => import('./features/inspections/pages/inspection-pickup/inspection-pickup.component').then(m => m.InspectionPickupComponent)
          },
          {
            path: 'return/:reservationId',
            loadComponent: () => import('./features/inspections/pages/inspection-return/inspection-return.component').then(m => m.InspectionReturnComponent)
          },
          {
            path: ':id',
            loadComponent: () => import('./features/inspections/pages/inspection-detail/inspection-detail.component').then(m => m.InspectionDetailComponent)
          }
        ]
      },
      {
        path: 'reports',
        canActivate: [permissionGuard(ROUTE_PERMISSIONS['reports'])],
        loadComponent: () => import('./features/reports/reports.component').then(m => m.ReportsComponent)
      },
      {
        path: 'settings',
        canActivate: [permissionGuard(ROUTE_PERMISSIONS['settings'])],
        loadComponent: () => import('./features/settings/settings.component').then(m => m.SettingsComponent)
      }
    ]
  },
  {
    path: '**',
    redirectTo: 'dashboard'
  }
];