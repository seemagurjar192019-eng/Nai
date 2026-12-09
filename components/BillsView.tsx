'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  FileCheck,
  FileText,
  MessageCircle,
  Mic,
  Package,
  Plus,
  Printer,
  Receipt,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { haptics } from '@/utils/haptics';
import { DetentSheetOverlay } from './motion/DetentSheetOverlay';
import { SNAPPY_SPRING } from './motion/SpatialMotionEngine';
import {
  buildBillShareMessage,
  buildUpiUri,
  buildWhatsAppUrl,
  formatDateTime,
  formatINR,
  getLocalDateKey,
  isValidIndianMobile,
  splitCgstSgst,
} from '@/lib/i18n';
import { Capacitor } from '@capacitor/core';
import { useBackStack } from '@/hooks/useBackStack';
import { openExternalNativeUrl, saveAndShareDocument } from '@/lib/native-permissions';
import type {
  BillDocType,
  BillDocument,
  BillLineItem,
  BillPaymentStatus,
  BillTemplateId,
  Business,
  CashbookMode,
  LanguageCode,
  StockItem,
} from '@/lib/types';

export interface BillExternalDraft {
  customerName: string;
  customerPhone?: string;
  items?: BillLineItem[];
  paymentStatus?: BillPaymentStatus;
  notes?: string;
}

interface BillsViewProps {
  bills: BillDocument[];
  stockItems: StockItem[];
  business: Business;
  language?: LanguageCode;
  prefillCustomer?: { name: string; phone: string } | null;
  externalDraft?: BillExternalDraft | null;
  onClearPrefill?: () => void;
  onOpenVoiceBill?: () => void;
  onSaveBill: (payload: {
    docType: BillDocType;
    billNumber: string;
    customerName: string;
    customerPhone: string;
    items: BillLineItem[];
    discountAmount: number;
    paymentStatus: BillPaymentStatus;
    syncToGalla?: { mode: CashbookMode } | null;
    templateId: BillTemplateId;
    notes: string;
    billDate: string;
  }) => Promise<{ deductedCount: number }>;
  onConvertQuote: (quote: BillDocument) => Promise<{ billNumber: string; deductedCount: number }>;
  onDeleteBill: (billId: string) => Promise<void>;
}

