import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MiRama } from './mi-rama';

describe('MiRama', () => {
  let component: MiRama;
  let fixture: ComponentFixture<MiRama>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MiRama],
    }).compileComponents();

    fixture = TestBed.createComponent(MiRama);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
