import { Injectable, signal } from '@angular/core'

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly STORAGE_KEY = 'guitar-planner-theme'
  readonly isDark = signal(false)

  constructor() {
    const stored = localStorage.getItem(this.STORAGE_KEY)
    const dark = stored !== null ? stored === 'dark' : true
    this.isDark.set(dark)
    this.apply(dark)
  }

  toggle(): void {
    const next = !this.isDark()
    this.isDark.set(next)
    this.apply(next)
    localStorage.setItem(this.STORAGE_KEY, next ? 'dark' : 'light')
  }

  private apply(dark: boolean): void {
    if (dark) {
      document.documentElement.classList.add('p-dark')
    } else {
      document.documentElement.classList.remove('p-dark')
    }
  }
}
