import { Component } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { By } from '@angular/platform-browser'
import { provideTranslateService } from '@ngx-translate/core'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'
import { FormPageShellComponent, FormPageShellContentDirective } from './form-page-shell.component'

@Component({
  standalone: true,
  imports: [FormPageShellComponent, FormPageShellContentDirective],
  template: `
    <app-form-page-shell
      titleKey="form.title"
      loadErrorKey="form.error"
      [loading]="loading"
      [loadError]="loadError"
      (back)="wentBack = true"
    >
      <button header-actions type="button">save</button>
      <ng-template formPageShellContent>
        <div>form body</div>
      </ng-template>
    </app-form-page-shell>
  `,
})
class HostComponent {
  loading = false
  loadError = false
  wentBack = false
}

describe('FormPageShellComponent', () => {
  let fixture: ComponentFixture<HostComponent>

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [provideTranslateService({ lang: 'es' })],
    })
    fixture = TestBed.createComponent(HostComponent)
    fixture.detectChanges()
  })

  it('projects header actions and form content', () => {
    expect(fixture.nativeElement.textContent).toContain('save')
    expect(fixture.nativeElement.textContent).toContain('form body')
  })

  it('can render a loaded title value instead of a translation key', () => {
    const shellFixture = TestBed.createComponent(FormPageShellComponent)
    shellFixture.componentRef.setInput('titleKey', 'form.title')
    shellFixture.componentRef.setInput('titleText', 'Loaded drill')
    shellFixture.detectChanges()

    expect(shellFixture.nativeElement.textContent).toContain('Loaded drill')
  })

  it('emits back from the header button', () => {
    const backButton = fixture.debugElement.query(By.css('.form-page-shell__bar button'))
      .nativeElement as HTMLElement
    backButton.click()
    fixture.detectChanges()

    expect(fixture.componentInstance.wentBack).toBe(true)
  })

  it('shows loading and error states instead of projected content', () => {
    const shellFixture = TestBed.createComponent(FormPageShellComponent)
    shellFixture.componentRef.setInput('titleKey', 'form.title')
    shellFixture.componentRef.setInput('loading', true)
    shellFixture.detectChanges()
    expect(shellFixture.debugElement.query(By.directive(Skeleton))).not.toBeNull()

    shellFixture.componentRef.setInput('loading', false)
    shellFixture.componentRef.setInput('loadError', true)
    shellFixture.detectChanges()
    expect(shellFixture.debugElement.query(By.directive(Message))).not.toBeNull()
  })
})
