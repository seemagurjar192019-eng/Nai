import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildEscPosReceiptBytes, formatThermalReceiptText } from './thermal-printer';

describe('58mm & 80mm ESC/POS Thermal Receipt Engine', () => {
  it('formats 32-column 58mm and 48-column 80mm ASCII-safe receipts cleanly', () => {
    const text58 = formatThermalReceiptText({
      shopName: 'Kesar Kirana Store',
      shopPhone: '9876543210',
      gstNumber: '27AABCU9603R1ZM',
      docTitle: 'TAX INVOICE',
      docNumber: 'INV-104',
      dateStr: '2026-12-05',
      partyName: 'Ramesh Patel',
      items: [
        { label: 'Toor Dal 5kg', qty: 2, rate: 800, amount: 1600 },
        { label: 'Mustard Oil', qty: 1, rate: 250, amount: 250 },
      ],
      subtotal: 1850,
      discount: 50,
      gstTotal: 90,
      grandTotal: 1890,
      statusLabel: 'Paid',
      columns: 32,
    });

    const lines = text58.split('\n');
    for (const line of lines) {
      assert.ok(line.length <= 32, `58mm line exceeded 32 chars: "${line}"`);
      assert.equal(/[^\x00-\x7E]/.test(line), false, `Non-ASCII char found in "${line}"`);
    }
    assert.ok(text58.includes('INV-104'));
    assert.ok(text58.includes('Rs.1,890'));

    const text80 = formatThermalReceiptText({
      shopName: 'Kesar Kirana Store',
      docTitle: 'PARTY STATEMENT',
      dateStr: '2026-12-05',
      partyName: 'Suresh',
      items: [{ label: 'Opening Balance', amount: 4200 }],
      grandTotal: 4200,
      columns: 48,
    });
    assert.ok(text80.includes('================================================'));
  });

  it('builds ESC/POS binary byte sequence with ESC @ init, bold header, and GS V cut trailer', () => {
    const bytes = buildEscPosReceiptBytes({
      shopName: 'Patel Traders',
      docTitle: 'BYAJ SLIP',
      dateStr: '2026-12-05',
      partyName: 'Mohan',
      items: [{ label: 'Principal + Interest', amount: 10300 }],
      grandTotal: 10300,
    });

    assert.ok(bytes instanceof Uint8Array);
    assert.ok(bytes.length > 80);
    // Starts with ESC @ (0x1B 0x40)
    assert.equal(bytes[0], 0x1b);
    assert.equal(bytes[1], 0x40);
    // Ends with partial cut GS V 1 (0x1D 0x56 0x01)
    assert.equal(bytes[bytes.length - 3], 0x1d);
    assert.equal(bytes[bytes.length - 2], 0x56);
    assert.equal(bytes[bytes.length - 1], 0x01);
  });
});
