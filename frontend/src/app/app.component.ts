import { Component, inject } from '@angular/core'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [TranslatePipe],
  template: `<h1>{{ 'app.title' | translate }}</h1>`,
})
export class AppComponent {
  constructor() {
    inject(TranslateService).use('es')
  }
}
