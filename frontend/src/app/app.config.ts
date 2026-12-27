import { ApplicationConfig, inject, provideAppInitializer } from '@angular/core'
import { provideHttpClient } from '@angular/common/http'
import { provideRouter } from '@angular/router'
import { provideTranslateService, TranslateService } from '@ngx-translate/core'
import { provideTranslateHttpLoader } from '@ngx-translate/http-loader'
import { providePrimeNG } from 'primeng/config'
import { MessageService, ConfirmationService } from 'primeng/api'
import { definePreset } from '@primeuix/themes'
import { catchError, firstValueFrom, of } from 'rxjs'
import Aura from '@primeuix/themes/aura'
import { routes } from './app.routes'

const MidnightCyanPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '#ecfeff',
      100: '#cffafe',
      200: '#a5f3fc',
      300: '#67e8f9',
      400: '#22d3ee',
      500: '#06b6d4',
      600: '#0891b2',
      700: '#0e7490',
      800: '#155e75',
      900: '#164e63',
      950: '#083344',
    },
  },
})

export const appConfig: ApplicationConfig = {
  providers: [
    MessageService,
    ConfirmationService,
    provideHttpClient(),
    provideRouter(routes),
    provideTranslateService({ lang: 'es' }),
    provideTranslateHttpLoader({ prefix: '/assets/i18n/', suffix: '.json' }),
    // Many screens resolve labels once, when built: the catalogue has to be there first.
    provideAppInitializer(() =>
      firstValueFrom(
        inject(TranslateService)
          .use('es')
          .pipe(catchError(() => of(null))),
      ),
    ),
    providePrimeNG({
      theme: {
        preset: MidnightCyanPreset,
        options: { darkModeSelector: '.p-dark', cssLayer: false },
      },
    }),
  ],
}
