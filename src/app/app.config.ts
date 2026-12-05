import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { provideLucideConfig } from '@lucide/angular';

import { routes } from './app.routes';
import { provideI18n } from './core/i18n';
import { baseUrlInterceptor } from './core/interceptors/base-url.interceptor';
import { errorInterceptor } from './core/interceptors/error.interceptor';
import { tokenInterceptor } from './core/interceptors/token.interceptor';
import { provideDialogDefaults } from './shared/components/ui';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      // Links like routerLink="/" fragment="pricing" scroll to that section,
      // and every new page starts at the top.
      withInMemoryScrolling({ anchorScrolling: 'enabled', scrollPositionRestoration: 'enabled' }),
    ),
    // Runs on every request in this order (responses come back in reverse):
    // URL first, then the token, then the error mapping, so the token interceptor sees ApiError.
    provideHttpClient(
      withFetch(),
      withInterceptors([baseUrlInterceptor, tokenInterceptor, errorInterceptor]),
    ),
    provideI18n(),
    // Default look of every icon, matching the design system.
    provideLucideConfig({ size: 20, strokeWidth: 1.75 }),
    // Our look for every CDK Dialog (backdrop, panel).
    provideDialogDefaults(),
  ],
};
