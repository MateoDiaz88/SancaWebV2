import { Component, computed, effect, input, model, signal } from '@angular/core';

// Sliders de zoom y posición para una foto que se muestra recortada en un marco (cuadrado u otra proporción).
// Uso: <app-encuadre-foto [src]="preview" [(posX)]="posX" [(posY)]="posY" [(zoom)]="zoom" />
@Component({
  selector: 'app-encuadre-foto',
  template: `
    <label>
      <span>Zoom ({{ zoom() }}%)</span>
      <input type="range" min="100" max="300" step="5" [value]="zoom()" (input)="cambiarZoom($any($event.target).value)">
    </label>
    @if (moverX()) {
    <label>
      <span>Mover: izquierda / derecha</span>
      <input type="range" min="0" max="100" [value]="posX()" (input)="posX.set(+$any($event.target).value)">
    </label>
    }
    @if (moverY()) {
    <label>
      <span>Mover: arriba / abajo</span>
      <input type="range" min="0" max="100" [value]="posY()" (input)="posY.set(+$any($event.target).value)">
    </label>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 10px;
      width: 100%;
      max-width: 340px;
      align-self: center;
      font-size: .85rem;
      font-weight: 600;
    }

    label {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    input {
      accent-color: var(--borravino);
    }
  `,
})
export class EncuadreFoto {
  src = input.required<string>();
  // ancho / alto del marco donde se muestra la foto (1 = cuadrado, 4 / 3 = horizontal)
  aspecto = input(1);
  posX = model(50);
  posY = model(50);
  zoom = model(100);

  // sin zoom sobra foto en un solo sentido: 'y' si es más alta que el marco, 'x' si es más ancha
  private eje = signal<'x' | 'y' | null>(null);
  // con zoom sobra foto para los dos lados, así que se puede mover en los dos sentidos
  moverX = computed(() => this.eje() === 'x' || this.zoom() > 100);
  moverY = computed(() => this.eje() === 'y' || this.zoom() > 100);

  constructor() {
    // carga la foto aparte solo para saber sus medidas reales
    effect(() => {
      this.eje.set(null);
      const img = new Image();
      const marco = this.aspecto();
      img.onload = () => {
        const foto = img.naturalWidth / img.naturalHeight;
        this.eje.set(foto < marco ? 'y' : foto > marco ? 'x' : null);
      };
      img.src = this.src();
    });
  }

  // al volver a 100, recentra el sentido que ya no se puede mover: así lo que se guarda es lo que se ve
  cambiarZoom(valor: string) {
    this.zoom.set(+valor);
    if (!this.moverX()) this.posX.set(50);
    if (!this.moverY()) this.posY.set(50);
  }
}
