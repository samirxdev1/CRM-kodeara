import { AppError } from '../errors';

export function assertPaise(amount: unknown, fieldName = 'amount'): number {
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 0) {
    throw AppError.badRequest(`${fieldName} must be a non-negative safe integer in paise`);
  }
  return amount;
}

export function calculateGst(amount: number, gstRatePercent: number): number {
  assertPaise(amount, 'amount');
  if (typeof gstRatePercent !== 'number' || gstRatePercent < 0 || gstRatePercent > 100) {
    throw AppError.badRequest('gstRate must be a number between 0 and 100');
  }
  return Math.round((amount * gstRatePercent) / 100);
}

export function calculateDiscount(amount: number, discount: number): number {
  assertPaise(amount, 'amount');
  assertPaise(discount, 'discount');
  if (discount > amount) {
    throw AppError.badRequest('Discount cannot exceed the total amount');
  }
  return discount;
}

export function calculateLineTotal(qty: number, rate: number): number {
  if (!Number.isSafeInteger(qty) || qty <= 0) {
    throw AppError.badRequest('Quantity must be a positive integer');
  }
  assertPaise(rate, 'rate');
  const total = qty * rate;
  if (!Number.isSafeInteger(total)) {
    throw AppError.badRequest('Line item total exceeds safe integer limit');
  }
  return total;
}

export interface QuotationCalculationInput {
  serviceLines: Array<{ amount: number }>;
  hostingTotal?: number;
  discount?: number;
  gstEnabled?: boolean;
  gstRate?: number;
}

export interface QuotationCalculationOutput {
  servicesTotal: number;
  discount: number;
  taxableAmount: number;
  gstAmount: number;
  grandTotal: number;
}

export function calculateQuotationTotals(
  input: QuotationCalculationInput,
): QuotationCalculationOutput {
  const servicesTotal = input.serviceLines.reduce((sum, line) => {
    assertPaise(line.amount, 'service line amount');
    return sum + line.amount;
  }, 0);

  const hostingTotal = input.hostingTotal ? assertPaise(input.hostingTotal, 'hostingTotal') : 0;
  const subtotal = servicesTotal + hostingTotal;

  const discount = input.discount ? calculateDiscount(subtotal, input.discount) : 0;
  const taxableAmount = subtotal - discount;

  let gstAmount = 0;
  if (input.gstEnabled) {
    const rate = input.gstRate ?? 18;
    gstAmount = calculateGst(taxableAmount, rate);
  }

  const grandTotal = taxableAmount + gstAmount;

  return {
    servicesTotal,
    discount,
    taxableAmount,
    gstAmount,
    grandTotal,
  };
}

export interface InvoiceCalculationInput {
  items: Array<{ qty: number; rate: number; amount: number }>;
  discount?: number;
  gstEnabled?: boolean;
  gstRate?: number;
}

export interface InvoiceCalculationOutput {
  subtotal: number;
  discount: number;
  taxableAmount: number;
  gstAmount: number;
  total: number;
}

export function calculateInvoiceTotals(input: InvoiceCalculationInput): InvoiceCalculationOutput {
  let subtotal = 0;
  for (const item of input.items) {
    const expectedAmount = calculateLineTotal(item.qty, item.rate);
    subtotal += expectedAmount;
  }

  const discount = input.discount ? calculateDiscount(subtotal, input.discount) : 0;
  const taxableAmount = subtotal - discount;

  let gstAmount = 0;
  if (input.gstEnabled) {
    const rate = input.gstRate ?? 18;
    gstAmount = calculateGst(taxableAmount, rate);
  }

  const total = taxableAmount + gstAmount;

  return {
    subtotal,
    discount,
    taxableAmount,
    gstAmount,
    total,
  };
}

export function calculatePaymentBalance(
  total: number,
  currentPaidAmount: number,
  newPaymentAmount: number,
): {
  newPaidAmount: number;
  balance: number;
  status: 'paid' | 'partially_paid' | 'sent';
} {
  assertPaise(total, 'invoice total');
  assertPaise(currentPaidAmount, 'current paid amount');
  assertPaise(newPaymentAmount, 'new payment amount');

  const newPaidAmount = currentPaidAmount + newPaymentAmount;
  if (newPaidAmount > total) {
    throw AppError.badRequest(
      `Payment amount ${newPaymentAmount} would result in overpayment. Remaining balance is ${total - currentPaidAmount}`,
    );
  }

  const balance = total - newPaidAmount;
  let status: 'paid' | 'partially_paid' | 'sent' = 'sent';

  if (balance === 0) {
    status = 'paid';
  } else if (newPaidAmount > 0) {
    status = 'partially_paid';
  }

  return {
    newPaidAmount,
    balance,
    status,
  };
}
