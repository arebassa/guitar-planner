import { Component } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { By } from '@angular/platform-browser'
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import { CardAction, MetaChip, TitleIcon } from './card.model'
import { GridCardComponent } from './grid-card.component'

@Component({
  standalone: true,
  imports: [GridCardComponent],
  template: `
    <app-grid-card
      [title]="title"
      [titleIcon]="titleIcon"
      [description]="description"
      [metaChips]="metaChips"
      [actions]="actions"
      [dimmed]="dimmed"
      (cardClick)="onCardClick()"
    />
  `,
})
class HostComponent {
  title = 'Am7'
  titleIcon: TitleIcon | null = null
  description: string | null = null
  metaChips: MetaChip[] = []
  actions: CardAction[] = []
  dimmed = false
  cardClicks = 0
  onCardClick(): void {
    this.cardClicks++
  }
}

describe('GridCardComponent', () => {
  let fixture: ComponentFixture<HostComponent>

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HostComponent] })
    fixture = TestBed.createComponent(HostComponent)
  })

  it('renders the title', () => {
    fixture.detectChanges()
    const el: HTMLElement = fixture.nativeElement.querySelector('.grid-card__name')
    expect(el.textContent?.trim()).toBe('Am7')
  })

  it('renders the description when provided', () => {
    fixture.componentInstance.description = 'A minor seventh chord'
    fixture.detectChanges()
    expect(
      fixture.nativeElement.querySelector('.grid-card__description')?.textContent?.trim(),
    ).toBe('A minor seventh chord')
  })

  it('omits the description when null', () => {
    fixture.componentInstance.description = null
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('.grid-card__description')).toBeNull()
  })

  it('renders a metaChip with severity as a p-tag', () => {
    fixture.componentInstance.metaChips = [{ label: 'A', severity: 'secondary' }]
    fixture.detectChanges()
    const tag = fixture.debugElement.query(By.directive(Tag))
    expect(tag).not.toBeNull()
    expect(tag.componentInstance.value).toBe('A')
    expect(tag.componentInstance.severity).toBe('secondary')
    expect(fixture.nativeElement.querySelector('.grid-card__meta-text')).toBeNull()
  })

  it('renders a metaChip without severity as plain text, not a p-tag', () => {
    fixture.componentInstance.metaChips = [{ label: '★★★☆☆' }]
    fixture.detectChanges()
    expect(fixture.debugElement.query(By.directive(Tag))).toBeNull()
    expect(fixture.nativeElement.querySelector('.grid-card__meta-text')?.textContent?.trim()).toBe(
      '★★★☆☆',
    )
  })

  it('renders no meta container when metaChips is empty', () => {
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('.grid-card__meta')).toBeNull()
  })

  it('renders no title icon when titleIcon is null', () => {
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('.grid-card__title-icon')).toBeNull()
  })

  it('renders the title icon with its color when titleIcon is set', () => {
    fixture.componentInstance.titleIcon = { icon: 'pi pi-star-fill', color: 'var(--warning-color)' }
    fixture.detectChanges()
    const icon: HTMLElement = fixture.nativeElement.querySelector('.grid-card__title-icon')
    expect(icon).not.toBeNull()
    expect(icon.classList.contains('pi-star-fill')).toBe(true)
    expect(icon.style.color).toBe('var(--warning-color)')
  })

  it('is not dimmed by default', () => {
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('.grid-card').classList.contains('dimmed')).toBe(
      false,
    )
  })

  it('applies the dimmed class when dimmed is true', () => {
    fixture.componentInstance.dimmed = true
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('.grid-card').classList.contains('dimmed')).toBe(
      true,
    )
  })

  it('defaults an action severity to secondary when omitted', () => {
    fixture.componentInstance.actions = [{ icon: 'pi pi-eye', ariaLabel: 'Ver', onClick: () => {} }]
    fixture.detectChanges()
    const button = fixture.debugElement.query(By.directive(Button))
    expect(button.componentInstance.severity).toBe('secondary')
  })

  it('uses an explicit danger severity for a delete action', () => {
    fixture.componentInstance.actions = [
      { icon: 'pi pi-trash', ariaLabel: 'Eliminar', onClick: () => {}, severity: 'danger' },
    ]
    fixture.detectChanges()
    const button = fixture.debugElement.query(By.directive(Button))
    expect(button.componentInstance.severity).toBe('danger')
  })

  it('emits cardClick when the card itself is clicked', () => {
    fixture.detectChanges()
    const card: HTMLElement = fixture.nativeElement.querySelector('.grid-card')
    card.click()
    expect(fixture.componentInstance.cardClicks).toBe(1)
  })

  it('clicking an action fires its own onClick but not cardClick (stopPropagation)', () => {
    let actionClicks = 0
    fixture.componentInstance.actions = [
      { icon: 'pi pi-eye', ariaLabel: 'Ver', onClick: () => actionClicks++ },
    ]
    fixture.detectChanges()
    const button: HTMLElement = fixture.nativeElement.querySelector('.grid-card__actions button')
    button.click()
    expect(actionClicks).toBe(1)
    expect(fixture.componentInstance.cardClicks).toBe(0)
  })
})
