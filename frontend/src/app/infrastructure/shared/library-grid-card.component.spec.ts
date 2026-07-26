import { Component } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { LibraryGridCardComponent } from './library-grid-card.component'

@Component({
  standalone: true,
  imports: [LibraryGridCardComponent],
  template: `
    <app-library-grid-card
      [title]="'Am7'"
      [metaLines]="['4 digitaciones', 'CAGED 3/5']"
      (cardClick)="onCardClick()"
    >
      <span badges class="badge-marker">tag</span>
      <button actions class="action-btn" (click)="onActionClick()">Editar</button>
    </app-library-grid-card>
  `,
})
class HostComponent {
  cardClicks = 0
  actionClicks = 0
  onCardClick(): void {
    this.cardClicks++
  }
  onActionClick(): void {
    this.actionClicks++
  }
}

describe('LibraryGridCardComponent', () => {
  let fixture: ComponentFixture<HostComponent>

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HostComponent] })
    fixture = TestBed.createComponent(HostComponent)
    fixture.detectChanges()
  })

  it('renders the title', () => {
    const el: HTMLElement = fixture.nativeElement.querySelector('.library-grid-card__name')
    expect(el.textContent?.trim()).toBe('Am7')
  })

  it('renders each metaLine as a separate line', () => {
    const lines: HTMLElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('.library-grid-card__meta'),
    )
    expect(lines.map((l) => l.textContent?.trim())).toEqual(['4 digitaciones', 'CAGED 3/5'])
  })

  it('renders projected [badges] content', () => {
    expect(fixture.nativeElement.querySelector('.badge-marker')).not.toBeNull()
  })

  it('renders projected [actions] content', () => {
    expect(fixture.nativeElement.querySelector('.action-btn')).not.toBeNull()
  })

  it('emits cardClick when the card itself is clicked', () => {
    const card: HTMLElement = fixture.nativeElement.querySelector('.library-grid-card')
    card.click()
    expect(fixture.componentInstance.cardClicks).toBe(1)
  })

  it('clicking an action button fires its own handler but not cardClick (stopPropagation)', () => {
    const button: HTMLElement = fixture.nativeElement.querySelector('.action-btn')
    button.click()
    expect(fixture.componentInstance.actionClicks).toBe(1)
    expect(fixture.componentInstance.cardClicks).toBe(0)
  })
})
