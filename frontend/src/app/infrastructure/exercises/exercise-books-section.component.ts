import { Component, Input, ViewChild } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Accordion, AccordionContent, AccordionHeader, AccordionPanel } from 'primeng/accordion'
import { ExerciseBookReferencePanelComponent } from './exercise-book-reference-panel.component'

@Component({
  selector: 'app-exercise-books-section',
  standalone: true,
  imports: [
    TranslatePipe,
    Accordion,
    AccordionPanel,
    AccordionHeader,
    AccordionContent,
    ExerciseBookReferencePanelComponent,
  ],
  template: `
    <p-accordion [value]="null">
      <p-accordion-panel value="books">
        <p-accordion-header>{{ 'exercise.section.books' | translate }}</p-accordion-header>
        <p-accordion-content>
          <div style="margin-top: 12px;">
            <app-exercise-book-reference-panel #panel [exerciseId]="exerciseId" />
          </div>
        </p-accordion-content>
      </p-accordion-panel>
    </p-accordion>
  `,
})
export class ExerciseBooksSectionComponent {
  @Input() exerciseId: string | null = null

  @ViewChild('panel') private readonly panel?: ExerciseBookReferencePanelComponent

  getBufferedRefs(): Array<{ bookId: string; pages: string | null; notes: string | null }> {
    return this.panel?.getBufferedRefs() ?? []
  }
}
