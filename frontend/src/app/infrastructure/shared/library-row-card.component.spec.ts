import { Component } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { By } from '@angular/platform-browser'
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import { CardAction, MetaChip } from './library-card.model'
import { LibraryRowCardComponent } from './library-row-card.component'

@Component({
  standalone: true,
  imports: [LibraryRowCardComponent],
  template: `
    <app-library-row-card
      [title]="title"
      [description]="description"
      [metaChips]="metaChips"
      [actions]="actions"
      [leadingImageUrl]="leadingImageUrl"
      (rowClick)="onRowClick()"
    />
  `,
})
class HostComponent {
  title = 'Am7'
  description: string | null = null
  metaChips: MetaChip[] = []
  actions: CardAction[] = []
  leadingImageUrl: string | null | undefined = undefined
  rowClicks = 0
  onRowClick(): void {
    this.rowClicks++
  }
}

describe('LibraryRowCardComponent', () => {
  let fixture: ComponentFixture<HostComponent>

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HostComponent] })
    fixture = TestBed.createComponent(HostComponent)
  })

  it('renders the title', () => {
    fixture.detectChanges()
    const el: HTMLElement = fixture.nativeElement.querySelector('.library-row-card__title')
    expect(el.textContent?.trim()).toBe('Am7')
  })

  it('renders the description when provided', () => {
    fixture.componentInstance.description = 'A minor seventh chord'
    fixture.detectChanges()
    expect(
      fixture.nativeElement.querySelector('.library-row-card__description')?.textContent?.trim(),
    ).toBe('A minor seventh chord')
  })

  it('omits the description when null', () => {
    fixture.componentInstance.description = null
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('.library-row-card__description')).toBeNull()
  })

  it('renders a metaChip with severity as a p-tag', () => {
    fixture.componentInstance.metaChips = [{ label: 'A', severity: 'secondary' }]
    fixture.detectChanges()
    const tag = fixture.debugElement.query(By.directive(Tag))
    expect(tag).not.toBeNull()
    expect(tag.componentInstance.value).toBe('A')
    expect(tag.componentInstance.severity).toBe('secondary')
    expect(fixture.nativeElement.querySelector('.library-row-card__meta-text')).toBeNull()
  })

  it('renders a metaChip without severity as plain text, not a p-tag', () => {
    fixture.componentInstance.metaChips = [{ label: '★★★☆☆' }]
    fixture.detectChanges()
    expect(fixture.debugElement.query(By.directive(Tag))).toBeNull()
    expect(
      fixture.nativeElement.querySelector('.library-row-card__meta-text')?.textContent?.trim(),
    ).toBe('★★★☆☆')
  })

  it('renders no meta container when metaChips is empty', () => {
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('.library-row-card__meta')).toBeNull()
  })

  it('renders no leading column when leadingImageUrl is not bound (undefined)', () => {
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('.library-row-card__leading')).toBeNull()
    expect(fixture.nativeElement.querySelector('.library-row-card__leading-placeholder')).toBeNull()
  })

  it('renders an img when leadingImageUrl is a string', () => {
    fixture.componentInstance.leadingImageUrl = 'https://example.com/cover.jpg'
    fixture.detectChanges()
    const img: HTMLImageElement = fixture.nativeElement.querySelector('.library-row-card__leading')
    expect(img.src).toBe('https://example.com/cover.jpg')
  })

  it('renders the placeholder icon when leadingImageUrl is bound but null', () => {
    fixture.componentInstance.leadingImageUrl = null
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('.library-row-card__leading')).toBeNull()
    expect(
      fixture.nativeElement.querySelector('.library-row-card__leading-placeholder'),
    ).not.toBeNull()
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

  it('applies disabled and tooltip from the action config', () => {
    fixture.componentInstance.actions = [
      {
        icon: 'pi pi-trash',
        ariaLabel: 'Eliminar',
        onClick: () => {},
        disabled: true,
        tooltip: 'No se puede eliminar',
      },
    ]
    fixture.detectChanges()
    const button = fixture.debugElement.query(By.directive(Button))
    expect(button.componentInstance.disabled).toBe(true)
  })

  it('emits rowClick when the row itself is clicked', () => {
    fixture.detectChanges()
    const row: HTMLElement = fixture.nativeElement.querySelector('.library-row-card')
    row.click()
    expect(fixture.componentInstance.rowClicks).toBe(1)
  })

  it('clicking an action fires its own onClick but not rowClick (stopPropagation)', () => {
    let actionClicks = 0
    fixture.componentInstance.actions = [
      { icon: 'pi pi-eye', ariaLabel: 'Ver', onClick: () => actionClicks++ },
    ]
    fixture.detectChanges()
    const button: HTMLElement = fixture.nativeElement.querySelector(
      '.library-row-card__actions button',
    )
    button.click()
    expect(actionClicks).toBe(1)
    expect(fixture.componentInstance.rowClicks).toBe(0)
  })
})
