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

  describe('showSaveButton (issue #418)', () => {
    it('does not render a Guardar button by default (backward-compat for the 4 existing consumers)', () => {
      const shellFixture = TestBed.createComponent(FormPageShellComponent)
      shellFixture.componentRef.setInput('titleKey', 'form.title')
      shellFixture.detectChanges()

      expect(shellFixture.nativeElement.textContent).not.toContain('Guardar')
    })

    it('renders a disabled Guardar button with a tooltip when canSave is false', () => {
      const shellFixture = TestBed.createComponent(FormPageShellComponent)
      shellFixture.componentRef.setInput('titleKey', 'form.title')
      shellFixture.componentRef.setInput('showSaveButton', true)
      shellFixture.componentRef.setInput('canSave', false)
      shellFixture.componentRef.setInput('saveTooltip', 'Falta el nombre')
      shellFixture.detectChanges()

      const button = shellFixture.debugElement.query(
        By.css('.form-page-shell__actions p-button button'),
      ).nativeElement as HTMLButtonElement
      expect(button.disabled).toBe(true)
    })

    it('emits save when the button is clicked and canSave is true', () => {
      const shellFixture = TestBed.createComponent(FormPageShellComponent)
      shellFixture.componentRef.setInput('titleKey', 'form.title')
      shellFixture.componentRef.setInput('showSaveButton', true)
      shellFixture.componentRef.setInput('canSave', true)
      shellFixture.detectChanges()

      let saved = false
      shellFixture.componentInstance.save.subscribe(() => (saved = true))

      const button = shellFixture.debugElement.query(
        By.css('.form-page-shell__actions p-button button'),
      ).nativeElement as HTMLButtonElement
      expect(button.disabled).toBe(false)
      button.click()

      expect(saved).toBe(true)
    })

    it('shows a skeleton instead of the Guardar button while loading', () => {
      const shellFixture = TestBed.createComponent(FormPageShellComponent)
      shellFixture.componentRef.setInput('titleKey', 'form.title')
      shellFixture.componentRef.setInput('showSaveButton', true)
      shellFixture.componentRef.setInput('loading', true)
      shellFixture.detectChanges()

      expect(
        shellFixture.debugElement.query(By.css('.form-page-shell__actions p-button')),
      ).toBeNull()
      expect(
        shellFixture.debugElement.query(By.css('.form-page-shell__actions p-skeleton')),
      ).not.toBeNull()
    })
  })

  describe('validationItems (issue #418)', () => {
    it('renders no validation bar when validationItems is empty', () => {
      const shellFixture = TestBed.createComponent(FormPageShellComponent)
      shellFixture.componentRef.setInput('titleKey', 'form.title')
      shellFixture.detectChanges()

      expect(shellFixture.debugElement.query(By.css('.form-page-shell__validation-bar'))).toBeNull()
    })

    it('renders the validation summary bar when validationItems is non-empty', () => {
      const shellFixture = TestBed.createComponent(FormPageShellComponent)
      shellFixture.componentRef.setInput('titleKey', 'form.title')
      shellFixture.componentRef.setInput('validationItems', [
        { key: 'validation.exercise.name_required', fieldId: 'field-name' },
      ])
      shellFixture.detectChanges()

      expect(
        shellFixture.debugElement.query(By.css('.form-page-shell__validation-bar')),
      ).not.toBeNull()
    })
  })
})
