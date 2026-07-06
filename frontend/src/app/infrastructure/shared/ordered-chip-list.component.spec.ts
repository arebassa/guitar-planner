import { Component } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { OrderedChipListComponent, type OrderedChipItem } from './ordered-chip-list.component'

@Component({
  standalone: true,
  imports: [OrderedChipListComponent],
  template: `
    <app-ordered-chip-list [items]="items" removeAriaLabel="Remove" (remove)="removed = $event" />
  `,
})
class HostComponent {
  items: OrderedChipItem[] = [
    { id: 'c', label: 'C', data: { id: 'c' } },
    { id: 'g', label: 'G', data: { id: 'g' } },
  ]
  removed: OrderedChipItem | null = null
}

describe('OrderedChipListComponent', () => {
  let fixture: ComponentFixture<HostComponent>

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HostComponent] })
    fixture = TestBed.createComponent(HostComponent)
    fixture.detectChanges()
  })

  it('renders removable draggable chips', () => {
    expect(fixture.nativeElement.textContent).toContain('C')
    expect(fixture.nativeElement.textContent).toContain('G')
    expect(fixture.nativeElement.querySelectorAll('.ordered-chip-list__chip')).toHaveLength(2)
  })

  it('emits the removed chip item', () => {
    const removeButton = fixture.nativeElement.querySelector(
      '.ordered-chip-list__remove',
    ) as HTMLButtonElement

    removeButton.click()
    fixture.detectChanges()

    expect(fixture.componentInstance.removed?.id).toBe('c')
  })
})
