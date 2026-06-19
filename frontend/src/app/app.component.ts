import { Component } from '@angular/core'
import { TranslateModule, TranslateService } from '@ngx-translate/core'

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [TranslateModule],
  template: `<h1>{{ 'app.title' | translate }}</h1>`,
})
export class AppComponent {
  constructor(translate: TranslateService) {
    translate.use('es')
  }
}
