import { Component, computed, input } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { Payment } from '../../billings.service';

@Component({
  selector: 'app-billing-balance',
  standalone: true,
  imports: [CurrencyPipe],
  templateUrl: './billingBalance.component.html',
  styleUrl: './billingBalance.component.css',
})
export class BillingBalanceComponent {
  payments = input<Payment[]>([]);

  pending = computed(() =>
    this.payments()
      .filter((p) => p.status === 'pending')
      .reduce((sum, p) => sum + p.amount, 0),
  );

  paid = computed(() =>
    this.payments()
      .filter((p) => p.status === 'paid')
      .reduce((sum, p) => sum + p.amount, 0),
  );

  count = computed(() => this.payments().length);
}
