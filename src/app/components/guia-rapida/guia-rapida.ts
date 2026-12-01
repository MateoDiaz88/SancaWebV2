import { Component, output } from '@angular/core';
import { LucideArrowRight, LucideBell, LucideCalendar, LucideFileText, LucideUserRound, LucideWallet } from '@lucide/angular';

// Secciones del panel a las que puede llevar la guía.
export type DestinoGuia = 'cuotas' | 'calendario' | 'perfil' | 'mis-eventos' | 'materiales';

@Component({
  selector: 'app-guia-rapida',
  imports: [LucideArrowRight, LucideBell, LucideCalendar, LucideFileText, LucideUserRound, LucideWallet],
  templateUrl: './guia-rapida.html',
  styleUrl: './guia-rapida.css',
})
export class GuiaRapida {
  ir = output<DestinoGuia>();
}
