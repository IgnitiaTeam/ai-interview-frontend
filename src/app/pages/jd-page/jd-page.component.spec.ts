import { ComponentFixture, TestBed } from '@angular/core/testing';

import { JdPageComponent } from './jd-page.component';

describe('JdPageComponent', () => {
  let component: JdPageComponent;
  let fixture: ComponentFixture<JdPageComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [JdPageComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(JdPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
