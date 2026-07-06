import { Component } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import {
  LibraryIndexShellComponent,
  type LibraryIndexViewMode,
} from './library-index-shell.component'

@Component({
  standalone: true,
  imports: [LibraryIndexShellComponent],
  template: `
    <app-library-index-shell
      titleKey="library.title"
      subtitleKey="library.subtitle"
      searchPlaceholderKey="library.search"
      emptyKey="library.empty"
      emptyFilteredKey="library.empty_filtered"
      clearFiltersKey="library.clear"
      newLabelKey="library.new"
      [viewMode]="viewMode"
      [hasItems]="hasItems"
      [hasActiveFilters]="hasActiveFilters"
      [searchQuery]="searchQuery"
      (searchQueryChange)="searchQuery = $event"
      (clearFilters)="cleared = true"
      (viewModeChange)="viewMode = $event"
      (create)="created = true"
    >
      <button filters type="button">filter</button>
      <div index-content>items</div>
    </app-library-index-shell>
  `,
})
class HostComponent {
  viewMode: LibraryIndexViewMode = 'list'
  hasItems = true
  hasActiveFilters = false
  searchQuery = ''
  cleared = false
  created = false
}

describe('LibraryIndexShellComponent', () => {
  let fixture: ComponentFixture<HostComponent>

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [provideTranslateService({ lang: 'es' })],
    })
    fixture = TestBed.createComponent(HostComponent)
    fixture.detectChanges()
  })

  it('renders common library index chrome and projected content', () => {
    expect(fixture.nativeElement.textContent).toContain('library.title')
    expect(fixture.nativeElement.textContent).toContain('library.subtitle')
    expect(fixture.nativeElement.textContent).toContain('filter')
    expect(fixture.nativeElement.textContent).toContain('items')
  })

  it('emits search, view, create and clear events', () => {
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement
    input.value = 'rasgueo'
    input.dispatchEvent(new Event('input'))

    const buttons = fixture.nativeElement.querySelectorAll(
      'button',
    ) as NodeListOf<HTMLButtonElement>
    buttons[0].click()
    buttons[2].click()
    buttons[3].click()
    fixture.detectChanges()

    expect(fixture.componentInstance.searchQuery).toBe('rasgueo')
    expect(fixture.componentInstance.cleared).toBe(true)
    expect(fixture.componentInstance.viewMode).toBe('grid')
    expect(fixture.componentInstance.created).toBe(true)
  })
})
