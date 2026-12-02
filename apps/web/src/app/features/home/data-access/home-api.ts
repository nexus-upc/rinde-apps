import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_BASE_URL } from '@core/config/api-config';
import { Observable } from 'rxjs';
import {
  DashboardCharts,
  DashboardChartsFilters,
  DashboardMetrics,
  FleetDriver,
  FleetVehicle,
  MaintenanceAlert,
  OpenIncident,
  TripLocation,
  TripSummary,
} from '../models/home.models';

/** Lecturas que necesita el inicio, a través del gateway. */
@Injectable({ providedIn: 'root' })
export class HomeApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/api/v1`;

  trips(): Observable<TripSummary[]> {
    return this.http.get<TripSummary[]>(`${this.base}/trips`);
  }

  vehicles(): Observable<FleetVehicle[]> {
    return this.http.get<FleetVehicle[]>(`${this.base}/vehicles`);
  }

  drivers(): Observable<FleetDriver[]> {
    return this.http.get<FleetDriver[]>(`${this.base}/drivers`);
  }

  latestLocations(): Observable<TripLocation[]> {
    return this.http.get<TripLocation[]>(`${this.base}/trips/locations/latest`);
  }

  maintenanceAlerts(): Observable<MaintenanceAlert[]> {
    return this.http.get<MaintenanceAlert[]>(`${this.base}/maintenances/alerts`);
  }

  openIncidents(): Observable<OpenIncident[]> {
    return this.http.get<OpenIncident[]>(`${this.base}/incidents`, { params: { status: 'OPEN' } });
  }

  metrics(from: string, to: string): Observable<DashboardMetrics> {
    return this.http.get<DashboardMetrics>(`${this.base}/dashboard/metrics`, {
      params: { from, to },
    });
  }

  charts(filters?: DashboardChartsFilters): Observable<DashboardCharts> {
    let params = new HttpParams();
    if (filters?.from) params = params.set('from', filters.from);
    if (filters?.to) params = params.set('to', filters.to);
    return this.http.get<DashboardCharts>(`${this.base}/dashboard/charts`, { params });
  }
}
