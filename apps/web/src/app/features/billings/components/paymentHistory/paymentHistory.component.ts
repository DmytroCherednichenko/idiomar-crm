import { Component, input, output } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { METHOD_LABELS, Payment, STATUS_LABELS } from '../../billings.service';
import { EmptyStateComponent } from '../../../../shared/components/emptyState/emptyState.component';

@Component({
  selector: 'app-payment-history',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, EmptyStateComponent],
  templateUrl: './paymentHistory.component.html',
  styleUrl: './paymentHistory.component.css',
})
export class PaymentHistoryComponent {
    payments = input<Payment[]>([]);
    canManage = input(false);
    showStudent = input(false);

    markPaid = output<Payment>();
    remove = output<Payment>();

    statusLabels = STATUS_LABELS;
    methodLabels = METHOD_LABELS;
}