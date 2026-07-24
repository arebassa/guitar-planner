import { Component, input, output } from '@angular/core'

@Component({
  selector: 'app-filter-section-header',
  standalone: true,
  styles: [
    `
      .filter-section-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        cursor: pointer;
      }

      .filter-section-title {
        display: block;
        font-size: var(--text-xs);
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.6px;
        color: var(--text-color-secondary);
        margin-bottom: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .section-chevron {
        font-size: 11px;
        color: var(--text-color-secondary);
        flex-shrink: 0;
      }
    `,
  ],
  template: `
    <div
      class="filter-section-header"
      role="button"
      tabindex="0"
      [attr.aria-expanded]="!collapsed()"
      (click)="toggled.emit()"
      (keydown.enter)="toggled.emit()"
    >
      <span class="filter-section-title">{{ label() }}</span>
      <i
        class="pi section-chevron"
        [class.pi-chevron-right]="collapsed()"
        [class.pi-chevron-down]="!collapsed()"
      ></i>
    </div>
  `,
})
export class FilterSectionHeaderComponent {
  readonly label = input.required<string>()
  readonly collapsed = input.required<boolean>()

  readonly toggled = output<void>()
}
