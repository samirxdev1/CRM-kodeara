import { ClientSession } from 'mongoose';
import { Counter } from '../models/Counter';
import { Setting } from '../models/Setting';
import { AppError } from '../errors';

export type DocumentType = 'quotation' | 'invoice' | 'receipt';

export async function getNextDocumentNumber(
  type: DocumentType,
  year = new Date().getFullYear(),
  session?: ClientSession | null,
): Promise<string> {
  // Retrieve settings to find format template
  const settings = await Setting.findOne().lean();

  let format = 'KDR-{YYYY} / {NNN}';
  if (type === 'invoice') {
    format = settings?.numbering?.invoiceFormat || 'KDR-INV-{YYYY} / {NNN}';
  } else if (type === 'receipt') {
    format = settings?.numbering?.receiptFormat || 'KDR-RCT-{YYYY} / {NNN}';
  } else if (type === 'quotation') {
    format = settings?.numbering?.quotationFormat || 'KDR-{YYYY} / {NNN}';
  }

  const query = { type, year };
  const update = { $inc: { seq: 1 } };
  const options = { upsert: true, new: true, session: session ?? undefined };

  const counter = await Counter.findOneAndUpdate(query, update, options);
  if (!counter) {
    throw AppError.internal('Failed to generate document sequence number');
  }

  const seq = counter.seq;
  return formatDocumentNumber(format, year, seq);
}

export function formatDocumentNumber(format: string, year: number, seq: number): string {
  let result = format.replace('{YYYY}', year.toString());

  // Match {NNN...} where length of N defines padding
  const match = result.match(/\{(N+)\}/);
  if (match) {
    const padLength = match[1].length;
    const paddedSeq = seq.toString().padStart(padLength, '0');
    result = result.replace(match[0], paddedSeq);
  } else {
    result = `${result}-${seq}`;
  }

  return result;
}
