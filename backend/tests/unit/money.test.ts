import { describe, it, expect } from 'vitest';
import {
  assertPaise,
  calculateGst,
  calculateDiscount,
  calculateLineTotal,
  calculateQuotationTotals,
  calculateInvoiceTotals,
  calculatePaymentBalance,
} from '../../src/utils/money';

describe('money: assertPaise', () => {
  it('accepts non-negative safe integers', () => {
    expect(assertPaise(0)).toBe(0);
    expect(assertPaise(1000000)).toBe(1000000);
  });

  it('rejects negative, fractional and unsafe integers', () => {
    expect(() => assertPaise(-1)).toThrow();
    expect(() => assertPaise(1.5)).toThrow();
    expect(() => assertPaise(Number.MAX_SAFE_INTEGER + 2)).toThrow();
  });

  it('rejects non-numbers', () => {
    expect(() => assertPaise('100')).toThrow();
    expect(() => assertPaise(null)).toThrow();
  });
});

describe('money: GST', () => {
  it('computes 18% GST rounded to the nearest paise', () => {
    expect(calculateGst(1000000, 18)).toBe(180000);
    // 10150682 * 0.18 = 1827122.76 -> 1827123
    expect(calculateGst(10150682, 18)).toBe(1827123);
  });

  it('rejects an out-of-range rate', () => {
    expect(() => calculateGst(1000, 101)).toThrow();
    expect(() => calculateGst(1000, -1)).toThrow();
  });
});

describe('money: discount', () => {
  it('returns the discount when it does not exceed the amount', () => {
    expect(calculateDiscount(1000000, 100000)).toBe(100000);
  });

  it('rejects a discount greater than the amount', () => {
    expect(() => calculateDiscount(100000, 200000)).toThrow();
  });
});

describe('money: line totals', () => {
  it('multiplies qty by rate', () => {
    expect(calculateLineTotal(2, 500000)).toBe(1000000);
  });

  it('rejects non-positive quantity', () => {
    expect(() => calculateLineTotal(0, 500000)).toThrow();
  });
});

describe('money: quotation totals', () => {
  it('sums service lines and hosting without GST', () => {
    const result = calculateQuotationTotals({
      serviceLines: [{ amount: 2500000 }, { amount: 5000000 }, { amount: 1500000 }],
      hostingTotal: 1250682,
      gstEnabled: false,
    });
    expect(result.servicesTotal).toBe(9000000);
    expect(result.discount).toBe(0);
    expect(result.gstAmount).toBe(0);
    expect(result.grandTotal).toBe(10250682);
  });

  it('applies discount then GST on the taxable amount', () => {
    const result = calculateQuotationTotals({
      serviceLines: [{ amount: 2500000 }, { amount: 5000000 }, { amount: 1500000 }],
      hostingTotal: 1250682,
      discount: 100000,
      gstEnabled: true,
      gstRate: 18,
    });
    expect(result.discount).toBe(100000);
    expect(result.gstAmount).toBe(1827123);
    expect(result.grandTotal).toBe(10150682 + 1827123);
  });
});

describe('money: invoice totals', () => {
  it('computes subtotal, GST and total from line items', () => {
    const result = calculateInvoiceTotals({
      items: [{ qty: 2, rate: 50000, amount: 0 }],
      gstEnabled: true,
      gstRate: 18,
    });
    expect(result.subtotal).toBe(100000);
    expect(result.gstAmount).toBe(18000);
    expect(result.total).toBe(118000);
  });
});

describe('money: payment balance', () => {
  it('marks an invoice partially paid on a partial payment', () => {
    const result = calculatePaymentBalance(100000, 0, 40000);
    expect(result.newPaidAmount).toBe(40000);
    expect(result.balance).toBe(60000);
    expect(result.status).toBe('partially_paid');
  });

  it('marks an invoice paid when the balance reaches zero', () => {
    const result = calculatePaymentBalance(100000, 60000, 40000);
    expect(result.balance).toBe(0);
    expect(result.status).toBe('paid');
  });

  it('rejects overpayment', () => {
    expect(() => calculatePaymentBalance(100000, 60000, 50000)).toThrow();
  });
});
