'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ChevronRight,
  MessageCircle,
  Phone,
  Plus,
  Store,
} from 'lucide-react';
import {
  buildReminderMessage,
  buildWhatsAppUrl,
  formatINR,
  formatINRCompact,
  isValidIndianMobile,
} from '@/lib/i18n';
import type { AccountKind, LedgerAccount } from '@/types';
import { haptics } from '@/utils/haptics';
import { DetentSheetOverlay } from '../motion/DetentSheetOverlay';
import { OdometerNumber } from '../motion/OdometerNumber';
import { SNAPPY_SPRING } from '../motion/SpatialMotionEngine';

export interface AgricultureDealersViewProps {
  accounts: LedgerAccount[];
  farmName?: string;
  upiId?: string;
  searchQuery?: string;
  hideBalance?: boolean;
  onSelectAccount: (account: LedgerAccount) => void;
  onCreateParty: (payload: {
    kind: AccountKind;
    name: string;
    phone: string;
  }) => Promise<void>;
}

type DealerFilter = 'all' | 'get' | 'give' | 'settled';

const DEALER_FILTER_KEY = 'ucred_agri_dealer_filter_v1';

export const AgricultureDealersView: React.FC<AgricultureDealersViewProps> = ({
  accounts,
  farmName = 'Farm Ledger',
  upiId = '',
  searchQuery = '',
  hideBalance = false,
  onSelectAccount,
  onCreateParty,
}) => {
  const [filter, setFilter] = useState<DealerFilter>(() => {
    if (typeof window === 'undefined') return 'all';
    try {
      const saved = window.sessionStorage.getItem(DEALER_FILTER_KEY);
      if (saved === 'all' || saved === 'get' || saved === 'give' || saved === 'settled') {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'all';
  });
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [partyKind, setPartyKind] = useState<AccountKind>('supplier');
  const [partyName, setPartyName] = useState('');
  const [partyPhone, setPartyPhone] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const summary = useMemo(() => {
    let youWillGet = 0;
    let youWillGive = 0;
    for (const acc of accounts) {
      if (acc.balance > 0) youWillGet += acc.balance;
      else if (acc.balance < 0) youWillGive += Math.abs(acc.balance);
    }
    return {
      youWillGet: Math.round(youWillGet * 100) / 100,
      youWillGive: Math.round(youWillGive * 100) / 100,
      count: accounts.length,
    };
  }, [accounts]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accounts
      .filter((acc) => {
        if (filter === 'get' && acc.balance <= 0) return false;
        if (filter === 'give' && acc.balance >= 0) return false;
        if (filter === 'settled' && acc.balance !== 0) return false;
        if (!q) return true;
        return (
          acc.name.toLowerCase().includes(q) ||
          (acc.phone || '').includes(q) ||
          (acc.lastNote || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance));
  }, [accounts, filter, searchQuery]);

  const masked = (amt: number) => (hideBalance ? '•••••' : formatINRCompact(amt));

  const openAdd = () => {
    setPartyKind('supplier');
    setPartyName('');
    setPartyPhone('');
    setFormError('');
    setShowAddSheet(true);
  };

  const handleCreate = async () => {
    setFormError('');
    if (!partyName.trim()) {
      setFormError('Enter dealer or Arthiya name.');
      return;
    }
    if (partyPhone.trim() && !isValidIndianMobile(partyPhone.trim())) {
      setFormError('Enter a valid 10-digit mobile number.');
      return;
    }
    setSaving(true);
    try {
      await onCreateParty({
        kind: partyKind,
        name: partyName.trim(),
        phone: partyPhone.trim(),
      });
      haptics.success();
      setShowAddSheet(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not add party.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 pb-32 pt-1">
      {/* SUMMARY CARD */}
      <div className="rounded-[26px] ios27-ceramic-tile p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[var(--ink-muted)] truncate">
              Mandi Arthiyas &amp; Input Dealers · {summary.count}{' '}
              {summary.count === 1 ? 'Party' : 'Parties'}
            </p>
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 mt-1 min-w-0">
              <span className="font-display text-xl sm:text-2xl font-extrabold font-tabular text-[var(--ink)] min-w-0 truncate">
                {hideBalance ? (
                  '•••••'
                ) : (
                  <OdometerNumber
                    value={Math.abs(summary.youWillGet - summary.youWillGive)}
                    compact={Math.abs(summary.youWillGet - summary.youWillGive) >= 100000}
                  />
                )}
              </span>
              <span className="text-xs font-semibold text-[var(--ink-muted)] shrink-0">
                {summary.youWillGet >= summary.youWillGive ? 'Net Lena Hai' : 'Net Dena Hai'}
              </span>
            </div>
          </div>

          <motion.button
            whileTap={{ scale: 0.96 }}
            transition={SNAPPY_SPRING}
            type="button"
            onClick={openAdd}
            className="min-h-[44px] px-4 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-semibold text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 tactile-key-primary"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Add</span>
          </motion.button>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--glass-border)] font-tabular">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">
              You Will Get (Lena Hai)
            </p>
            <p className="text-base font-extrabold text-[var(--debit-green)] mt-0.5 truncate">
              {masked(summary.youWillGet)}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">
              You Will Give (Dena Hai)
            </p>
            <p className="text-base font-extrabold text-[var(--credit-red)] mt-0.5 truncate">
              {masked(summary.youWillGive)}
            </p>
          </div>
        </div>
      </div>

      {/* FILTER BAR */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'get', label: 'Lena Hai (Get)' },
            { id: 'give', label: 'Dena Hai (Give)' },
            { id: 'settled', label: 'Settled' },
          ] as Array<{ id: DealerFilter; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setFilter(tab.id);
              try {
                window.sessionStorage.setItem(DEALER_FILTER_KEY, tab.id);
              } catch {
                // ignore storage errors
              }
              haptics.tap();
            }}
            className={`min-h-[38px] px-3.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition ${
              filter === tab.id
                ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* LIST */}
      {filtered.length === 0 ? (
        <div className="rounded-[24px] ios27-ceramic-tile p-7 text-center space-y-3">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] flex items-center justify-center text-[var(--ink)]">
            <Store className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-base font-extrabold text-[var(--ink)]">
              {accounts.length === 0 ? 'No Dealers or Buyers Yet' : 'No Matching Parties'}
            </h2>
            <p className="text-xs text-[var(--ink-muted)] max-w-xs mx-auto leading-relaxed">
              Udhaar purchases from Krishi Kendra / Tractor dealers and pending crop buyer sales
              sync here automatically.
            </p>
          </div>
          {accounts.length === 0 && (
            <button
              type="button"
              onClick={openAdd}
              className="min-h-[44px] px-5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-semibold text-xs inline-flex items-center gap-1.5 active:scale-95 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Add Dealer or Buyer</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((acc) => {
            const isGet = acc.balance > 0;
            const isGive = acc.balance < 0;
            const reminderText = isGet
              ? buildReminderMessage({
                  customerName: acc.name,
                  amount: acc.balance,
                  shopName: farmName,
                  upiId,
                  language: 'hinglish',
                })
              : `Namaste ${acc.name} ji, ${farmName} ki taraf se ${formatINR(Math.abs(acc.balance))} hisaab baaki hai.`;
            const whatsappUrl = buildWhatsAppUrl(acc.phone || '', reminderText);

            return (
              <div
                key={acc.id}
                className="rounded-[20px] ios27-ceramic-tile px-4 py-3.5 space-y-2.5"
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    haptics.tap();
                    onSelectAccount(acc);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onSelectAccount(acc);
                  }}
                  className="flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-sm font-extrabold text-[var(--ink)] truncate">
                        {acc.name}
                      </p>
                      <span className="px-2 py-0.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[10px] font-bold text-[var(--ink-muted)]">
                        {acc.kind === 'supplier' ? 'Input Dealer' : 'Mandi Arthiya'}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--ink-muted)] truncate">
                      {acc.lastNote || (acc.kind === 'supplier' ? 'Seed / Fertilizer / Diesel' : 'Harvest Crop Buyer')}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 font-tabular">
                    <div className="text-right">
                      <p
                        className={`text-sm font-extrabold ${
                          isGet
                            ? 'text-[var(--debit-green)]'
                            : isGive
                              ? 'text-[var(--credit-red)]'
                              : 'text-[var(--ink-muted)]'
                        }`}
                      >
                        {masked(Math.abs(acc.balance))}
                      </p>
                      <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                        {isGet ? 'Lena Hai' : isGive ? 'Dena Hai' : 'Settled'}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[var(--ink-muted)]" />
                  </div>
                </div>

                {/* Quick Actions Row: Record Diya/Liya, Call, WhatsApp */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--glass-border)]">
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      onSelectAccount(acc);
                    }}
                    className="min-h-[32px] px-3 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[11px] font-bold text-[var(--ink)]"
                  >
                    Record Diya / Liya · Parchi
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {acc.phone && (
                      <a
                        href={`tel:${acc.phone}`}
                        aria-label={`Call ${acc.name}`}
                        className="min-w-[32px] min-h-[32px] rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center"
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {acc.balance !== 0 && (
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`WhatsApp ${acc.name}`}
                        className="min-h-[32px] px-2.5 rounded-full bg-[var(--debit-tint)] text-[var(--debit-green)] text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Remind</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ADD DEALER / BUYER MODAL */}
      <DetentSheetOverlay
        open={showAddSheet}
        onClose={() => !saving && setShowAddSheet(false)}
        title="Add Input Dealer or Crop Buyer"
        initialDetent="peek"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPartyKind('supplier')}
              className={`min-h-[44px] rounded-2xl text-xs font-bold transition ${
                partyKind === 'supplier'
                  ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                  : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
              }`}
            >
              Input Dealer (Krishi Kendra)
            </button>
            <button
              type="button"
              onClick={() => setPartyKind('customer')}
              className={`min-h-[44px] rounded-2xl text-xs font-bold transition ${
                partyKind === 'customer'
                  ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                  : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
              }`}
            >
              Mandi Arthiya / Buyer
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">Name</label>
            <input
              type="text"
              value={partyName}
              onChange={(e) => setPartyName(e.target.value)}
              placeholder={
                partyKind === 'supplier' ? 'e.g. Sharma Krishi Kendra' : 'e.g. Patel Grain Traders'
              }
              className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-semibold text-[var(--ink)] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
              Mobile (Optional)
            </label>
            <input
              type="tel"
              value={partyPhone}
              onChange={(e) => setPartyPhone(e.target.value)}
              placeholder="9876543210"
              className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
            />
          </div>

          {formError && <p className="text-xs font-bold text-[var(--credit-red)]">{formError}</p>}

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleCreate()}
            className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-bold text-sm disabled:opacity-60 active:scale-95 transition"
          >
            {saving ? 'Saving...' : 'Save Contact'}
          </button>
        </div>
      </DetentSheetOverlay>
    </div>
  );
};
