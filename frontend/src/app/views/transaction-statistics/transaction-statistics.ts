import { CommonModule } from '@angular/common';
import {
  Component,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  ViewChild,
  ElementRef,
  AfterViewInit,
  OnDestroy
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AccountService } from '../../services/account/account';
import { TransactionResponseDto, TransactionService } from '../../services/transaction/transaction';
import { Account } from '../../models/Account';
import { CustomDropdownComponent, DropdownOption } from '../../components/common/custom-dropdown/custom-dropdown';
import { TranslatePipe } from '../../pipes/translate-pipe';
import { TranslationService } from '../../services/translation/translation';

  type Period = 'WEEKLY' | 'MONTHLY' | 'YEARLY';

interface DayAggregate {
  date: Date;
  label: string; // x axis label
  incoming: number;
  outgoing: number;
  net: number; // incoming - outgoing (lehet negativ)
}

interface ChartModel {
  labels: string[];
  data: number[]; // net per day (positive/negative)
  aggregates: DayAggregate[];
  totalIncoming: number;
  totalOutgoing: number;
  net: number;
}

@Component({
  selector: 'app-transaction-statistics',
  standalone: true,
  imports: [CommonModule, FormsModule, CustomDropdownComponent, TranslatePipe],
  templateUrl: './transaction-statistics.html',
  styleUrl: './transaction-statistics.scss'
})
export class TransactionStatisticsComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly accountService = inject(AccountService);
  private readonly transactionService = inject(TransactionService);
  private readonly translation = inject(TranslationService);

  constructor() {
    effect(() => {
      this.translation.language();
      this.scheduleChartRender();
    });
  }

  readonly periods: Period[] = ['WEEKLY', 'MONTHLY', 'YEARLY'];

  readonly accounts = signal<Account[]>([]);
  readonly transactions = signal<TransactionResponseDto[]>([]);
  readonly selectedAccountValue = signal<string>('all');
  readonly selectedPeriod = signal<Period>('MONTHLY');
  readonly isLoading = signal(false);
  readonly errorMessage = signal('');

  readonly accountOptions = computed<DropdownOption[]>(() => {
    this.translation.language();
    const sortedAccounts = [...this.accounts()].sort((left, right) => left.name.localeCompare(right.name, 'hu'));

    return [
      {
        label: this.translation.translate('STATISTICS.ACCOUNT_PLACEHOLDER'),
        value: 'all'
      },
      ...sortedAccounts.map((account) => ({
        label: `${account.name} · ${account.accountNumber}`,
        value: account.accountNumber
      }))
    ];
  });

  readonly chartModel = computed<ChartModel>(() => this.buildChartModel(
    this.transactions(),
    this.selectedPeriod()
  ));

  @ViewChild('transactionsCanvas', { static: false }) private canvasRef?: ElementRef<HTMLCanvasElement>;
  private chartInstance: any = null;
  private chartRenderRequestId = 0;
  private chartViewReady = false;

  private readonly formatter = new Intl.NumberFormat('hu-HU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  ngOnInit(): void {
    this.loadAccounts();
    this.loadTransactions();
  }

  ngAfterViewInit(): void {
    this.chartViewReady = true;
    this.scheduleChartRender();
  }

  ngOnDestroy(): void {
    this.destroyChart();
  }

  onAccountChange(value: string): void {
    this.selectedAccountValue.set(value);
    this.loadTransactions();
  }

  setPeriod(period: Period): void {
    this.selectedPeriod.set(period);
    this.scheduleChartRender();
  }

  formatMoney(value: number): string {
    return this.formatter.format(value ?? 0);
  }

  private loadAccounts(): void {
    this.accountService.getMyAccounts().subscribe({
      next: (accounts) => {
        this.accounts.set(accounts ?? []);
      },
      error: () => {
        this.errorMessage.set(this.translation.translate('UNKNOWN_ERROR'));
      }
    });
  }

  private loadTransactions(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    const accountNumber = this.selectedAccountValue() === 'all'
      ? undefined
      : Number(this.selectedAccountValue());

    this.transactionService.getAllTransactions(accountNumber).subscribe({
      next: (transactions) => {
        this.transactions.set(transactions ?? []);
        this.isLoading.set(false);
        this.scheduleChartRender();
      },
      error: () => {
        this.transactions.set([]);
        this.errorMessage.set(this.translation.translate('UNKNOWN_ERROR'));
        this.isLoading.set(false);
        this.scheduleChartRender();
      }
    });
  }

  private buildChartModel(
    transactions: TransactionResponseDto[],
    period: Period
  ): ChartModel {
    const { start, end } = this.getPeriodRange(period);
    const bucketByMonth = period === 'YEARLY';
    const labelFormatter = bucketByMonth
      ? new Intl.DateTimeFormat('hu-HU', { month: 'short', year: 'numeric' })
      : new Intl.DateTimeFormat('hu-HU', { month: 'short', day: '2-digit' });

    const filtered = [...transactions]
      .map((transaction) => ({ transaction, date: this.parseDateSafe(transaction.date) }))
      .filter(({ date }) => date !== null)
      .map(({ transaction, date }) => ({ transaction, date: date as Date }))
      .filter(({ date }) => date.getTime() >= start.getTime() && date.getTime() <= end.getTime())
      .sort((a, b) => a.date.getTime() - b.date.getTime());

   const groups = new Map<number, DayAggregate>();
    const selectedAccountValue = this.selectedAccountValue();
    const selectedAccountNumber = selectedAccountValue === 'all' ? null : Number(selectedAccountValue);

    for (const { transaction, date } of filtered) {
      const bucketDate = this.getBucketDate(date, bucketByMonth);
      const key = bucketDate.getTime();
      const label = labelFormatter.format(bucketDate);
      const amount = Number(transaction.value ?? 0);

      let dir = transaction.direction;
      if (selectedAccountNumber != null && !Number.isNaN(selectedAccountNumber)) {
        if (transaction.fromAccountId === selectedAccountNumber) {
          dir = 'OUT';
        } else if (transaction.toAccountId === selectedAccountNumber) {
          dir = 'IN';
        }
      }

      let agg = groups.get(key);
      if (!agg) {
        agg = { date: new Date(bucketDate), label, incoming: 0, outgoing: 0, net: 0 };
        groups.set(key, agg);
      }
      if (dir === 'IN') {
        agg.incoming += amount;
      } else {
        agg.outgoing += amount;
      }
      agg.net = agg.incoming - agg.outgoing;
    }

    const aggregates: DayAggregate[] = [];
    const cursor = new Date(start);
    cursor.setHours(0, 0, 0, 0);
    while (cursor.getTime() <= end.getTime()) {
      const key = cursor.getTime();
      const existing = groups.get(key);
      const label = labelFormatter.format(cursor);
      aggregates.push(
        existing ?? {
          date: new Date(cursor),
          label,
          incoming: 0,
          outgoing: 0,
          net: 0
        }
      );
      if (bucketByMonth) {
        cursor.setMonth(cursor.getMonth() + 1);
      } else {
        cursor.setDate(cursor.getDate() + 1);
      }
    }

    const labels = aggregates.map((a) => a.label);
    const data = aggregates.map((a) => a.net);

    const totalIncoming = aggregates.reduce((s, a) => s + a.incoming, 0);
    const totalOutgoing = aggregates.reduce((s, a) => s + a.outgoing, 0);

    return {
      labels,
      data,
      aggregates,
      totalIncoming,
      totalOutgoing,
      net: totalIncoming - totalOutgoing
    };
  }

  private parseDateSafe(input: unknown): Date | null {
    if (!input) return null;

    if (input instanceof Date) {
      return Number.isNaN(input.getTime()) ? null : input;
    }

    const s = String(input);

    const normalized = s.replace(/(\.\d{3})\d+/, '$1');

    let d = new Date(normalized);
    if (!Number.isNaN(d.getTime())) return d;

    if (s.indexOf(' ') >= 0 && s.indexOf('T') === -1) {
      d = new Date(normalized.replace(' ', 'T'));
      if (!Number.isNaN(d.getTime())) return d;
    }

   const parsed = Date.parse(normalized);
    if (!Number.isNaN(parsed)) return new Date(parsed);

    return null;
  }

  private scheduleChartRender(): void {
    if (!this.chartViewReady) {
      return;
    }

    const requestId = ++this.chartRenderRequestId;

    if (typeof window === 'undefined') {
      void this.renderChart(requestId);
      return;
    }

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (requestId !== this.chartRenderRequestId) {
          return;
        }

        void this.renderChart(requestId);
      });
    });
  }

  private destroyChart(): void {
    try {
      if (this.chartInstance) {
        this.chartInstance.destroy();
        this.chartInstance = null;
      }
    } catch (e) {
      // todo
    }
  }

  private async renderChart(requestId: number): Promise<void> {
    if (requestId !== this.chartRenderRequestId) {
      return;
    }

    const model = this.chartModel();
    if (!this.canvasRef || !this.canvasRef.nativeElement) {
      return;
    }

    if (model.labels.length === 0) {
      this.destroyChart();
      return;
    }

    if (this.canvasRef.nativeElement.clientWidth === 0 || this.canvasRef.nativeElement.clientHeight === 0) {
      if (typeof window !== 'undefined') {
        requestAnimationFrame(() => {
          if (requestId === this.chartRenderRequestId) {
            void this.renderChart(requestId);
          }
        });
      }
      return;
    }

    // lazy import Chart.js
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    const { Chart, registerables } = await import('chart.js');

    if (requestId !== this.chartRenderRequestId) {
      return;
    }

    Chart.register(...registerables);

    this.destroyChart();

    const ctx = this.canvasRef.nativeElement.getContext('2d');
    if (!ctx) return;

    const yTicks: any = {
      callback: (val: unknown) => this.formatMoney(Number(val))
    };

    this.chartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: model.labels,
        datasets: [
          {
            label: this.translation.translate('STATISTICS.INCOMING'),
            data: model.aggregates.map(a => a.incoming),
            backgroundColor: 'rgba(40,167,69,0.7)',
            borderColor: 'rgba(40,167,69,1)',
            borderWidth: 1,
            categoryPercentage: 0.45,
            barPercentage: 0.9,
            minBarLength: 3
          },
          {
            label: this.translation.translate('STATISTICS.OUTGOING'),
            data: model.aggregates.map(a => -a.outgoing),
            backgroundColor: 'rgba(220,53,69,0.7)',
            borderColor: 'rgba(220,53,69,1)',
            borderWidth: 1,
            categoryPercentage: 0.45,
            barPercentage: 0.9,
            minBarLength: 3
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { right: 8 } },
        plugins: {
          legend: { display: true },
          tooltip: {
            callbacks: {
              label: (context: any) => {
                const label = context.dataset.label ?? '';
                const value = context.raw ?? 0;
                return `${label}: ${this.formatMoney(Number(value))}`;
              }
            }
          }
        },
        scales: {
          x: {
            type: 'category',
            offset: true,
            title: { display: true, text: this.translation.translate('STATISTICS.AXIS_DATE') },
            ticks: {
              autoSkip: false,
              maxRotation: 0,
              minRotation: 0
            }
          },
          y: {
            title: { display: true, text: this.translation.translate('STATISTICS.AXIS_AMOUNT') },
            ticks: yTicks
          }
        }
      }
    });
  }

  private getPeriodRange(period: Period): { start: Date; end: Date } {
    const end = new Date();
    end.setHours(23, 59, 59, 999);

    const start = new Date(end);
    start.setHours(0, 0, 0, 0);

    if (period === 'WEEKLY') {
      start.setDate(start.getDate() - 6);
    } else if (period === 'MONTHLY') {
      start.setDate(start.getDate() - 29);
    } else {
      start.setDate(1);
      start.setMonth(start.getMonth() - 11);
    }

    return { start, end };
  }

  private getBucketDate(date: Date, monthBucket: boolean): Date {
    const bucketDate = new Date(date);
    bucketDate.setHours(0, 0, 0, 0);

    if (monthBucket) {
      bucketDate.setDate(1);
    }

    return bucketDate;
  }
}


