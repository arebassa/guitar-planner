import { Component, OnInit, inject, signal } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { TipService } from '../../application/tip.service'
import type { Tip } from '../../domain/tip'

@Component({
  selector: 'app-tip-card',
  standalone: true,
  imports: [TranslatePipe],
  styles: [
    `
      .tip-card {
        background: linear-gradient(135deg, var(--primary-pale) 0%, #fff8f0 100%);
        border: 1px solid rgba(193, 125, 60, 0.2);
        border-radius: var(--radius-lg);
        padding: 18px 22px;
        display: flex;
        align-items: flex-start;
        gap: 14px;
      }
      .tip-icon {
        font-size: 22px;
        flex-shrink: 0;
        margin-top: 1px;
      }
      .tip-body {
        flex: 1;
        min-width: 0;
      }
      .tip-label {
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.6px;
        text-transform: uppercase;
        color: var(--primary);
        margin-bottom: 6px;
      }
      .tip-content {
        font-size: 14px;
        line-height: 1.6;
        color: var(--text);
      }
      .tip-actions {
        display: flex;
        justify-content: flex-end;
        margin-top: 10px;
      }
    `,
  ],
  template: `
    @if (tip()) {
      <div class="tip-card">
        <span class="tip-icon">💡</span>
        <div class="tip-body">
          <div class="tip-label">{{ 'tip.label' | translate }}</div>
          <p class="tip-content">{{ tip()!.content }}</p>
          <div class="tip-actions">
            <button class="btn btn-ghost btn-sm" (click)="loadNext()">
              {{ 'tip.next' | translate }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class TipCardComponent implements OnInit {
  private readonly svc = inject(TipService)

  protected readonly tip = signal<Tip | null>(null)

  async ngOnInit(): Promise<void> {
    await this.loadNext()
  }

  async loadNext(): Promise<void> {
    try {
      const t = await this.svc.getNext('dashboard')
      this.tip.set(t)
    } catch {
      this.tip.set(null)
    }
  }
}
