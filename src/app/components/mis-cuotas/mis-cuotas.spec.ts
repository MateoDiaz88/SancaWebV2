import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MisCuotas } from './mis-cuotas';

describe('MisCuotas', () => {
  let component: MisCuotas;
  let fixture: ComponentFixture<MisCuotas>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MisCuotas],
    }).compileComponents();

    fixture = TestBed.createComponent(MisCuotas);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
