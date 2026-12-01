import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardCharts } from '../../models/home.models';
import { DashboardChartsView } from './dashboard-charts';

const CHARTS: DashboardCharts = {
  from: '2026-12-01',
  to: '2026-12-31',
  currency: 'PEN',
  excludedCurrencies: ['USD'],
  expensesByCategory: [
    { category: 'FUEL', total: 420 },
    { category: 'TOLL', total: 40 },
    { category: 'FOOD', total: 0 },
    { category: 'LODGING', total: 0 },
    { category: 'MAINTENANCE', total: 0 },
    { category: 'OTHER', total: 0 },
  ],
  tripsByStatus: [
    { status: 'SCHEDULED', count: 0 },
    { status: 'ASSIGNED', count: 2 },
    { status: 'IN_ROUTE', count: 1 },
    { status: 'FINISHED', count: 0 },
    { status: 'SETTLED', count: 3 },
  ],
  expensesByVehicle: [{ vehicleId: 'veh-1', plateNumber: 'ABC-123', total: 340 }],
  partial: true,
  unavailableSources: ['FLEET'],
};

describe('DashboardChartsView', () => {
  let fixture: ComponentFixture<DashboardChartsView>;
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [DashboardChartsView] });
    fixture = TestBed.createComponent(DashboardChartsView);
  });

  it('shows the three charts with Spanish labels and the plain partial notice', () => {
    fixture.componentRef.setInput('charts', CHARTS);
    fixture.componentRef.setInput('state', 'ready');
    fixture.detectChanges();

    expect(text()).toContain('Gasto por categoría');
    expect(text()).toContain('Combustible');
    expect(text()).toContain('Programados');
    expect(text()).toContain('ABC-123');
    expect(text()).toContain('No pudimos consultar las placas.');
    expect(text()).toContain('No se suman gastos en USD.');
    expect(text()).not.toContain('FLEET');
  });

  it('emits the chosen period', () => {
    fixture.componentRef.setInput('state', 'ready');
    fixture.detectChanges();
    const chosen: string[] = [];
    fixture.componentInstance.periodChange.subscribe((value) => chosen.push(value));

    const previous = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button'),
    ).find((button) => button.textContent?.trim() === 'Mes anterior');
    previous?.click();

    expect(chosen).toEqual(['previous']);
  });

  it('offers a retry when the charts fail', () => {
    fixture.componentRef.setInput('state', 'error');
    fixture.detectChanges();
    expect(text()).toContain('No pudimos traer los gráficos.');
  });
});
