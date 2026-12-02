import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { HomeApi } from '@features/home/data-access/home-api';
import { filter, startWith, switchMap, catchError, of, debounceTime } from 'rxjs';

/** Pendientes del menú: gastos por revisar y liquidaciones por cerrar, según el panel de la empresa. */
@Injectable()
export class ShellCountersStore {
  private readonly api = inject(HomeApi);
  private readonly router = inject(Router);
  readonly pendingExpenses = signal<number | null>(null);
  readonly pendingSettlements = signal<number | null>(null);

  /** Se actualiza al entrar y después de cada navegación, porque las acciones cambian los conteos. */
  watch(destroyRef: DestroyRef): void {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        startWith(null),
        debounceTime(300),
        switchMap(() => {
          const today = new Date().toISOString().slice(0, 10);
          return this.api.metrics(today, today).pipe(catchError(() => of(null)));
        }),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe((metrics) => {
        if (!metrics) return;
        this.pendingExpenses.set(metrics.pendingExpenses);
        this.pendingSettlements.set(metrics.pendingSettlements);
      });
  }
}
