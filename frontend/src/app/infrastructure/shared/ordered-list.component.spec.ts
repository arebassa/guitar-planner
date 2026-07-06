import { Component } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { OrderedListComponent, type OrderedListItem } from './ordered-list.component'

@Component({
  standalone: true,
  imports: [OrderedListComponent],
  template: `<app-ordered-list [items]="items" (dropped)="dropEvent = $event" />`,
})
class HostComponent {
  items: OrderedListItem[] = [
    { id: 'one', label: 'First chord' },
    { id: 'two', label: 'Second chord' },
  ]
  dropEvent: unknown = null
}

describe('OrderedListComponent', () => {
  let fixture: ComponentFixture<HostComponent>

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HostComponent] })
    fixture = TestBed.createComponent(HostComponent)
    fixture.detectChanges()
  })

  it('renders ordered items with drag handles', () => {
    expect(fixture.nativeElement.textContent).toContain('First chord')
    expect(fixture.nativeElement.textContent).toContain('Second chord')
    expect(fixture.nativeElement.querySelectorAll('.ordered-list__handle')).toHaveLength(2)
  })
})
