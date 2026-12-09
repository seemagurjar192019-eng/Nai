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
  getAppCopy,
  isValidIndianMobile,
} from '@/lib/i18n';
import { openExternalNativeUrl } from '@/lib/native-permissions';
import type { AccountKind, LanguageCode, LedgerAccount } from '@/types';
import { haptics } from '@/utils/haptics';
import { useBackStack } from '@/hooks/useBackStack';
import { SegmentedGlassStrip } from '@/src/components/LiquidGlassSystem';
import { DetentSheetOverlay } from '../motion/DetentSheetOverlay';
import { OdometerNumber } from '../motion/OdometerNumber';
import { SmoothListContainer, SmoothListItem } from '../motion/SmoothListContainer';
import { SNAPPY_SPRING } from '../motion/SpatialMotionEngine';

export interface AgricultureDealersViewProps {
  accounts: LedgerAccount[];
  farmName?: string;
  language?: LanguageCode;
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
  language = 'en',
  upiId = '',
  searchQuery = '',
  hideBalance = false,
  onSelectAccount,
  onCreateParty,
}) => {
  const copy = getAppCopy(language);
  const hi = copy.isHindi;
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

  useBackStack(showAddSheet && !saving, () => setShowAddSheet(false));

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

  const filteredHero = useMemo(() => {
    let rec = 0;
    let pay = 0;
    for (const acc of filtered) {
      if (acc.balance > 0) rec += acc.balance;
      else if (acc.balance < 0) pay += Math.abs(acc.balance);
    }
    const net = Math.round((rec - pay) * 100) / 100;
    if (filter === 'get') {
      return {
        headline: Math.round(rec * 100) / 100,
        tone: rec > 0 ? 'positive' : 'neutral',
        label: copy.receivable,
        rec: Math.round(rec * 100) / 100,
        pay: 0,
        count: filtered.length,
      };
    }
    if (filter === 'give') {
      return {
        headline: Math.round(pay * 100) / 100,
        tone: pay > 0 ? 'negative' : 'neutral',
        label: copy.payable,
        rec: 0,
        pay: Math.round(pay * 100) / 100,
        count: filtered.length,
      };
    }
    if (filter === 'settled') {
      return {
        headline: 0,
        tone: 'neutral',
        label: copy.settled,
        rec: 0,
        pay: 0,
        count: filtered.length,
      };
    }
    return {
      headline: Math.abs(net),
      tone: net > 0 ? 'positive' : net < 0 ? 'negative' : 'neutral',
      label: net >= 0 ? copy.receivable : copy.payable,
      rec: summary.youWillGet,
      pay: summary.youWillGive,
      count: summary.count,
    };
  }, [filtered, filter, copy, summary]);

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
      setFormError(hi ? 'डीलर या खरीदार का नाम लिखें।' : 'Enter dealer or buyer name.');
      return;
    }
    if (partyPhone.trim() && !isValidIndianMobile(partyPhone.trim())) {
      setFormError(hi ? 'सही 10 अंकों का मोबाइल नंबर लिखें।' : 'Enter a valid 10-digit mobile number.');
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
      setFormError(
        err instanceof Error
          ? err.message
          : hi
            ? 'पार्टी जोड़ना संभव नहीं हुआ।'
            : 'Could not add party.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 pb-32 pt-1">
      {/* SUMMARY CARD */}
      <div className="rounded-[26px] ios27-ceramic-tile p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-[var(--ink-muted)] truncate">
              {copy.dealers} &amp; {copy.buyers} · {filteredHero.count}{' '}
              {hi ? copy.contacts : filteredHero.count === 1 ? 'Party' : 'Parties'}
            </p>
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 mt-1 min-w-0">
              <span
                className={`font-display text-xl sm:text-2xl font-extrabold font-tabular min-w-0 truncate ${
                  filteredHero.tone === 'positive'
                    ? 'text-[var(--debit-green)]'
                    : filteredHero.tone === 'negative'
                      ? 'text-[var(--credit-red)]'
                      : 'text-[var(--ink)]'
                }`}
              >
                {hideBalance ? (
                  '•••••'
                ) : (
                  <OdometerNumber
                    value={filteredHero.headline}
                    compact={filteredHero.headline >= 100000}
                  />
                )}
              </span>
              <span className="text-xs font-semibold text-[var(--ink-muted)] shrink-0">
                {filteredHero.label}
              </span>
            </div>
          </div>

          <motion.button
            whileTap={{ scale: 0.965 }}
            transition={SNAPPY_SPRING}
            type="button"
            onPointerDown={(e) => haptics.pointerTap(e)}
            onClick={(e) => {
              haptics.clickFallbackTap(e.detail);
              openAdd();
            }}
            className="min-h-[44px] px-4 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-semibold text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 tactile-key-primary will-change-transform"
          >
            <Plus className="w-4 h-4 shrink-0" strokeWidth={1.6} />
            <span>{copy.add}</span>
          </motion.button>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--glass-border)] font-tabular">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">
              {copy.receivable}
            </p>
            <p className="text-base font-extrabold text-[var(--debit-green)] mt-0.5 truncate">
              <OdometerNumber
                value={filteredHero.rec}
                hidden={hideBalance}
                compact={filteredHero.rec >= 100000}
              />
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">
              {copy.payable}
            </p>
            <p className="text-base font-extrabold text-[var(--credit-red)] mt-0.5 truncate">
              <OdometerNumber
                value={filteredHero.pay}
                hidden={hideBalance}
                compact={filteredHero.pay >= 100000}
              />
            </p>
          </div>
        </div>
      </div>

      {/* FILTER BAR */}
      <SegmentedGlassStrip
        ariaLabel={hi ? 'डीलर और खरीदार फ़िल्टर' : 'Filter dealers and buyers'}
        items={[
          { id: 'all', label: copy.all },
          { id: 'get', label: copy.receivable },
          { id: 'give', label: copy.payable },
          { id: 'settled', label: copy.settled },
        ]}
        activeId={filter}
        onSelect={(tabId) => {
          setFilter(tabId);
          try {
            window.sessionStorage.setItem(DEALER_FILTER_KEY, tabId);
          } catch {
            // ignore storage errors
          }
        }}
        layoutId="agriDealersFilterPill"
        variant="pills"
        scrollMask
      />

      {/* LIST */}
      {filtered.length === 0 ? (
        <div className="rounded-[24px] ios27-ceramic-tile p-7 text-center space-y-3">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] flex items-center justify-center text-[var(--ink)]">
            <Store className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-base font-extrabold text-[var(--ink)]">
              {accounts.length === 0
                ? hi
                  ? 'कोई डीलर या खरीदार नहीं'
                  : 'No Dealers or Buyers Yet'
                : hi
                  ? 'कोई परिणाम नहीं'
                  : 'No Matching Parties'}
            </h2>
            <p className="text-xs text-[var(--ink-muted)] max-w-xs mx-auto leading-relaxed">
              {hi
                ? 'कृषि केंद्र उधार और फसल बिक्री का हिसाब यहाँ अपने आप जुड़ता है।'
                : 'Credit purchases from input dealers and pending crop buyer sales sync here automatically.'}
            </p>
          </div>
          {accounts.length === 0 && (
            <button
              type="button"
              onClick={openAdd}
              className="min-h-[44px] px-5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-semibold text-xs inline-flex items-center gap-1.5 active:scale-95 transition"
            >
              <Plus className="w-4 h-4" />
              <span>{hi ? 'डीलर जोड़ें' : 'Add Dealer or Buyer'}</span>
            </button>
          )}
        </div>
      ) : (
        <SmoothListContainer className="space-y-2">
          {filtered.map((acc) => {
            const isGet = acc.balance > 0;
            const isGive = acc.balance < 0;
            const reminderText = isGet
              ? buildReminderMessage({
                  customerName: acc.name,
                  amount: acc.balance,
                  shopName: farmName,
                  upiId,
                  language,
                })
              : hi
                ? `नमस्ते ${acc.name} जी, ${farmName} से ${formatINR(Math.abs(acc.balance))} बाकी है।`
                : `Hello ${acc.name}, ${formatINR(Math.abs(acc.balance))} balance from ${farmName}.`;
            const whatsappUrl = buildWhatsAppUrl(acc.phone || '', reminderText);

            return (
              <SmoothListItem key={acc.id}>
                <div className="rounded-[20px] ios27-ceramic-tile px-4 py-3.5 space-y-2.5">
                  <div
                    role="button"
                    tabIndex={0}
                    onPointerDown={(e) => haptics.pointerTap(e)}
                    onClick={(e) => {
                      haptics.clickFallbackTap(e.detail);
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
                        {acc.kind === 'supplier'
                          ? hi
                            ? 'डीलर'
                            : 'Input Dealer'
                          : hi
                            ? 'खरीदार'
                            : 'Crop Buyer'}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--ink-muted)] truncate">
                      {(acc.lastNote &&
                        acc.lastNote !== 'Added Today' &&
                        acc.lastNote !== 'No recent transactions'
                        ? acc.lastNote
                        : '') ||
                        (acc.kind === 'supplier'
                          ? hi
                            ? 'खाद / बीज / डीज़ल'
                            : 'Seed / Fertilizer / Diesel'
                          : hi
                            ? 'फसल खरीदार'
                            : 'Harvest Crop Buyer')}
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
                        {isGet ? copy.receivable : isGive ? copy.payable : copy.settled}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[var(--ink-muted)]" />
                  </div>
                </div>

                  {/* Quick Actions Row */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--glass-border)]">
                    <button
                      type="button"
                      onPointerDown={(e) => haptics.pointerTap(e)}
                      onClick={(e) => {
                        haptics.clickFallbackTap(e.detail);
                        onSelectAccount(acc);
                      }}
                      className="min-h-[32px] px-3 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[11px] font-bold text-[var(--ink)]"
                    >
                      {hi ? 'खाता खोलें' : 'Open Ledger'}
                    </button>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {acc.phone && (
                        <button
                          type="button"
                          onPointerDown={(e) => haptics.pointerTap(e)}
                          onClick={(e) => {
                            haptics.clickFallbackTap(e.detail);
                            void openExternalNativeUrl(`tel:${acc.phone}`);
                          }}
                          aria-label={`${copy.call} ${acc.name}`}
                          className="min-w-[32px] min-h-[32px] rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center"
                        >
                          <Phone className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {acc.balance !== 0 && (
                        <button
                          type="button"
                          onPointerDown={(e) => haptics.pointerTap(e)}
                          onClick={(e) => {
                            haptics.clickFallbackTap(e.detail);
                            void openExternalNativeUrl(whatsappUrl);
                          }}
                          aria-label={`${copy.remind} ${acc.name}`}
                          className="min-h-[32px] px-2.5 rounded-full bg-[var(--debit-tint)] text-[var(--debit-green)] text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>{copy.remind}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </SmoothListItem>
            );
          })}
        </SmoothListContainer>
      )}

      {/* ADD DEALER / BUYER MODAL */}
      <DetentSheetOverlay
        open={showAddSheet}
        onClose={() => !saving && setShowAddSheet(false)}
        title={hi ? 'डीलर / खरीदार जोड़ें' : 'Add Dealer or Buyer'}
        initialDetent="peek"
        footer={
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleCreate()}
            className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-bold text-sm disabled:opacity-60 active:scale-95 transition"
          >
            {saving ? '...' : copy.save}
          </button>
        }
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
              {hi ? 'डीलर' : 'Input Dealer'}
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
              {hi ? 'खरीदार' : 'Crop Buyer'}
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
              {hi ? 'नाम' : 'Name'}
            </label>
            <input
              type="text"
              value={partyName}
              onChange={(e) => setPartyName(e.target.value)}
              placeholder={
                partyKind === 'supplier'
                  ? hi
                    ? 'उदा. शर्मा कृषि केंद्र'
                    : 'e.g. Sharma Agri Store'
                  : hi
                    ? 'उदा. पटेल ग्रेन ट्रेडर्स'
                    : 'e.g. Patel Grain Traders'
              }
              className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-semibold text-[var(--ink)] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
              {hi ? 'मोबाइल (वैकल्पिक)' : 'Mobile (Optional)'}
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
        </div>
      </DetentSheetOverlay>
    </div>
  );
};
