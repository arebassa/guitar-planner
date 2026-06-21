import { Component } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'

@Component({
  selector: 'app-library-chord-progressions-page',
  standalone: true,
  imports: [TranslatePipe],
  template: `
    <div class="page-container">
      <h1>{{ 'nav.chord_progressions' | translate }}</h1>
      <p class="coming-soon">{{ 'common.coming_soon' | translate }}</p>
    </div>
  `,
  styles: [
    `
      .page-container {
        padding: 32px;
      }
      .coming-soon {
        margin-top: 16px;
        color: var(--text-color-secondary);
      }
    `,
  ],
})
export class LibraryChordProgressionsPageComponent {}
