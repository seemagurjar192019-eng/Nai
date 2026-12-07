import { formatExactINR } from './i18n';

export interface ThermalReceiptLine {
  label: string;
  qty?: number;
  rate?: number;
  amount: number;
}

export interface ThermalReceiptPayload {
  shopName: string;
  shopPhone?: string;
  gstNumber?: string;
  docTitle: string;
  docNumber?: string;
  dateStr: string;
  partyName: string;
  partyPhone?: string;
  items: ThermalReceiptLine[];
  subtotal?: number;
  discount?: number;
  gstTotal?: number;
  grandTotal: number;
  statusLabel?: string;
  footerNote?: string;
  columns?: 32 | 48;
}

function toAsciiSafe(text: string | undefined | null): string {
  return String(text || '')
    .replace(/₹/g, 'Rs.')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatMoney(val: number): string {
  const raw = Number(val);
  if (!Number.isFinite(raw)) return 'Rs.0';
  const n = Math.abs(raw) >= 1e13 ? Math.round(raw) : Math.round(raw * 100) / 100;
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  return `${sign}Rs.${formatExactINR(abs, Number.isInteger(abs) ? 0 : 2, false)}`;
}

function padTwoCol(left: string, right: string, width: number): string {
  const l = toAsciiSafe(left);
  const r = toAsciiSafe(right);
  if (l.length + r.length + 1 <= width) {
    return `${l}${' '.repeat(width - l.length - r.length)}${r}`;
  }
  const maxLeft = Math.max(4, width - r.length - 1);
  return `${l.slice(0, maxLeft)} ${r}`;
}

function centerText(text: string, width: number): string {
  const clean = toAsciiSafe(text).slice(0, width);
  const pad = Math.max(0, Math.floor((width - clean.length) / 2));
  return `${' '.repeat(pad)}${clean}`;
}

/**
 * Formats a crisp 58mm (32-col) or 80mm (48-col) monospace thermal receipt string.
 */
export function formatThermalReceiptText(payload: ThermalReceiptPayload): string {
  const w = payload.columns === 48 ? 48 : 32;
  const sep = '-'.repeat(w);
  const dblSep = '='.repeat(w);
  const lines: string[] = [];

  lines.push(centerText(payload.shopName || 'UCRED', w));
  if (payload.shopPhone) lines.push(centerText(`Ph: ${payload.shopPhone}`, w));
  if (payload.gstNumber) lines.push(centerText(`GSTIN: ${payload.gstNumber}`, w));
  lines.push(dblSep);
  lines.push(centerText(payload.docTitle || 'RECEIPT', w));
  lines.push(padTwoCol(payload.docNumber ? `#${payload.docNumber}` : 'Date:', payload.dateStr, w));
  lines.push(toAsciiSafe(`Party: ${payload.partyName}`).slice(0, w));
  if (payload.partyPhone) lines.push(toAsciiSafe(`Ph: ${payload.partyPhone}`).slice(0, w));
  lines.push(sep);

  for (const item of payload.items) {
    const qtyRate =
      item.qty !== undefined && item.rate !== undefined
        ? `${item.label} (${item.qty}x${Math.round(item.rate * 100) / 100})`
        : item.label;
    lines.push(padTwoCol(qtyRate, formatMoney(item.amount), w));
  }

  lines.push(sep);
  if (payload.subtotal !== undefined && payload.subtotal !== payload.grandTotal) {
    lines.push(padTwoCol('Subtotal', formatMoney(payload.subtotal), w));
  }
  if (payload.discount && payload.discount > 0) {
    lines.push(padTwoCol('Discount', `-${formatMoney(payload.discount)}`, w));
  }
  if (payload.gstTotal && payload.gstTotal > 0) {
    lines.push(padTwoCol('Tax / GST', formatMoney(payload.gstTotal), w));
  }
  lines.push(padTwoCol('TOTAL', formatMoney(payload.grandTotal), w));
  if (payload.statusLabel) {
    lines.push(padTwoCol('Status', payload.statusLabel, w));
  }
  lines.push(dblSep);
  lines.push(centerText(payload.footerNote || 'Thank you! Powered by Ucred', w));
  lines.push('');
  return lines.join('\n');
}

export function formatEscPosLoanReceipt(
  loan: {
    personName: string;
    personPhone?: string;
    principal: number;
    currentPrincipal?: number;
    ratePct?: number;
    ratePeriod?: string;
    startDate: string;
    settledAt?: string;
    note?: string;
  },
  businessName: string,
  todayStr: string,
  metrics?: {
    currentPrincipal: number;
    netInterestDue: number;
    totalDue: number;
    totalPaid: number;
    shortDurationEn?: string;
    isSettled?: boolean;
  }
): Uint8Array {
  const prin = metrics?.currentPrincipal ?? loan.currentPrincipal ?? loan.principal;
  const intDue = metrics?.netInterestDue ?? 0;
  const grandTotal = metrics?.totalDue ?? prin;
  const items: ThermalReceiptLine[] = [
    { label: `Start: ${loan.startDate}`, amount: loan.principal },
    { label: 'Principal Bal', amount: prin },
  ];
  if (intDue > 0) {
    items.push({ label: `Interest (${metrics?.shortDurationEn || ''})`, amount: intDue });
  }
  if (metrics && metrics.totalPaid > 0) {
    items.push({ label: 'Total Paid', amount: metrics.totalPaid });
  }

  const payload: ThermalReceiptPayload = {
    shopName: businessName,
    docTitle: metrics?.isSettled ? 'NO-DUES SLIP' : 'BYAJ KHATA SLIP',
    dateStr: todayStr,
    partyName: loan.personName,
    partyPhone: loan.personPhone,
    items,
    grandTotal,
    statusLabel: metrics?.isSettled ? 'SETTLED (RS. 0)' : 'ACTIVE DUE',
    footerNote: loan.note || (metrics?.isSettled ? 'Thank you! Account Closed' : 'Thank you! Powered by Ucred'),
  };
  return buildEscPosReceiptBytes(payload);
}

export function formatEscPosPartyStatement(payloadData: {
  businessName: string;
  partyName: string;
  partyPhone?: string;
  balance: number;
  transactions: Array<{ note: string; amount: number; direction: string; billDate: string }>;
  openingBalance: number;
  generatedDate: string;
}): Uint8Array {
  const items: ThermalReceiptLine[] = payloadData.transactions.map((tx) => ({
    label: `${tx.direction === 'given' ? 'Gave' : 'Got'}: ${tx.note || 'Entry'}`,
    amount: tx.amount,
  }));
  const payload: ThermalReceiptPayload = {
    shopName: payloadData.businessName,
    docTitle: 'PARTY STATEMENT',
    dateStr: payloadData.generatedDate,
    partyName: payloadData.partyName,
    partyPhone: payloadData.partyPhone,
    items: items.length > 0 ? items : [{ label: 'Opening Balance', amount: payloadData.openingBalance }],
    grandTotal: payloadData.balance,
    statusLabel: payloadData.balance > 0 ? 'DUE (LIABLE)' : payloadData.balance < 0 ? 'ADVANCE' : 'SETTLED',
    footerNote: 'Thank you for your business!',
  };
  return buildEscPosReceiptBytes(payload);
}

/**
 * Encodes thermal receipt into ESC/POS command bytes compatible with 58mm/80mm BLE thermal printers.
 */
export function buildEscPosReceiptBytes(payload: ThermalReceiptPayload): Uint8Array {
  const bytes: number[] = [];
  const pushText = (s: string) => {
    for (let i = 0; i < s.length; i++) {
      const code = s.charCodeAt(i);
      bytes.push(code >= 32 && code <= 126 ? code : 32);
    }
  };
  const lf = () => bytes.push(0x0a);

  // ESC @ (Initialize printer)
  bytes.push(0x1b, 0x40);
  // ESC a 1 (Center) + ESC E 1 (Bold on) for shop title
  bytes.push(0x1b, 0x61, 0x01);
  bytes.push(0x1b, 0x45, 0x01);
  pushText(toAsciiSafe(payload.shopName || 'UCRED').slice(0, payload.columns === 48 ? 48 : 32));
  lf();
  bytes.push(0x1b, 0x45, 0x00);

  // Switch back left align (ESC a 0) for full formatted body
  bytes.push(0x1b, 0x61, 0x00);
  const fullText = formatThermalReceiptText(payload);
  // Skip first line since header already printed bold centered
  const restLines = fullText.split('\n').slice(1);
  for (const line of restLines) {
    pushText(line);
    lf();
  }

  // Feed 3 lines & partial paper cut (GS V 1)
  bytes.push(0x1b, 0x64, 0x03);
  bytes.push(0x1d, 0x56, 0x01);

  return new Uint8Array(bytes);
}

interface BleCharacteristicLike {
  properties?: { write?: boolean; writeWithoutResponse?: boolean };
  writeValueWithResponse?: (data: BufferSource) => Promise<void>;
  writeValueWithoutResponse?: (data: BufferSource) => Promise<void>;
  writeValue?: (data: BufferSource) => Promise<void>;
}

interface BleServiceLike {
  getCharacteristics: () => Promise<BleCharacteristicLike[]>;
}

interface BleGattServerLike {
  connect: () => Promise<{
    getPrimaryServices: () => Promise<BleServiceLike[]>;
    disconnect?: () => void;
  }>;
  disconnect?: () => void;
}

interface BleDeviceLike {
  gatt?: BleGattServerLike;
}

/**
 * Sends raw ESC/POS bytes to a paired Bluetooth thermal printer over Web Bluetooth GATT.
 * Chunks payloads into 20-byte MTU-safe packets for universal BLE compatibility.
 */
export async function printEscPosViaBluetooth(escPosBytes: Uint8Array): Promise<{ success: boolean; message: string }> {
  try {
    const nav = typeof navigator !== 'undefined' ? (navigator as unknown as { bluetooth?: { requestDevice: (opts: unknown) => Promise<BleDeviceLike> } }) : undefined;
    if (!nav?.bluetooth) {
      return { success: false, message: 'Web Bluetooth is not supported in this browser. Use Print / PDF 58mm slip instead.' };
    }

    const device = await nav.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: [
        '000018f0-0000-1000-8000-00805f9b34fb',
        '0000ffe0-0000-1000-8000-00805f9b34fb',
        '0000ff00-0000-1000-8000-00805f9b34fb',
        'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
      ],
    });

    const server = await device.gatt?.connect();
    if (!server) {
      return { success: false, message: 'Could not connect to selected Bluetooth printer.' };
    }

    try {
      const services = await server.getPrimaryServices();
      let targetChar: BleCharacteristicLike | null = null;

      for (const svc of services) {
        const chars = await svc.getCharacteristics();
        const writable = chars.find(
          (c) => c.properties?.writeWithoutResponse || c.properties?.write
        );
        if (writable) {
          targetChar = writable;
          break;
        }
      }

      if (!targetChar) {
        return { success: false, message: 'No writable print characteristic found on Bluetooth device.' };
      }

      const chunkSize = 20;
      for (let offset = 0; offset < escPosBytes.length; offset += chunkSize) {
        const chunk = escPosBytes.slice(offset, offset + chunkSize);
        const buffer = new Uint8Array(chunk).buffer;
        if (targetChar.writeValueWithoutResponse && targetChar.properties?.writeWithoutResponse) {
          await targetChar.writeValueWithoutResponse(buffer);
        } else if (targetChar.writeValueWithResponse) {
          await targetChar.writeValueWithResponse(buffer);
        } else if (targetChar.writeValue) {
          await targetChar.writeValue(buffer);
        }
        await new Promise((r) => setTimeout(r, 18));
      }
      return { success: true, message: 'Receipt printed successfully via Bluetooth' };
    } finally {
      try {
        server.disconnect?.();
      } catch {
        // Ignore disconnect cleanup
      }
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Bluetooth print error';
    return { success: false, message: msg };
  }
}
