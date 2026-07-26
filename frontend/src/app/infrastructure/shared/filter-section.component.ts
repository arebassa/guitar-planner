import { Component, OnInit, computed, input, signal } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'

/**
 * Self-contained collapsible filter section — owns its own collapsed state
 * and localStorage persistence (`filter-section.{storageNamespace}.{sectionKey}`),
 * so consuming pages carry none of that bookkeeping. Filter controls are
 * projected in via content — this component only owns the collapse chrome.
 * Replaces filter-section-header.component.ts. See ADR-0058 and
 * specs/ui/filter-section.spec.md.
 */
@Component({
  selector: 'app-filter-section',
  standalone: true,
  imports: [TranslatePipe],
  styles: [
    `
      :host {
        display: block;
        margin-bottom: 20px;
      }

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

      .filter-section-summary {
        text-transform: none;
        font-weight: 400;
        letter-spacing: normal;
        margin-left: 2px;
      }

      .section-chevron {
        font-size: 11px;
        color: var(--text-color-secondary);
        flex-shrink: 0;
      }
    `,
  ],
  template: `
    <div class="filter-section">
      <div
        class="filter-section-header"
        role="button"
        tabindex="0"
        [attr.aria-expanded]="!collapsed()"
        (click)="toggle()"
        (keydown.enter)="toggle()"
      >
        <span class="filter-section-title">
          {{ labelKey() | translate }}
          @if (hasSummary()) {
            <span class="filter-section-summary">({{ summary() }})</span>
          }
        </span>
        <i
          class="pi section-chevron"
          [class.pi-chevron-right]="collapsed()"
          [class.pi-chevron-down]="!collapsed()"
        ></i>
      </div>

      @if (!collapsed()) {
        <ng-content />
      }
    </div>
  `,
})
export class FilterSectionComponent implements OnInit {
  readonly storageNamespace = input.required<string>()
  readonly sectionKey = input.required<string>()
  readonly labelKey = input.required<string>()
  readonly summary = input<string | number | null>(null)

  readonly collapsed = signal(false)

  // Only shown while collapsed — expanded, the content itself is right there,
  // so the count/name would be redundant with what's already visible.
  readonly hasSummary = computed(() => {
    const s = this.summary()
    return this.collapsed() && s !== null && s !== undefined && s !== '' && s !== 0
  })

  ngOnInit(): void {
    // Read localStorage here, not in a field initializer — required signal
    // inputs aren't guaranteed available yet when class field initializers run.
    this.collapsed.set(localStorage.getItem(this.storageKey()) === 'true')
  }

  toggle(): void {
    const next = !this.collapsed()
    this.collapsed.set(next)
    localStorage.setItem(this.storageKey(), String(next))
  }

  private storageKey(): string {
    return `filter-section.${this.storageNamespace()}.${this.sectionKey()}`
  }
}
