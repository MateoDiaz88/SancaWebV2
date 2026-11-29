import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideChevronDown, LucideMapPin } from '@lucide/angular';

@Component({
  selector: 'app-home',
  imports: [RouterLink, LucideMapPin, LucideChevronDown],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {}
