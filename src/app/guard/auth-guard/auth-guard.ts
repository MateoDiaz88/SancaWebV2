import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../../services/auth-service/auth-service';
import { NotificacionService } from '../../services/notificacion-service/notificacion-service';

export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const notificacionService = inject(NotificacionService);
  const router = inject(Router);


  if(authService.usuarioLogueado()){
    return true;
  }

  notificacionService.informacion("No tienen los permisos para ingresar a esta página.", "Acceso denegado");
  return router.createUrlTree(['/login']);


};
