import { Component } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { FormsModule } from '@angular/forms'
import { By } from '@angular/platform-browser'
import { RichTextEditorComponent } from './rich-text-editor.component'

@Component({
  standalone: true,
  imports: [FormsModule, RichTextEditorComponent],
  template: `<app-rich-text-editor [(ngModel)]="content" height="180px" />`,
})
class HostComponent {
  content: string | null = '<p>Initial</p>'
}

describe('RichTextEditorComponent', () => {
  let fixture: ComponentFixture<HostComponent>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent],
    }).compileComponents()

    fixture = TestBed.createComponent(HostComponent)
    fixture.detectChanges()
  })

  it('renders the shared full Quill toolbar', () => {
    expect(fixture.debugElement.query(By.css('.ql-header'))).not.toBeNull()
    expect(fixture.debugElement.query(By.css('.ql-bold'))).not.toBeNull()
    expect(fixture.debugElement.query(By.css('.ql-list[value="ordered"]'))).not.toBeNull()
    expect(fixture.debugElement.query(By.css('.ql-color'))).not.toBeNull()
    expect(fixture.debugElement.query(By.css('.ql-background'))).not.toBeNull()
    expect(fixture.debugElement.query(By.css('.ql-image'))).not.toBeNull()
    expect(fixture.debugElement.query(By.css('.ql-clean'))).not.toBeNull()
  })
})
