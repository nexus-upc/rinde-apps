/** Estados del viaje tal como los devuelve Trip. */
export type TripStatus = 'SCHEDULED' | 'ASSIGNED' | 'IN_ROUTE' | 'FINISHED' | 'SETTLED';

/** Resumen de GET /api/v1/trips; la fecha de salida llega como AAAA-MM-DD. */
export interface TripSummary {
  readonly id: string;
  readonly code: string;
  readonly origin: string;
  readonly destination: string;
  readonly departureDate: string;
  readonly vehicleId: string | null;
  readonly driverId: string | null;
  readonly status: TripStatus;
}

/** Barra de la semana: viajes con salida en ese día. */
export interface WeekDay {
  readonly label: string;
  readonly count: number;
  readonly today: boolean;
  readonly future: boolean;
}

/** Lo que el inicio muestra de una unidad de Fleet. */
export interface FleetVehicle {
  readonly id: string;
  readonly plateNumber: string;
}

/** Lo que el inicio muestra de un conductor de Fleet. */
export interface FleetDriver {
  readonly id: string;
  readonly fullName: string;
}

/** Estado de los tres hitos iniciales para una empresa nueva (S4-29). */
export interface OnboardingProgress {
  readonly visible: boolean;
  readonly completedCount: number;
  readonly hasVehicle: boolean;
  readonly hasDriver: boolean;
  readonly hasTrip: boolean;
  readonly firstPlate: string | null;
  readonly firstDriver: string | null;
  readonly vehicleCount: number;
  readonly driverCount: number;
}

/** Última ubicación de un viaje en ruta (C11); sin puntos, las coordenadas llegan en null. */
export interface TripLocation {
  readonly tripId: string;
  readonly code: string;
  readonly vehicleId: string | null;
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly accuracyMeters: number | null;
  readonly recordedAt: string | null;
}

/** Alerta de mantenimiento de Fleet; el inicio solo muestra las vencidas o próximas. */
export interface MaintenanceAlert {
  readonly vehicleId: string;
  readonly plateNumber: string;
  readonly state: 'UP_TO_DATE' | 'DUE_SOON' | 'OVERDUE' | string;
  readonly nextMaintenanceDate: string;
  readonly message: string;
}

/** Incidencia abierta, con lo que necesita la tarjeta del panel. */
export interface OpenIncident {
  readonly id: string;
  readonly tripId: string;
  readonly vehicleId: string;
  readonly type: 'BREAKDOWN' | 'DELAY' | 'OTHER' | string;
  readonly status: string;
  readonly reportedAt: string;
}

/** Métricas agregadas del período; devueltas por GET /api/v1/dashboard/metrics?from=&to=. */
export interface DashboardMetrics {
  readonly period: { readonly from: string; readonly to: string };
  readonly totalTrips: number;
  readonly scheduledTrips: number;
  readonly assignedTrips: number;
  readonly inRouteTrips: number;
  readonly finishedTrips: number;
  readonly settledTrips: number;
  readonly totalExpenses: number;
  readonly approvedExpenses: number;
  readonly pendingExpenses: number;
  readonly observedExpenses: number;
  readonly approvedExpenseTotals: Record<string, number>;
  readonly pendingSettlements: number;
  readonly incidents: {
    readonly openCount: number | null;
    readonly source: 'AVAILABLE' | 'UNAVAILABLE';
  };
  readonly partial: boolean;
}

export type DashboardExpenseCategory =
  'FUEL' | 'TOLL' | 'FOOD' | 'LODGING' | 'MAINTENANCE' | 'OTHER';

export type DashboardChartUnavailableSource = 'EXPENSE' | 'TRIP' | 'FLEET';

export interface ExpenseCategoryChartItem {
  readonly category: DashboardExpenseCategory;
  readonly total: number;
}

export interface TripStatusChartItem {
  readonly status: TripStatus;
  readonly count: number;
}

export interface VehicleExpenseChartItem {
  readonly vehicleId: string;
  readonly plateNumber: string;
  readonly total: number;
}

export interface DashboardChartsFilters {
  readonly from?: string;
  readonly to?: string;
}

/** Series agregadas devueltas por GET /api/v1/dashboard/charts (contrato C9). */
export interface DashboardCharts {
  readonly from: string;
  readonly to: string;
  readonly currency: string;
  readonly excludedCurrencies: readonly string[];
  readonly expensesByCategory: readonly ExpenseCategoryChartItem[];
  readonly tripsByStatus: readonly TripStatusChartItem[];
  readonly expensesByVehicle: readonly VehicleExpenseChartItem[];
  readonly partial: boolean;
  readonly unavailableSources: readonly DashboardChartUnavailableSource[];
}
