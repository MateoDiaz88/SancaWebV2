// Estilo de un <img> con object-fit: cover dentro de un marco con overflow: hidden.
// x / y: qué parte de la foto se ve (0 a 100, 50 = centro). zoom: 100 = la foto justo llena el marco.
// El zoom se ancla en el mismo punto que la posición: con x = 0 se agranda desde el borde izquierdo, etc.
export function estiloFoto(x: number, y: number, zoom: number) {
  return {
    'object-position': `${x}% ${y}%`,
    'transform-origin': `${x}% ${y}%`,
    transform: `scale(${zoom / 100})`,
  };
}
