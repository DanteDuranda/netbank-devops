import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NotificationService } from '../../../services/notification/notification';
import { CreateTransactionComponent } from './create-transaction';

const account = (accountNumber: string, type: string) => ({
  accountNumber,
  type,
  name: 'Teszt',
  currency: 'EUR'
});

describe('CreateTransactionComponent', () => {
  let fixture: ComponentFixture<CreateTransactionComponent>;
  let server: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CreateTransactionComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    fixture = TestBed.createComponent(CreateTransactionComponent);
    server = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    server
      .expectOne('/api/accounts/me')
      .flush([account('1000000000000001', 'CURRENT'), account('1000000000000002', 'SAVINGS')]);
  });

  afterEach(() => server.verify());

  function send(value: string, to = '2000000000000001') {
    fixture.componentInstance.transferForm.patchValue({ toAccountId: to, value });
    fixture.componentInstance.submit();
    return server.expectOne('/api/transactions');
  }

  it('hiba után ugyanazzal a kulccsal ismétel, módosított összegnél újat küld', () => {
    const first = send('10');
    const key = first.request.headers.get('Idempotency-Key');
    expect(key).toMatch(/^[0-9a-f-]{36}$/);
    first.flush(
      { messageKey: 'TRANSACTION.WARNING.EXCHANGE_RATE_UNAVAILABLE' },
      { status: 503, statusText: 'Service Unavailable' }
    );
    expect(TestBed.inject(NotificationService).notification()?.type).toBe('error');

    const again = send('10');
    expect(again.request.headers.get('Idempotency-Key')).toBe(key);
    again.flush({ id: 1 });

    const next = send('10');
    expect(next.request.headers.get('Idempotency-Key')).not.toBe(key);
    next.flush({}, { status: 500, statusText: 'Error' });
    const changed = send('11');
    expect(changed.request.headers.get('Idempotency-Key')).not.toBe(
      next.request.headers.get('Idempotency-Key')
    );
    changed.flush({ id: 2 });
  });

  it('megtakarításról idegen számlára el sem küldi a kérést', () => {
    fixture.componentInstance.transferForm.patchValue({
      fromAccountId: '1000000000000002',
      toAccountId: '2000000000000001',
      value: '10'
    });
    fixture.componentInstance.submit();
    server.expectNone('/api/transactions');
  });

  it('nulla vagy negatív összeget nem enged', () => {
    for (const value of ['0', '-5', '']) {
      fixture.componentInstance.transferForm.patchValue({ toAccountId: '2000000000000001', value });
      expect(fixture.componentInstance.canSubmit()).toBe(false);
    }
  });
});
