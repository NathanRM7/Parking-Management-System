import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { AuthGateway, HttpAuthGateway, MockAuthGateway } from './core/auth/auth-gateway';
import { AuthService } from './core/auth/auth.service';
import { DataProvider } from './core/data/data-provider';
import { HttpDataProvider } from './core/data/http-data-provider';
import { MockDataProvider } from './core/data/mock-data-provider';
import { errorInterceptor, sessionInterceptor } from './core/interceptors/api.interceptors';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([errorInterceptor, sessionInterceptor])),
    // The only switch between mock data and the real API.
    {
      provide: DataProvider,
      useClass: environment.useMockData ? MockDataProvider : HttpDataProvider,
    },
    { provide: AuthGateway, useClass: environment.useMockData ? MockAuthGateway : HttpAuthGateway },
    provideAppInitializer(() => inject(AuthService).resume()),
  ],
};
