import { afterNextRender, Directive, ElementRef, inject, OnDestroy, signal } from '@angular/core';

/**
 * Revela el elemento cuando entra en pantalla.
 * Se usa con la clase global `.reveal` (definida en styles.css).
 */
@Directive({
  selector: '[appReveal]',
  host: {
    class: 'reveal',
    '[class.visible]': 'visible()',
  },
})
export class Reveal implements OnDestroy {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private observer?: IntersectionObserver;

  readonly visible = signal(false);

  constructor() {
    afterNextRender(() => {
      // Sin IntersectionObserver (o con movimiento reducido) el contenido se muestra directo.
      const reduceMotion = typeof window.matchMedia === 'function'
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (typeof IntersectionObserver === 'undefined' || reduceMotion) {
        this.visible.set(true);
        return;
      }

      this.observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;

            this.visible.set(true);
            this.observer?.unobserve(entry.target);
          }
        },
        { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
      );

      this.observer.observe(this.el.nativeElement);
    });
  }

  ngOnDestroy() {
    this.observer?.disconnect();
  }
}
