import { ApplicationConfig } from '@angular/core'
import { provideHttpClient } from '@angular/common/http'
import { provideRouter } from '@angular/router'
import { provideTranslateService } from '@ngx-translate/core'
import { provideTranslateHttpLoader } from '@ngx-translate/http-loader'
import { providePrimeNG } from 'primeng/config'
import { MessageService, ConfirmationService } from 'primeng/api'
import { definePreset } from '@primeuix/themes'
import Aura from '@primeuix/themes/aura'
import { routes } from './app.routes'

const GuitarPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '#fdf0e0',
      100: '#fae0bb',
      200: '#f5c68a',
      300: '#eeab5e',
      400: '#e59040',
      500: '#c17d3c',
      600: '#a0662d',
      700: '#824f20',
      800: '#663a15',
      900: '#4a260a',
      950: '#2c1505',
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
    providePrimeNG({
      theme: {
        preset: GuitarPreset,
        options: { darkModeSelector: false },
      },
    }),
  ],
}