export function getNextSequenceNumber(bills: BillDocument[], docType: BillDocType): string {
  const prefix = docType === 'bill' ? 'INV' : 'QT';
  let maxNum = 0;
  for (const b of bills) {
    if (b.docType !== docType) continue;
    const m = String(b.billNumber || '').match(/(\d+)$/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `${prefix}-${String(maxNum + 1).padStart(3, '0')}`;
}

export const BillsView: React.FC<BillsViewProps> = ({
  bills,
  stockItems,
  business,
  language = 'en',
  prefillCustomer,
  externalDraft,
  onClearPrefill,
  onOpenVoiceBill,
  onSaveBill,
  onConvertQuote,
  onDeleteBill,
}) => {
  const hi = language === 'hi';
  const prefersReducedMotion = useReducedMotion();
  const [docTypeFilter, setDocTypeFilter] = useState<BillDocType>('bill');
  const [searchQuery, setSearchQuery] = useState('');
  const [creating, setCreating] = useState(Boolean(prefillCustomer || externalDraft));
  const [customerName, setCustomerName] = useState(
    externalDraft?.customerName || prefillCustomer?.name || ''
  );
  const [customerPhone, setCustomerPhone] = useState(
    externalDraft?.customerPhone || prefillCustomer?.phone || ''
  );
  const [templateId, setTemplateId] = useState<BillTemplateId>('gst-color');
  const [paymentStatus, setPaymentStatus] = useState<BillPaymentStatus>(
    externalDraft?.paymentStatus || 'paid'
  );
  const [syncGallaMode, setSyncGallaMode] = useState<CashbookMode | null>('cash');
  const [discountAmount, setDiscountAmount] = useState<string>('');
  const [notes, setNotes] = useState(
    externalDraft?.notes || 'Thank you for shopping with us!'
  );
  const [items, setItems] = useState<BillLineItem[]>(
    externalDraft?.items && externalDraft.items.length > 0
      ? externalDraft.items
      : [{ name: 'Grocery Item', qty: 1, rate: 500, gstRate: 5 }]
  );
  const [saving, setSaving] = useState(false);
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [armedDeleteId, setArmedDeleteId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [listError, setListError] = useState('');
  const [previewBill, setPreviewBill] = useState<BillDocument | null>(null);
  const [deductNotice, setDeductNotice] = useState('');

  useEffect(() => {
    const cleanPrint = () => {
      document.body.classList.remove('printing-bill');
    };
    window.addEventListener('afterprint', cleanPrint);
    return () => {
      window.removeEventListener('afterprint', cleanPrint);
      cleanPrint();
    };
  }, []);

  useBackStack(creating && !saving, () => {
    setCreating(false);
    if (onClearPrefill) onClearPrefill();
  });
  useBackStack(Boolean(previewBill), () => setPreviewBill(null));

  const escapeHtml = (val: string) =>
    String(val || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const handlePrintBill = async () => {
    if (Capacitor.isNativePlatform() && previewBill) {
      const split = splitCgstSgst(previewBill.totalGst);
      const rowsHtml = previewBill.items
        .map(
          (it) =>
            `<tr><td>${escapeHtml(it.name)}</td><td style="text-align:right">${it.qty}</td><td style="text-align:right">${escapeHtml(formatINR(it.rate))}</td><td style="text-align:right">${it.gstRate}%</td><td style="text-align:right"><strong>${escapeHtml(formatINR(it.qty * it.rate * (1 + it.gstRate / 100)))}</strong></td></tr>`
        )
        .join('');
      const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(previewBill.billNumber)}</title><style>body{font-family:-apple-system,sans-serif;padding:20px;color:#0f172a;max-width:680px;margin:0 auto}h1{margin:0 0 4px;font-size:20px}p{margin:2px 0;font-size:13px;color:#475569}table{width:100%;border-collapse:collapse;margin:16px 0;font-size:13px}th,td{padding:8px 6px;border-bottom:1px solid #e2e8f0;text-align:left}th{font-size:11px;text-transform:uppercase;color:#64748b}.tot{max-width:260px;margin-left:auto;font-size:13px}.row{display:flex;justify-content:space-between;padding:3px 0}.grand{font-size:16px;font-weight:800;border-top:2px solid #0f172a;padding-top:6px;margin-top:6px}</style></head><body><h1>${escapeHtml(business.name)}</h1>${business.gstNumber ? `<p>GSTIN: ${escapeHtml(business.gstNumber)}</p>` : ''}${business.phone ? `<p>Phone: +91 ${escapeHtml(business.phone)}</p>` : ''}<hr style="border:none;border-top:1px solid #e2e8f0;margin:12px 0"><p><strong>${previewBill.docType === 'bill' ? 'Invoice' : 'Quote'}:</strong> ${escapeHtml(previewBill.billNumber)} · ${escapeHtml(formatDateTime(previewBill.billDate))}</p><p><strong>Bill To:</strong> ${escapeHtml(previewBill.customerName)}${previewBill.customerPhone ? ` (+91 ${escapeHtml(previewBill.customerPhone)})` : ''}</p><table><thead><tr><th>Item</th><th style="text-align:right">Qty</th><th style="text-align:right">Rate</th><th style="text-align:right">GST</th><th style="text-align:right">Total</th></tr></thead><tbody>${rowsHtml}</tbody></table><div class="tot"><div class="row"><span>Subtotal</span><span>${escapeHtml(formatINR(previewBill.subtotal))}</span></div><div class="row"><span>CGST (50%)</span><span>${escapeHtml(formatINR(split.cgst))}</span></div><div class="row"><span>SGST (50%)</span><span>${escapeHtml(formatINR(split.sgst))}</span></div>${Number(previewBill.discountAmount) > 0 ? `<div class="row"><span>Discount</span><span>-${escapeHtml(formatINR(Number(previewBill.discountAmount)))}</span></div>` : ''}<div class="row grand"><span>Grand Total</span><span>${escapeHtml(formatINR(previewBill.totalAmount))}</span></div></div>${previewBill.notes ? `<p style="margin-top:16px">Note: ${escapeHtml(previewBill.notes)}</p>` : ''}</body></html>`;
      await saveAndShareDocument({
        fileName: `${previewBill.billNumber || 'ucred-bill'}.html`,
        content: html,
        mimeType: 'text/html',
        title: previewBill.billNumber || 'Ucred Bill',
        text: `${previewBill.billNumber} - ${previewBill.customerName}`,
      });
      return;
    }
    document.body.classList.add('printing-bill');
    window.print();
    setTimeout(() => {
      document.body.classList.remove('printing-bill');
    }, 1500);
  };

  const typeBills = useMemo(
    () =>
      bills
        .filter((b) => b.docType === docTypeFilter)
        .sort((a, b) => b.billDate.localeCompare(a.billDate)),
    [bills, docTypeFilter]
  );

  const filteredBills = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return typeBills;
    return typeBills.filter(
      (b) =>
        b.billNumber.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        (b.customerPhone || '').toLowerCase().includes(q)
    );
  }, [typeBills, searchQuery]);

  const totalSales = useMemo(
    () => typeBills.reduce((s, b) => s + b.totalAmount, 0),
    [typeBills]
  );
  const totalGst = useMemo(() => typeBills.reduce((s, b) => s + b.totalGst, 0), [typeBills]);

  const subtotal = items.reduce((s, i) => s + (i.qty || 0) * (i.rate || 0), 0);
  const gstSum = items.reduce(
    (s, i) => s + ((i.qty || 0) * (i.rate || 0) * (i.gstRate || 0)) / 100,
    0
  );
  const cleanDiscount = Math.max(
    0,
    Math.min(subtotal + gstSum, Math.round((Number(discountAmount) || 0) * 100) / 100)
  );
  const grandTotal = Math.max(
    0,
    Math.round((subtotal + gstSum - cleanDiscount) * 100) / 100
  );

  const handleCreate = async () => {
    setError('');
    setDeductNotice('');
    if (!customerName.trim()) {
      setError('Customer name is required.');
      return;
    }
    if (customerPhone && !isValidIndianMobile(customerPhone)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (items.every((i) => !i.name.trim())) {
      setError('Add at least one item.');
      return;
    }
    setSaving(true);
    try {
      const nextNum = getNextSequenceNumber(bills, docTypeFilter);
      const effectiveStatus: BillPaymentStatus =
        docTypeFilter === 'quote' ? 'paid' : paymentStatus;
      const syncToGalla =
        docTypeFilter === 'bill' && effectiveStatus === 'paid' && syncGallaMode
          ? { mode: syncGallaMode }
          : null;
      const res = await onSaveBill({
        docType: docTypeFilter,
        billNumber: nextNum,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        items,
        discountAmount: cleanDiscount,
        paymentStatus: effectiveStatus,
        syncToGalla,
        templateId,
        notes,
        billDate: new Date().toISOString(),
      });
      setCreating(false);
      const notices: string[] = [];
      if (res.deductedCount > 0) {
        notices.push(`deducted stock for ${res.deductedCount} item(s)`);
      }
      if (docTypeFilter === 'bill' && effectiveStatus === 'unpaid') {
        notices.push(`posted ${formatINR(grandTotal)} Credit to ${customerName.trim()}'s Ledger`);
      }
      if (syncToGalla) {
        notices.push(`synced ${formatINR(grandTotal)} to Cashbook (${syncToGalla.mode.toUpperCase()})`);
      }
      if (notices.length > 0) {
        setDeductNotice(`Saved ${nextNum} & ${notices.join(' · ')}.`);
      }
      if (onClearPrefill) onClearPrefill();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create bill.');
    } finally {
      setSaving(false);
    }
  };

  const handleConvert = async (quote: BillDocument) => {
    setListError('');
    setConvertingId(quote.id);
    try {
      const res = await onConvertQuote(quote);
      setDeductNotice(
        `Converted ${quote.billNumber} to Bill ${res.billNumber}${
          res.deductedCount > 0 ? ` (${res.deductedCount} stock item(s) deducted)` : ''
        }.`
      );
      setPreviewBill(null);
      setDocTypeFilter('bill');
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'Failed to convert quote to bill.');
    } finally {
      setConvertingId(null);
    }
  };

  const handleSafeDelete = async (billId: string) => {
    setListError('');
    try {
      await onDeleteBill(billId);
      setArmedDeleteId(null);
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'Failed to delete bill.');
    }
  };

  if (previewBill) {
    const upi = buildUpiUri(
      business.upiId || 'shop@upi',
      business.name,
      previewBill.totalAmount
    );
    const isColored = previewBill.templateId === 'gst-color';
    const isThermal = previewBill.templateId === 'thermal-58';
    const taxSplit = splitCgstSgst(previewBill.totalGst);
    const shareText = buildBillShareMessage({
      docType: previewBill.docType,
      billNumber: previewBill.billNumber,
      shopName: business.name,
      customerName: previewBill.customerName,
      totalAmount: previewBill.totalAmount,
      billDate: getLocalDateKey(new Date(previewBill.billDate)),
      paymentStatus: previewBill.paymentStatus,
      upiId: business.upiId,
      language,
      items: previewBill.items,
    });
    const waUrl = buildWhatsAppUrl(previewBill.customerPhone, shareText);

    if (isThermal) {
      return (
        <div className="space-y-4 pb-8">
          <div className="no-print flex items-center justify-between gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setPreviewBill(null)}
              className="min-h-[44px] px-4 rounded-full liquid-glass text-sm font-bold text-[var(--ink)] inline-flex items-center gap-1.5 active:scale-95 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{hi ? 'वापस' : 'Back'}</span>
            </button>
            <div className="flex items-center gap-2">
              {previewBill.docType === 'quote' && (
                <button
                  type="button"
                  disabled={convertingId === previewBill.id}
                  onClick={() => handleConvert(previewBill)}
                  className="min-h-[44px] px-3.5 rounded-full bg-[var(--alert-amber)] text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm active:scale-95 transition"
                >
                  <FileCheck className="w-4 h-4" />
                  <span>
                    {convertingId === previewBill.id
                      ? hi ? 'बदल रहे हैं...' : 'Converting...'
                      : hi ? 'बिल बनाएं' : 'Convert'}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  void openExternalNativeUrl(waUrl);
                }}
                className="min-h-[44px] px-3.5 rounded-full bg-[var(--debit-green)] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm active:scale-95 transition"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{hi ? 'भेजें' : 'Share'}</span>
              </button>
              <button
                type="button"
                onClick={handlePrintBill}
                className="min-h-[44px] px-4 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] text-sm font-bold inline-flex items-center gap-2 tactile-key-primary active:scale-95 transition"
              >
                <Printer className="w-4 h-4" />
                <span>{hi ? '58mm प्रिंट' : 'Print 58mm'}</span>
              </button>
            </div>
          </div>

          <div className="print-area print-thermal-58 mx-auto w-full max-w-[300px] bg-white text-slate-900 border border-dashed border-slate-400 p-4 font-mono text-xs space-y-3 shadow-sm">
            <div className="text-center border-b border-dashed border-slate-400 pb-2 space-y-0.5">
              <p className="text-sm font-bold uppercase">{business.name}</p>
              {business.address && <p className="text-[11px]">{business.address}</p>}
              {business.phone && <p className="text-[11px]">{hi ? 'फोन:' : 'Tel:'} +91 {business.phone}</p>}
              {business.gstNumber && <p className="text-[11px]">GSTIN: {business.gstNumber}</p>}
            </div>

            <div className="border-b border-dashed border-slate-400 pb-2 space-y-0.5 text-[11px]">
              <div className="flex justify-between">
                <span>
                  {previewBill.docType === 'bill' ? (hi ? 'बिल' : 'BILL') : hi ? 'अनुमान' : 'QUOTE'} #{previewBill.billNumber}
                </span>
                <span>{new Date(previewBill.billDate).toLocaleDateString(hi ? 'hi-IN' : 'en-IN')}</span>
              </div>
              <p>{hi ? 'ग्राहक:' : 'Party:'} {previewBill.customerName}</p>
              {previewBill.docType === 'bill' && previewBill.paymentStatus && (
                <p>
                  {hi ? 'स्थिति:' : 'Status:'}{' '}
                  {previewBill.paymentStatus === 'paid' ? (hi ? 'चुकता' : 'PAID') : hi ? 'बाकी' : 'CREDIT (UNPAID)'}
                </p>
              )}
            </div>

            <div className="space-y-1.5 border-b border-dashed border-slate-400 pb-2">
              <div className="flex justify-between font-bold border-b border-slate-300 pb-1">
                <span>{hi ? 'सामान' : 'ITEM'}</span>
                <span>{hi ? 'मात्रा×दर = रकम' : 'QTY×RATE = AMT'}</span>
              </div>
              {previewBill.items.map((it, idx) => (
                <div key={idx} className="space-y-0.5">
                  <p className="font-semibold truncate">{it.name}</p>
                  <div className="flex justify-between text-[11px] font-tabular">
                    <span>
                      {it.qty} × ₹{it.rate} {it.gstRate > 0 ? `(+${it.gstRate}%)` : ''}
                    </span>
                    <span className="font-bold">
                      {formatINR(it.qty * it.rate * (1 + it.gstRate / 100))}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1 text-[11px] font-tabular">
              <div className="flex justify-between">
                <span>{hi ? 'उप-कुल' : 'SUBTOTAL'}</span>
                <span>{formatINR(previewBill.subtotal)}</span>
              </div>
              {previewBill.totalGst > 0 ? (
                <>
                  <div className="flex justify-between">
                    <span>CGST (50%)</span>
                    <span>{formatINR(taxSplit.cgst)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>SGST (50%)</span>
                    <span>{formatINR(taxSplit.sgst)}</span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between">
                  <span>GST</span>
                  <span>{formatINR(previewBill.totalGst)}</span>
                </div>
              )}
              {Number(previewBill.discountAmount) > 0 && (
                <div className="flex justify-between">
                  <span>{hi ? 'छूट' : 'DISCOUNT'}</span>
                  <span>-{formatINR(Number(previewBill.discountAmount))}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold border-t border-dashed border-slate-400 pt-1">
                <span>{hi ? 'कुल रकम' : 'TOTAL'}</span>
                <span>{formatINR(previewBill.totalAmount)}</span>
              </div>
            </div>

            {business.upiId && (
              <div className="pt-2 border-t border-dashed border-slate-400 flex flex-col items-center gap-1">
                <QRCodeSVG value={upi} size={88} />
                <p className="text-[10px]">{hi ? 'स्कैन कर भुगतान करें' : 'Scan & Pay'} ({business.upiId})</p>
              </div>
            )}

            <p className="text-center text-[10px] pt-1">
              {previewBill.notes || (hi ? 'खरीदारी के लिए धन्यवाद!' : 'Thank you for your business!')}
            </p>
            <p className="text-center text-[9px] text-slate-500">
              {hi
                ? 'कंप्यूटर द्वारा निर्मित रसीद / अनुमान।'
                : 'Retail estimate / computer-generated bill. Verify GSTIN before tax filing.'}
            </p>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-4 pb-8">
        <div className="no-print flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setPreviewBill(null)}
            className="min-h-[44px] px-4 rounded-full liquid-glass text-sm font-bold text-[var(--ink)] inline-flex items-center gap-1.5 active:scale-95 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{hi ? 'वापस' : 'Back'}</span>
          </button>
          <div className="flex items-center gap-2 flex-wrap">
            {previewBill.docType === 'quote' && (
              <button
                type="button"
                disabled={convertingId === previewBill.id}
                onClick={() => handleConvert(previewBill)}
                className="min-h-[44px] px-3.5 rounded-full bg-[var(--alert-amber)] text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm active:scale-95 transition"
              >
                <FileCheck className="w-4 h-4" />
                <span>
                  {convertingId === previewBill.id
                    ? hi ? 'बदल रहे हैं...' : 'Converting...'
                    : hi ? 'बिल में बदलें' : 'Convert to Bill'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                void openExternalNativeUrl(waUrl);
              }}
              className="min-h-[44px] px-3.5 rounded-full bg-[var(--debit-green)] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm active:scale-95 transition"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp</span>
            </button>
            <button
              type="button"
              onClick={handlePrintBill}
              className="min-h-[44px] px-4 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] text-sm font-bold inline-flex items-center gap-2 tactile-key-primary active:scale-95 transition"
            >
              <Printer className="w-4 h-4" />
              <span>{hi ? 'प्रिंट / PDF' : 'Print / PDF'}</span>
            </button>
          </div>
        </div>

        <div className="print-area rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-sm overflow-hidden">
          <div
            className={`p-4 sm:p-5 flex flex-wrap items-start justify-between gap-3 ${
              isColored ? 'bg-[var(--brand)] text-[var(--brand-fg)]' : 'border-b border-slate-200'
            }`}
          >
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider opacity-80">
                {previewBill.docType === 'bill'
                  ? hi ? 'टैक्स / खुदरा बिल' : 'Tax / Retail Bill'
                  : hi ? 'कीमत अनुमान' : 'Price Quote'}
              </p>
              <h2 className="font-display text-xl font-extrabold break-words">{business.name}</h2>
              {business.gstNumber && (
                <p className="text-xs opacity-90 break-all">GSTIN: {business.gstNumber}</p>
              )}
              {business.phone && <p className="text-xs opacity-90">{hi ? 'फोन:' : 'Phone:'} +91 {business.phone}</p>}
            </div>
            <div className="text-left sm:text-right font-tabular shrink-0">
              <p className="text-sm font-extrabold">{previewBill.billNumber}</p>
              <p className="text-xs opacity-80">{formatDateTime(previewBill.billDate)}</p>
              {previewBill.docType === 'bill' && previewBill.paymentStatus && (
                <span
                  className={`inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                    previewBill.paymentStatus === 'paid'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-red-100 text-red-800'
                  }`}
                >
                  {previewBill.paymentStatus === 'paid' ? (hi ? 'चुकता' : 'Paid') : hi ? 'बाकी' : 'Credit / Unpaid'}
                </span>
              )}
            </div>
          </div>

          <div className="p-4 space-y-4">
            <div className="flex justify-between items-center gap-3 border-b border-slate-100 pb-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase text-slate-500">{hi ? 'ग्राहक' : 'Bill To'}</p>
                <p className="text-base font-extrabold truncate">{previewBill.customerName}</p>
                {previewBill.customerPhone && (
                  <p className="text-xs font-tabular text-slate-500">+91 {previewBill.customerPhone}</p>
                )}
              </div>
              {business.upiId && (
                <div className="flex items-center gap-2 shrink-0">
                  <QRCodeSVG value={upi} size={64} />
                </div>
              )}
            </div>

            <div className="w-full overflow-x-auto no-scrollbar">
              <table className="w-full text-xs text-left min-w-[280px]">
                <thead>
                  <tr className="border-b border-slate-200 text-[10px] text-slate-500 uppercase">
                    <th className="py-2 pr-2">{hi ? 'सामान' : 'Item'}</th>
                    <th className="py-2 px-1 text-right">{hi ? 'मात्रा' : 'Qty'}</th>
                    <th className="py-2 px-1 text-right">{hi ? 'दर' : 'Rate'}</th>
                    <th className="py-2 px-1 text-right">GST%</th>
                    <th className="py-2 pl-1 text-right">{hi ? 'कुल' : 'Total'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-tabular">
                  {previewBill.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2 pr-2 font-sans font-semibold break-words">{it.name}</td>
                      <td className="py-2 px-1 text-right whitespace-nowrap">{it.qty}</td>
                      <td className="py-2 px-1 text-right whitespace-nowrap">{formatINR(it.rate)}</td>
                      <td className="py-2 px-1 text-right whitespace-nowrap">{it.gstRate}%</td>
                      <td className="py-2 pl-1 text-right font-bold whitespace-nowrap">
                        {formatINR(it.qty * it.rate * (1 + it.gstRate / 100))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border-t border-slate-200 pt-3 flex justify-end">
              <div className="w-full max-w-[240px] space-y-1 text-xs font-tabular">
                <div className="flex justify-between">
                  <span className="text-slate-500">{hi ? 'उप-कुल' : 'Subtotal'}</span>
                  <span>{formatINR(previewBill.subtotal)}</span>
                </div>
                {previewBill.totalGst > 0 ? (
                  <>
                    <div className="flex justify-between">
                      <span className="text-slate-500">CGST (50%)</span>
                      <span>{formatINR(taxSplit.cgst)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">SGST (50%)</span>
                      <span>{formatINR(taxSplit.sgst)}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between">
                    <span className="text-slate-500">{hi ? 'कुल GST' : 'Total GST'}</span>
                    <span>{formatINR(previewBill.totalGst)}</span>
                  </div>
                )}
                {Number(previewBill.discountAmount) > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>{hi ? 'छूट' : 'Discount'}</span>
                    <span>-{formatINR(Number(previewBill.discountAmount))}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-extrabold border-t border-slate-200 pt-1">
                  <span>{hi ? 'कुल रकम' : 'Grand Total'}</span>
                  <span className="text-[var(--brand)]">
                    {formatINR(previewBill.totalAmount)}
                  </span>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3 space-y-1">
              {previewBill.notes && (
                <p className="text-xs text-slate-600">{hi ? 'विवरण:' : 'Note:'} {previewBill.notes}</p>
              )}
              <p className="text-[10px] text-slate-400">
                {hi
                  ? 'कंप्यूटर द्वारा निर्मित खुदरा बिल / अनुमान।'
                  : 'Computer-generated retail bill / estimate. Verify GSTIN and tax rates before official GST filing.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-8">
      {/* Consistent Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-[var(--ink)]">
            {hi ? 'बिल व अनुमान' : 'Bills & Quotes'}
          </h2>
          <p className="text-xs font-medium text-[var(--ink-muted)] mt-0.5">
            {hi
              ? 'GST बिल, पक्के बिल, अनुमान व 58mm पर्ची'
              : 'GST invoices, estimates, and 58mm receipts'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setError('');
            setCreating(true);
          }}
          className="min-h-[44px] px-4 rounded-full bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 tactile-key-primary active:scale-95 transition"
        >
          <Plus className="w-4 h-4" />
          <span>
            {hi
              ? docTypeFilter === 'bill' ? 'नया बिल' : 'नया अनुमान'
              : `New ${docTypeFilter === 'bill' ? 'Bill' : 'Quote'}`}
          </span>
        </button>
      </div>

      {/* Voice Bill Card */}
      <div className="rounded-[22px] ios27-inset-group p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-full bg-[var(--ink)] text-[var(--surface)] flex items-center justify-center shrink-0">
            <Mic className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-sm font-extrabold text-[var(--ink)] leading-tight">
              {hi ? 'बोलकर बिल बनाएं' : 'Voice Bill Builder'}
            </h3>
            <p className="text-xs text-[var(--ink-muted)] leading-snug mt-0.5 truncate">
              {hi
                ? 'बोलें "वर्मा 2 आटा 480 और 1 तेल 175 बिल"'
                : 'Speak "Verma 2 flour 480 and 1 oil 175 bill"'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (onOpenVoiceBill) onOpenVoiceBill();
            else setCreating(true);
          }}
          className="min-h-[40px] px-3.5 rounded-full ios-liquid-glass-regular text-[var(--ink)] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 active:scale-[0.965] transition"
        >
          <Mic className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
          <span>{hi ? 'बोलें' : 'Speak'}</span>
        </button>
      </div>

      {/* Unified Pill Segmented Bills/Quotes Tabs */}
      <div className="relative grid grid-cols-2 rounded-full ios-liquid-glass-regular p-1 max-w-[240px]">
        {(['bill', 'quote'] as const).map((tab) => {
          const active = docTypeFilter === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => {
                haptics.tap();
                setDocTypeFilter(tab);
                setArmedDeleteId(null);
              }}
              className={`relative min-h-[40px] px-3 rounded-full text-xs font-semibold capitalize transition-colors z-10 ${
                active ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId={prefersReducedMotion ? undefined : 'billsDocTypeSeg'}
                  transition={SNAPPY_SPRING}
                  className="absolute inset-0 rounded-full ios-liquid-glass-thick shadow-xs"
                />
              )}
              <span className="relative z-10">
                {tab === 'bill' ? (hi ? 'बिल' : 'Bills') : hi ? 'अनुमान' : 'Quotes'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search Bills / Quotes */}
      {typeBills.length > 0 && (
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.6} />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              hi
                ? `${docTypeFilter === 'bill' ? 'बिल' : 'अनुमान'} नंबर, ग्राहक या मोबाइल से खोजें...`
                : `Search ${docTypeFilter === 'bill' ? 'bills' : 'quotes'} by number, customer, or mobile...`
            }
            className="w-full min-h-[46px] rounded-full ios-liquid-glass-regular pl-10 pr-4 text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)] transition"
          />
        </div>
      )}

      {deductNotice && (
        <div className="rounded-2xl ios-liquid-glass-tinted-jama px-4 py-3 text-xs font-bold text-[var(--debit-green)] flex items-center justify-between gap-2 shadow-xs">
          <span>{deductNotice}</span>
          <button
            type="button"
            onClick={() => setDeductNotice('')}
            aria-label={hi ? 'सूचना हटाएं' : 'Dismiss notice'}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center active:scale-[0.965] transition"
          >
            <X className="w-4 h-4" strokeWidth={1.6} />
          </button>
        </div>
      )}

      {listError && (
        <div className="rounded-2xl bg-[var(--credit-tint)] px-4 py-3 text-xs font-bold text-[var(--credit-red)] flex items-center justify-between gap-2 shadow-xs">
          <span>{listError}</span>
          <button
            type="button"
            onClick={() => setListError('')}
            aria-label={hi ? 'त्रुटि हटाएं' : 'Dismiss error'}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Sales & GST Summary Bento */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-[22px] ios27-ceramic-tile p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            {hi
              ? docTypeFilter === 'bill' ? 'कुल बिक्री' : 'कुल अनुमान'
              : `Total ${docTypeFilter === 'bill' ? 'Sales' : 'Quotes'}`}
          </p>
          <p className="font-display text-xl font-extrabold font-tabular text-[var(--ink)] mt-1">
            {formatINR(totalSales)}
          </p>
        </div>
        <div className="rounded-[22px] ios27-ceramic-tile p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            {hi ? 'कुल GST' : 'Total GST'}
          </p>
          <p className="font-display text-xl font-extrabold font-tabular text-[var(--ink)] mt-1">
            {formatINR(totalGst)}
          </p>
        </div>
      </div>

      {/* Itemized Bill / Quote Cards */}
      {filteredBills.length === 0 ? (
        <div className="rounded-[22px] ios27-inset-group p-8 text-center space-y-3">
          <div className="mx-auto w-14 h-14 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center">
            <Receipt className="w-6 h-6" />
          </div>
          <p className="font-display text-base font-bold text-[var(--ink)]">
            {searchQuery.trim()
              ? hi
                ? `"${searchQuery.trim()}" से कोई ${docTypeFilter === 'bill' ? 'बिल' : 'अनुमान'} नहीं मिला।`
                : `No ${docTypeFilter}s matched "${searchQuery.trim()}".`
              : hi
                ? `पहला ${docTypeFilter === 'bill' ? 'बिल' : 'अनुमान'} बनाएं`
                : `Create your first itemized, GST, or 58mm ${docTypeFilter}`}
          </p>
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="min-h-[44px] px-5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] text-sm font-semibold inline-flex items-center gap-1.5 tactile-key-primary active:scale-95 transition"
          >
            <Plus className="w-4 h-4" />
            <span>
              {hi
                ? docTypeFilter === 'bill' ? 'बिल बनाएं' : 'अनुमान बनाएं'
                : `Create ${docTypeFilter === 'bill' ? 'Bill' : 'Quote'}`}
            </span>
          </button>
        </div>
      ) : (
        <div className="ios27-inset-group rounded-[22px] divide-y divide-[var(--glass-border)] overflow-hidden">
          <AnimatePresence mode="popLayout" initial={false}>
            {filteredBills.map((b, idx) => {
              const armed = armedDeleteId === b.id;
              const isUnpaid = b.docType === 'bill' && b.paymentStatus === 'unpaid';
              return (
                <motion.div
                  layout={!prefersReducedMotion}
                  key={b.id}
                  initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                  transition={{ ...SNAPPY_SPRING, delay: Math.min(idx, 10) * 0.02 }}
                  className="px-4 py-3.5 min-h-[68px] flex items-center justify-between gap-2.5 hover:bg-[var(--surface-subtle)]/40 transition-colors will-change-transform"
                >
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setPreviewBill(b);
                    }}
                    className="text-left min-w-0 flex-1 flex items-center gap-3 active:scale-[0.985] transition"
                  >
                    <span className="w-10 h-10 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-sm text-[var(--ink)] leading-snug truncate">
                        {b.billNumber} · {b.customerName}
                      </p>
                      <p className="text-[11px] font-medium text-[var(--ink-muted)] mt-0.5 leading-snug truncate">
                        {b.items.length} {hi ? 'सामान' : 'item(s)'} · {formatDateTime(b.billDate)}
                        {b.createdByName &&
                        b.createdByName !== 'Shop Owner' &&
                        b.createdByName !== 'मालिक'
                          ? ` · ${b.createdByName}`
                          : ''}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <div className="text-right pr-1">
                      <span className="block font-semibold font-tabular text-sm text-[var(--ink)]">
                        {formatINR(b.totalAmount)}
                      </span>
                      {b.docType === 'bill' && (
                        <span
                          className={`block text-[11px] font-bold font-tabular ${
                            isUnpaid
                              ? 'text-[var(--credit-red)]'
                              : 'text-[var(--debit-green)]'
                          }`}
                        >
                          {isUnpaid ? (hi ? 'बाकी' : 'Credit') : hi ? 'चुकता' : 'Paid'}
                        </span>
                      )}
                    </div>
                    {b.docType === 'quote' && (
                      <button
                        type="button"
                        disabled={convertingId === b.id}
                        onClick={() => handleConvert(b)}
                        title={hi ? 'अनुमान को बिल में बदलें' : 'Convert Quote to Bill'}
                        aria-label={hi ? 'अनुमान को बिल में बदलें' : 'Convert Quote to Bill'}
                        className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[var(--alert-amber)] hover:bg-[var(--alert-tint)] active:scale-95 transition"
                      >
                        <FileCheck className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        if (armed) {
                          void handleSafeDelete(b.id);
                        } else {
                          setArmedDeleteId(b.id);
                        }
                      }}
                      aria-label={hi ? `${b.billNumber} हटाएं` : `Delete ${b.billNumber}`}
                      className={`min-w-[44px] min-h-[44px] px-2.5 rounded-full text-xs font-semibold flex items-center justify-center active:scale-95 transition ${
                        armed
                          ? 'bg-[var(--credit-red)] text-white shadow-sm'
                          : 'text-[var(--ink-muted)] hover:text-[var(--credit-red)] hover:bg-[var(--credit-tint)]'
                      }`}
                    >
                      {armed ? (hi ? 'हटाएं?' : 'Confirm?') : <Trash2 className="w-4 h-4" />}
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Create Bill Builder Detent Sheet */}
      <DetentSheetOverlay
        open={creating}
        onClose={() => {
          if (!saving) {
            setCreating(false);
            if (onClearPrefill) onClearPrefill();
          }
        }}
        title={
          hi
            ? docTypeFilter === 'bill' ? 'नया बिल' : 'नया अनुमान'
            : `New ${docTypeFilter === 'bill' ? 'Bill' : 'Quote'}`
        }
        subtitle={
          docTypeFilter === 'bill'
            ? hi
              ? 'बिल विवरण · लिंक होने पर स्टॉक खुद घटेगा'
              : 'Itemized invoice · Auto-deducts stock when linked'
            : hi
              ? 'ग्राहक हेतु कीमत अनुमान'
              : 'Customer price estimate'
        }
        initialDetent="full"
      >
        <div className="space-y-4 pb-safe">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                {hi ? 'ग्राहक का नाम' : 'Customer Name'}
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={hi ? 'ग्राहक का नाम' : 'Customer name'}
                className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-sm font-bold text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                {hi ? 'मोबाइल नंबर' : 'Mobile Number'}
              </label>
              <input
                type="tel"
                maxLength={10}
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="9876543210"
                className="w-full min-h-[44px] rounded-xl bg-[var(--surface-subtle)] px-3 text-sm font-tabular text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand-accent)]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-bold text-[var(--ink-muted)] uppercase">
                {hi ? 'सामान' : 'Items'} {docTypeFilter === 'bill' ? (hi ? '· स्टॉक खुद घटेगा' : '· Auto-deducts Stock') : ''}
              </span>
              <button
                type="button"
                onClick={() =>
                  setItems((prev) => [...prev, { name: '', qty: 1, rate: 0, gstRate: 0 }])
                }
                className="min-h-[36px] px-2.5 rounded-lg text-xs font-extrabold text-[var(--brand-accent)] bg-[var(--brand-tint)] active:scale-95 transition"
              >
                {hi ? '+ सामान जोड़ें' : '+ Add Item'}
              </button>
            </div>

            {stockItems.length > 0 && (
              <div className="flex items-center gap-2 rounded-xl bg-[var(--surface-subtle)] px-3 py-2.5">
                <Package className="w-4 h-4 text-[var(--brand-accent)] shrink-0" />
                <select
                  aria-label={hi ? 'स्टॉक से सामान चुनें' : 'Pick item from stock'}
                  defaultValue=""
                  onChange={(e) => {
                    const picked = stockItems.find((s) => s.id === e.target.value);
                    if (picked) {
                      setItems((prev) => [
                        ...prev.filter((row) => row.name !== 'Grocery Item' || prev.length > 1),
                        {
                          name: picked.name,
                          qty: 1,
                          rate: picked.salePrice,
                          gstRate: 0,
                          stockItemId: picked.id,
                        },
                      ]);
                    }
                    e.target.value = '';
                  }}
                  className="flex-1 min-w-0 bg-transparent text-xs font-bold text-[var(--ink)] outline-none"
                >
                  <option value="">
                    {hi
                      ? `+ दुकान स्टॉक से चुनें (${stockItems.length} सामान)...`
                      : `+ Add from Stock Inventory (${stockItems.length} items)...`}
                  </option>
                  {stockItems.map((stk) => (
                    <option key={stk.id} value={stk.id}>
                      {stk.name} — ₹{stk.salePrice}/{stk.unit} ({stk.quantity} {hi ? 'शेष' : 'left'})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {items.map((it, idx) => (
              <div
                key={idx}
                className="space-y-2 rounded-2xl bg-[var(--surface-subtle)] p-2.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <input
                    type="text"
                    value={it.name}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx] = { ...it, name: e.target.value, stockItemId: undefined };
                      setItems(next);
                    }}
                    placeholder={hi ? 'सामान का नाम' : 'Item name'}
                    className="flex-1 min-w-0 min-h-[40px] rounded-xl bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] outline-none shadow-xs"
                  />
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={hi ? 'सामान हटाएं' : 'Remove item'}
                      className="min-w-[40px] min-h-[40px] rounded-xl bg-[var(--surface)] text-[var(--credit-red)] flex items-center justify-center shrink-0 active:scale-95 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="min-w-0">
                    <span className="block text-[10px] font-bold text-[var(--ink-muted)] mb-0.5 px-1">
                      {hi ? 'मात्रा' : 'Qty'}
                    </span>
                    <input
                      type="number"
                      min="1"
                      value={it.qty || ''}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx] = { ...it, qty: Number(e.target.value) || 0 };
                        setItems(next);
                      }}
                      placeholder="Qty"
                      className="w-full min-w-0 min-h-[40px] rounded-xl bg-[var(--surface)] px-2.5 text-xs font-tabular text-[var(--ink)] outline-none shadow-xs"
                    />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[10px] font-bold text-[var(--ink-muted)] mb-0.5 px-1">
                      {hi ? 'दर ₹' : 'Rate ₹'}
                    </span>
                    <input
                      type="number"
                      min="0"
                      value={it.rate || ''}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx] = { ...it, rate: Number(e.target.value) || 0 };
                        setItems(next);
                      }}
                      placeholder="Rate"
                      className="w-full min-w-0 min-h-[40px] rounded-xl bg-[var(--surface)] px-2.5 text-xs font-tabular text-[var(--ink)] outline-none shadow-xs"
                    />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[10px] font-bold text-[var(--ink-muted)] mb-0.5 px-1">
                      GST %
                    </span>
                    <input
                      type="number"
                      min="0"
                      value={it.gstRate}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx] = { ...it, gstRate: Number(e.target.value) || 0 };
                        setItems(next);
                      }}
                      placeholder="GST%"
                      className="w-full min-w-0 min-h-[40px] rounded-xl bg-[var(--surface)] px-2.5 text-xs font-tabular text-[var(--ink)] outline-none shadow-xs"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                {hi ? 'छूट (₹)' : 'Discount (₹)'}
              </label>
              <input
                type="number"
                min="0"
                value={discountAmount}
                onChange={(e) => setDiscountAmount(e.target.value)}
                placeholder="0"
                className="w-full min-h-[44px] rounded-xl bg-[var(--surface-subtle)] px-3 text-sm font-tabular font-bold text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand-accent)]"
              />
            </div>

            {docTypeFilter === 'bill' && (
              <div>
                <span className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                  {hi ? 'भुगतान प्रकार' : 'Payment Mode'}
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPaymentStatus('paid')}
                    className={`min-h-[44px] rounded-xl text-[11px] font-extrabold active:scale-95 transition ${
                      paymentStatus === 'paid'
                        ? 'bg-[var(--debit-tint)] text-[var(--debit-green)] ring-2 ring-[var(--debit-green)]'
                        : 'bg-[var(--surface-subtle)] text-[var(--ink)]'
                    }`}
                  >
                    {hi ? 'चुकता' : 'Paid'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentStatus('unpaid')}
                    className={`min-h-[44px] rounded-xl text-[11px] font-extrabold active:scale-95 transition ${
                      paymentStatus === 'unpaid'
                        ? 'bg-[var(--credit-tint)] text-[var(--credit-red)] ring-2 ring-[var(--credit-red)]'
                        : 'bg-[var(--surface-subtle)] text-[var(--ink)]'
                    }`}
                  >
                    {hi ? 'बाकी' : 'Credit'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {docTypeFilter === 'bill' && paymentStatus === 'paid' && (
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 py-2">
              <span className="text-[11px] font-bold text-[var(--ink-muted)]">
                {hi ? 'चुकता बिल कैशबुक में जोड़ें' : 'Sync Paid Bill to Cashbook'}
              </span>
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: null, label: hi ? 'बंद' : 'Off' },
                    { id: 'cash', label: hi ? 'नकद' : 'Cash' },
                    { id: 'upi', label: 'UPI' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setSyncGallaMode(opt.id)}
                    className={`min-h-[36px] px-3 rounded-full text-[11px] font-semibold active:scale-95 transition ${
                      syncGallaMode === opt.id
                        ? 'bg-[var(--brand)] text-[var(--brand-fg)] shadow-xs'
                        : 'bg-[var(--surface)] text-[var(--ink-muted)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <span className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
              {hi ? 'बिल प्रारूप चुनें' : 'Select Bill Template'}
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'gst-color', label: hi ? 'रंगीन GST' : 'Coloured GST' },
                  { id: 'modern', label: hi ? 'आधुनिक' : 'Modern' },
                  { id: 'classic', label: hi ? 'सादा' : 'Classic' },
                  { id: 'thermal-58', label: hi ? '58mm थर्मल' : '58mm Thermal' },
                ] as const
              ).map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setTemplateId(tpl.id)}
                  className={`min-h-[44px] rounded-full text-xs font-semibold active:scale-95 transition border ${
                    templateId === tpl.id
                      ? 'bg-[var(--brand)] text-[var(--brand-fg)] border-transparent'
                      : 'bg-[var(--surface-subtle)] border-[var(--glass-border)] text-[var(--ink)]'
                  }`}
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
              {hi ? 'विवरण' : 'Notes'}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <div>
              <p className="text-xs text-[var(--ink-muted)]">
                {hi ? 'कुल रकम (GST सहित)' : 'Grand Total (incl. GST)'}
              </p>
              <p className="font-display text-xl font-extrabold font-tabular text-[var(--ink)]">
                {formatINR(grandTotal)}
              </p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={handleCreate}
              className="min-h-[48px] px-5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-semibold text-sm tactile-key-primary disabled:opacity-60 active:scale-95 transition"
            >
              {saving ? (hi ? 'सहेज रहे हैं...' : 'Saving...') : hi ? 'सहेजें व देखें' : 'Save & Preview'}
            </button>
          </div>
          {error && <p className="text-xs font-bold text-[var(--credit-red)]">{error}</p>}
        </div>
      </DetentSheetOverlay>
    </div>
  );
};
