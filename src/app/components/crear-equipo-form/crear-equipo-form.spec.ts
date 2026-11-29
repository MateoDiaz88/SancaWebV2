import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CrearEquipoForm } from './crear-equipo-form';

describe('CrearEquipoForm', () => {
  let component: CrearEquipoForm;
  let fixture: ComponentFixture<CrearEquipoForm>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CrearEquipoForm],
    }).compileComponents();

    fixture = TestBed.createComponent(CrearEquipoForm);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
