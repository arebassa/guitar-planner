// PROTOTYPE — "What should the app look like?" — delete when look & feel chosen
// Open with ?layout=A (Studio Dark), ?layout=B (Warm Acoustic), ?layout=C (Focus Terminal)
import { Component } from '@angular/core'
import { LayoutVariantAComponent } from './app-layout-variant-a.component'
import { LayoutVariantBComponent } from './app-layout-variant-b.component'
import { LayoutVariantCComponent } from './app-layout-variant-c.component'
import { PrototypeSwitcherComponent } from './prototype-switcher.component'

const VARIANTS = ['A', 'B', 'C']
const NAMES: Record<string, string> = {
  A: 'Studio Dark',
  B: 'Warm Acoustic',
  C: 'Focus Terminal',
}

@Component({
  selector: 'app-layout-prototype',
  standalone: true,
  imports: [
    LayoutVariantAComponent,
    LayoutVariantBComponent,
    LayoutVariantCComponent,
    PrototypeSwitcherComponent,
  ],
  template: `
    @if (variant === 'A') {
      <app-layout-a />
    } @else if (variant === 'B') {
      <app-layout-b />
    } @else {
      <app-layout-c />
    }
    <app-prototype-switcher [variants]="VARIANTS" [names]="NAMES" [current]="variant" />
  `,
})
export class AppLayoutPrototypeComponent {
  protected readonly VARIANTS = VARIANTS
  protected readonly NAMES = NAMES
  protected readonly variant = new URLSearchParams(window.location.search).get('layout') ?? 'A'
}
