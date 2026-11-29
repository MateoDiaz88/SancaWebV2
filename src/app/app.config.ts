import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';

import { routes } from './app.routes';
import { AuthService } from './services/auth-service/auth-service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // anchorScrolling: un link con fragment (/#contacto) baja hasta el elemento con ese id
    // scrollPositionRestoration: al cambiar de página arranca arriba, y al volver atrás recupera la posición
    provideRouter(routes, withInMemoryScrolling({ anchorScrolling: 'enabled', scrollPositionRestoration: 'enabled' })),
    provideAppInitializer(() => {
      const auth = inject(AuthService);
      return auth.inicializarAuth()
    })
  ]
};
