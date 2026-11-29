import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../../services/auth-service/auth-service';
import { NotificacionService } from '../../services/notificacion-service/notificacion-service';

/**
 * Evita mostrar /admin a quien no es admin.
 * Las operaciones delicadas igual validan el rol en el servidor (Edge Functions y SQL).
 */
export const adminGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const notificacionService = inject(NotificacionService);
  const router = inject(Router);

  if (
    authService.usuarioLogueado() &&
    authService.rol() === 'admin'
  ) {
    return true;
  }

  notificacionService.informacion("No tienen los permisos para ingresar a esta página.", "Acceso denegado");
  return router.createUrlTree(['/']);
};
