import { Directive, ElementRef, HostListener, inject } from '@angular/core'
import { TreeSelect } from 'primeng/treeselect'

/**
 * Works around a PrimeNG 21.1.9 TreeSelect bug (issue #472): once a *parent*
 * (expandable) tree node inside the overlay has received focus, an outside
 * click no longer closes the panel — it stays open indefinitely, covering
 * whatever is beneath it. A leaf node does not trigger the bug; Escape isn't
 * affected either way. Apply directly on `<p-treeselect>`; forces the
 * overlay closed via its own public API (`overlayVisible`/`hide()`) whenever
 * a click lands outside both the host element and the overlay panel
 * (`overlayViewChild.el`, PrimeNG's own reference to it — the panel may be
 * portaled elsewhere in the DOM, so a plain host.contains() check isn't
 * enough), regardless of where focus currently sits.
 */
@Directive({
  selector: '[appTreeSelectReliableClose]',
  standalone: true,
})
export class TreeSelectReliableCloseDirective {
  private readonly treeSelect = inject(TreeSelect, { self: true })
  private readonly host = inject(ElementRef<HTMLElement>)

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.treeSelect.overlayVisible) return
    const target = event.target as Node
    if (this.host.nativeElement.contains(target)) return
    const panel = this.treeSelect.overlayViewChild?.el?.nativeElement as HTMLElement | undefined
    if (panel?.contains(target)) return
    this.treeSelect.hide()
  }
}
