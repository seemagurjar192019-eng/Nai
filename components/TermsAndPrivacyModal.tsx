'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText,
  ShieldCheck,
  X,
  ExternalLink,
  ChevronRight,
  Lock,
  Scale,
  UserCheck,
  AlertCircle,
  Mail,
  Building,
} from 'lucide-react';
import { useBackStack } from '@/hooks/useBackStack';
import { IOS26_SPRING, useModalDepthRegistration } from '@/src/components/LiquidGlassSystem';
import type { LanguageCode } from '@/lib/types';

interface TermsAndPrivacyModalProps {
  open: boolean;
  language?: LanguageCode;
  onClose: () => void;
  initialTab?: 'terms' | 'privacy';
  onAgreeAndContinue?: () => void;
}

export const TermsAndPrivacyModal: React.FC<TermsAndPrivacyModalProps> = ({
  open,
  language = 'en',
  onClose,
  initialTab = 'terms',
  onAgreeAndContinue,
}) => {
  const hi = language === 'hi';
  const [tab, setTab] = useState<'terms' | 'privacy'>(initialTab);

  useBackStack(open, () => {
    onClose();
  });
  useModalDepthRegistration(open);

  if (!open) return null;

  return (
    <AnimatePresence>
      <>
        <div
          onClick={onClose}
          className="fixed inset-0 z-[118] ios-glass-scrim"
        />
        <div className="fixed inset-0 z-[120] pointer-events-none flex items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={IOS26_SPRING}
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-auto w-full max-w-2xl h-[100dvh] sm:h-[90vh] ios-glass-sheet text-[var(--ink)] sm:rounded-[32px] flex flex-col overflow-hidden select-text"
          >
          {/* Header Bar */}
          <div className="p-4 sm:px-6 border-b border-[var(--surface-border)] flex items-center justify-between gap-3 shrink-0 pt-safe ios-progressive-header bg-transparent">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl ios-liquid-glass-regular flex items-center justify-center text-[var(--ink)]">
                <Scale className="w-5 h-5" strokeWidth={1.6} />
              </div>
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold tracking-tight text-[var(--ink)]">
                  {hi ? 'नियम, शर्तें और गोपनीयता नीति' : 'Legal, Terms & Privacy Policy'}
                </h2>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  {hi
                    ? 'DPDP अधिनियम 2023 व भारतीय आईटी अधिनियम 2000 के अनुरूप'
                    : 'Compliant with DPDP Act 2023 & Indian IT Act 2000'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={hi ? 'नियम व नीति बंद करें' : 'Close legal documents'}
              className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)] active:scale-[0.965] transition"
            >
              <X className="w-5 h-5" strokeWidth={1.6} />
            </button>
          </div>

          {/* Segment Toggle */}
          <div className="px-4 sm:px-6 pt-3 pb-2 border-b border-[var(--surface-border)] bg-transparent flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTab('terms')}
              className={`flex-1 min-h-[38px] rounded-xl text-xs sm:text-sm font-bold active:scale-[0.965] transition flex items-center justify-center gap-1.5 ${
                tab === 'terms'
                  ? 'ios-liquid-glass-thick text-[var(--ink)] shadow-xs'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>{hi ? 'सेवा की शर्तें' : 'Terms of Service'}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('privacy')}
              className={`flex-1 min-h-[38px] rounded-xl text-xs sm:text-sm font-bold active:scale-[0.965] transition flex items-center justify-center gap-1.5 ${
                tab === 'privacy'
                  ? 'ios-liquid-glass-thick text-[var(--ink)] shadow-xs'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>{hi ? 'गोपनीयता नीति (DPDP 2023)' : 'Privacy Policy (DPDP 2023)'}</span>
            </button>
          </div>

          {/* Scrollable Legal Clauses */}
          <div className="flex-1 overflow-y-auto ios-bounce-scroll px-4 sm:px-8 py-5 space-y-6 text-xs sm:text-[13px] leading-relaxed text-[var(--ink)] overscroll-contain">
            {tab === 'terms' ? (
              <div className="space-y-6">
                <div className="rounded-2xl p-4 bg-[var(--surface-subtle)] border border-[var(--glass-border)] space-y-1.5">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-[var(--ink-muted)]">
                    {hi
                      ? 'विधिक समझौता · प्रभावी तिथि: नवंबर 2026'
                      : 'Legal Agreement · Effective Date: November 2026'}
                  </span>
                  <p className="font-semibold text-sm text-[var(--ink)]">
                    {hi
                      ? 'Ucred डिजिटल बही-खाता व रोकड़ सॉफ्टवेयर'
                      : 'Ucred Digital Ledger & Cashbook Operating Software'}
                  </p>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    {hi
                      ? 'कृपया इन शर्तों को ध्यान से पढ़ें। Ucred का उपयोग करने पर आप भारतीय संविदा अधिनियम 1872 और सूचना प्रौद्योगिकी अधिनियम 2000 के अंतर्गत इन शर्तों से सहमत होते हैं।'
                      : 'Please read these Terms carefully. By installing, opening, or accessing Ucred, you enter into a legally binding digital contract under the Indian Contract Act, 1872 and the Information Technology Act, 2000.'}
                  </p>
                </div>

                {/* Clause 1 */}
                <section className="space-y-2">
                  <h3 className="font-display text-sm font-bold text-[var(--ink)] flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] text-[10px] flex items-center justify-center font-bold">1</span>
                    <span>
                      {hi ? 'शर्तों की स्वीकृति और पात्रता' : 'Acceptance of Terms & User Eligibility'}
                    </span>
                  </h3>
                  <p className="text-[var(--ink-muted)]">
                    {hi
                      ? 'Ucred ऐप का उपयोग करके आप पुष्टि करते हैं कि आपकी आयु कम से कम 18 वर्ष है और आप विधिक रूप से समझौते के लिए सक्षम हैं। यदि आप किसी व्यवसाय, साझेदारी फ़र्म या कंपनी की ओर से इसका उपयोग कर रहे हैं, तो आपके पास उसका वैध अधिकार है।'
                      : 'By accessing or using Ucred (“App”, “We”, “Us”, or “Our”), you confirm that you are at least eighteen (18) years of age, or have attained the age of majority in your jurisdiction, and are legally competent to enter into a binding agreement. If you are operating Ucred on behalf of a proprietorship, partnership firm, Hindu Undivided Family (HUF), or company, you represent and warrant that you possess full legal authority to bind said business entity to these Terms.'}
                  </p>
                </section>

                {/* Clause 2 */}
                <section className="space-y-2">
                  <h3 className="font-display text-sm font-bold text-[var(--ink)] flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] text-[10px] flex items-center justify-center font-bold">2</span>
                    <span>
                      {hi
                        ? 'सेवा की प्रकृति और गैर-बैंकिंग सूचना'
                        : 'Nature of Service & FinTech Non-Banking Disclaimer'}
                    </span>
                  </h3>
                  <p className="text-[var(--ink-muted)]">
                    {hi ? (
                      <>
                        <strong>Ucred केवल एक स्थानीय डिजिटल बही-खाता, रसीद स्कैनिंग और हिसाब रखने का टूल है।</strong>{' '}
                        यह कोई बैंक, एनबीएफसी, पेमेंट एग्रीगेटर, पेमेंट गेटवे या धन-प्रेषण सेवा नहीं है।
                      </>
                    ) : (
                      <>
                        <strong>
                          Ucred is strictly a local-first digital ledger, receipt scanning, and personal/business bookkeeping utility.
                        </strong>{' '}
                        Ucred is NOT a bank, Non-Banking Financial Company (NBFC), payment aggregator, payment gateway, escrow service, or money transmitter registered under the Reserve Bank of India (RBI) Act, 1934 or the Payment and Settlement Systems Act, 2007.
                      </>
                    )}
                  </p>
                  <p className="text-[var(--ink-muted)]">
                    {hi
                      ? 'Ucred स्वयं ऋण नहीं देता, जमा राशि नहीं रखता, भुगतान निपटान नहीं करता और न ही किसी उधार वसूली की गारंटी देता है। सभी उधार, ब्याज गणना और भुगतान रिमाइंडर केवल आपके और आपकी पार्टियों के बीच आपसी मामले हैं।'
                      : 'Ucred does NOT lend money, hold customer deposits, charge credit interest on its own behalf, process financial settlements, or guarantee the recovery of any debt or credit entered into the app. All credit relationships, payment terms, interest calculations, and customer reminders are solely bilateral commercial matters between you and your parties.'}
                  </p>
                </section>

                {/* Clause 3 */}
                <section className="space-y-2">
                  <h3 className="font-display text-sm font-bold text-[var(--ink)] flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] text-[10px] flex items-center justify-center font-bold">3</span>
                    <span>
                      {hi
                        ? 'डेटा स्वामित्व, स्थानीय स्टोरेज और बैकअप'
                        : 'Data Ownership, Local Storage & Zero-Loss Custodial Responsibility'}
                    </span>
                  </h3>
                  <p className="text-[var(--ink-muted)]">
                    {hi
                      ? 'Ucred पहले आपके डिवाइस पर सुरक्षित रूप से काम करता है। सभी खाते, लेन-देन, मोबाइल नंबर, रोकड़ हिसाब और बिल फोटो आपके डिवाइस की स्थानीय मेमोरी में सुरक्षित रहते हैं।'
                      : 'Ucred operates under a Zero-Server / Local-First architectural paradigm. All ledger transactions, party names, mobile contacts, cash drawer counts, and bill photos are encrypted and stored directly within your device’s sandboxed local storage (IndexedDB).'}
                  </p>
                  <p className="text-[var(--ink-muted)]">
                    {hi ? (
                      <>
                        <strong>उपयोगकर्ता की ज़िम्मेदारी:</strong> चूँकि आपकी सहमति के बिना आपका निजी डेटा किसी बाहरी सर्वर पर नहीं जाता,{' '}
                        <strong>अपने डेटा का नियमित बैकअप रखना आपकी ज़िम्मेदारी है।</strong>
                      </>
                    ) : (
                      <>
                        <strong>User Custodianship:</strong> Because We do not harvest or synchronize your private financial entries to centralized servers without your explicit opt-in Cloud Vault setup,{' '}
                        <strong>YOU are solely and exclusively responsible for the preservation and backup of your data.</strong>
                      </>
                    )}
                  </p>
                  <ul className="list-disc pl-5 space-y-1 text-[var(--ink-muted)]">
                    <li>
                      {hi
                        ? 'हर सप्ताह ऐप से बैकअप (JSON / CSV) या गूगल ड्राइव बैकअप जरूर लें।'
                        : 'We strongly urge users to utilize the built-in “Export Backup (JSON)” or “Export CSV” feature weekly.'}
                    </li>
                    <li>
                      {hi
                        ? 'डिवाइस खोने, खराब होने, कैश साफ करने या ऐप हटाने से हुए डेटा नुकसान के लिए Ucred उत्तरदायी नहीं होगा।'
                        : 'Ucred, its developers, and contributors shall bear ZERO liability for any loss of records caused by hardware loss, device theft, liquid damage, cache clearing, app uninstallation, or operating system upgrades.'}
                    </li>
                  </ul>
                </section>

                {/* Clause 4 */}
                <section className="space-y-2">
                  <h3 className="font-display text-sm font-bold text-[var(--ink)] flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] text-[10px] flex items-center justify-center font-bold">4</span>
                    <span>
                      {hi
                        ? 'बोलकर एंट्री और रसीद स्कैनिंग की सटीकता'
                        : 'Accuracy of Voice Recognition & Receipt Scanning'}
                    </span>
                  </h3>
                  <p className="text-[var(--ink-muted)]">
                    {hi
                      ? 'बोलकर एंट्री और रसीद स्कैन सुविधा तेजी से हिसाब लिखने की सहायता के लिए है। शोर या अस्पष्ट लिखावट में कभी-कभी नाम, प्रकार या राशि में अंतर आ सकता है।'
                      : 'Ucred provides automated voice parsing and receipt scanning features designed to assist fast data capture. While calibrated for English and Hindi retail workflows, they are assistive technologies and may occasionally misinterpret noisy accents, colloquial phrasing, or faint handwriting.'}
                  </p>
                  <p className="text-[var(--ink-muted)]">
                    {hi ? (
                      <>
                        <strong>सहेजने से पहले जांच:</strong> सहेजने से पहले हमेशा नाम, प्रकार (दिया/मिला) और राशि की जांच जरूर करें।
                      </>
                    ) : (
                      <>
                        <strong>Mandatory Verification:</strong> You must always review and verify the previewed customer name, transaction direction (Credit / Debit), and rupee amount before tapping “Confirm”. Ucred is not responsible for commercial disputes arising from unverified entries.
                      </>
                    )}
                  </p>
                </section>

                {/* Clause 5 */}
                <section className="space-y-2">
                  <h3 className="font-display text-sm font-bold text-[var(--ink)] flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] text-[10px] flex items-center justify-center font-bold">5</span>
                    <span>{hi ? 'प्रतिबंधित उपयोग' : 'Prohibited Use & User Conduct'}</span>
                  </h3>
                  <p className="text-[var(--ink-muted)]">
                    {hi
                      ? 'आप Ucred का उपयोग केवल वैध व्यापारिक, कृषि या व्यक्तिगत हिसाब के लिए करेंगे। किसी भी अवैध लेन-देन का रिकॉर्ड रखना वर्जित है:'
                      : 'You agree to use Ucred only for lawful commercial, retail, agricultural, or personal record-keeping purposes. You shall NOT record transactions involving:'}
                  </p>
                  <ul className="list-disc pl-5 space-y-1 text-[var(--ink-muted)]">
                    <li>
                      {hi
                        ? 'धन शोधन निवारण अधिनियम 2002 (PMLA) के तहत अवैध धन या हवाला लेन-देन।'
                        : 'Money laundering, illegal transfers, or terrorist financing under the Prevention of Money Laundering Act, 2002 (PMLA).'}
                    </li>
                    <li>
                      {hi
                        ? 'अनियंत्रित चिट फंड, पोंज़ी योजना या अवैध सट्टेबाज़ी अनुबंध।'
                        : 'Unregulated prize chits, Ponzi schemes, illegal lottery, or wagering contracts.'}
                    </li>
                    <li>
                      {hi
                        ? 'भारत के कानून द्वारा प्रतिबंधित वस्तुओं या सेवाओं का कारोबार।'
                        : 'Contraband, narcotics, or prohibited goods under the laws of the Republic of India.'}
                    </li>
                  </ul>
                </section>

                {/* Clause 6 */}
                <section className="space-y-2">
                  <h3 className="font-display text-sm font-bold text-[var(--ink)] flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] text-[10px] flex items-center justify-center font-bold">6</span>
                    <span>
                      {hi ? 'दायित्व की सीमा' : 'Limitation of Liability & Indemnification'}
                    </span>
                  </h3>
                  <p className="text-[var(--ink-muted)]">
                    {hi
                      ? 'भारतीय कानून की सीमा तक, यह सॉफ्टवेयर “जैसा है” के आधार पर उपलब्ध है। इसके उपयोग या अनुपलब्धता से होने वाले किसी भी अप्रत्यक्ष या व्यावसायिक नुकसान के लिए Ucred उत्तरदायी नहीं होगा।'
                      : 'To the maximum extent permitted by applicable Indian law, Ucred and its software authors provide the software on an “AS IS” and “AS AVAILABLE” basis without warranties of any kind. Under no circumstances shall Ucred be liable for indirect, incidental, punitive, or consequential damages, lost profits, business interruption, or tax penalties resulting from your use or inability to use the software.'}
                  </p>
                </section>

                {/* Clause 7 */}
                <section className="space-y-2">
                  <h3 className="font-display text-sm font-bold text-[var(--ink)] flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] text-[10px] flex items-center justify-center font-bold">7</span>
                    <span>
                      {hi ? 'लागू कानून और न्यायक्षेत्र' : 'Governing Law, Dispute Resolution & Jurisdiction'}
                    </span>
                  </h3>
                  <p className="text-[var(--ink-muted)]">
                    {hi
                      ? 'ये शर्तें भारत गणराज्य के कानूनों के अनुसार संचालित होंगी और किसी भी विवाद का न्यायक्षेत्र भारत के न्यायालय होंगे।'
                      : 'These Terms shall be governed by, construed, and enforced exclusively in accordance with the substantive laws of the Republic of India. In the event of any legal dispute or claim arising out of or in connection with these Terms, the courts situated in India shall have sole and exclusive jurisdiction.'}
                  </p>
                </section>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="rounded-2xl p-4 bg-[var(--surface-subtle)] border border-[var(--glass-border)] space-y-1.5">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-[var(--ink-muted)]">
                    {hi
                      ? 'गोपनीयता विवरण · DPDP अधिनियम 2023 अनुरूप'
                      : 'Statutory Privacy Statement · DPDP Act 2023 Compliant'}
                  </span>
                  <p className="font-semibold text-sm text-[var(--ink)]">
                    {hi
                      ? 'डिजिटल व्यक्तिगत डेटा संरक्षण व गोपनीयता नीति'
                      : 'Digital Personal Data Protection & Privacy Policy'}
                  </p>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    {hi
                      ? 'आपके वित्तीय और व्यापारिक डेटा पर केवल आपका अधिकार है। Ucred भारत के DPDP अधिनियम 2023 और आईटी नियम 2011 का पूर्ण पालन करता है।'
                      : 'Your financial and business sovereignty is absolute. Ucred adheres strictly to India’s Digital Personal Data Protection Act, 2023 (DPDPA) and the Information Technology (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011.'}
                  </p>
                </div>

                {/* Privacy Clause 1 */}
                <section className="space-y-2">
                  <h3 className="font-display text-sm font-bold text-[var(--ink)] flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[var(--brand)] shrink-0" />
                    <span>
                      {hi
                        ? 'सीमित उपयोग और स्थानीय प्रोसेसिंग'
                        : 'Principle of Purpose Limitation & Local Processing'}
                    </span>
                  </h3>
                  <p className="text-[var(--ink-muted)]">
                    {hi ? (
                      <>
                        हम केवल स्थानीय बही-खाता सुविधा देने के लिए न्यूनतम डिवाइस अनुमतियाँ लेते हैं।{' '}
                        <strong>हम आपके ग्राहकों के फोन नंबर, बही-खाता प्रविष्टियाँ या लेन-देन किसी तीसरे पक्ष या विज्ञापन कंपनी को कभी नहीं बेचते या साझा नहीं करते।</strong>
                      </>
                    ) : (
                      <>
                        We collect only the minimum device data necessary to deliver local bookkeeping utilities. Unlike traditional cloud fintech applications,{' '}
                        <strong>
                          We do not sell, rent, monetize, or broker your customer phone numbers, ledger transactions, or trade balances to third-party marketing companies, credit bureaus, or loan aggregators.
                        </strong>
                      </>
                    )}
                  </p>
                </section>

                {/* Privacy Clause 2 */}
                <section className="space-y-2">
                  <h3 className="font-display text-sm font-bold text-[var(--ink)] flex items-center gap-2">
                    <Building className="w-4 h-4 text-[var(--brand)] shrink-0" />
                    <span>
                      {hi ? 'डिवाइस हार्डवेयर अनुमतियों की जानकारी' : 'Device Hardware Permissions Disclosure'}
                    </span>
                  </h3>
                  <p className="text-[var(--ink-muted)]">
                    {hi
                      ? 'ऐप की मोबाइल सुविधाएँ चलाने के लिए केवल ज़रूरत के समय ये अनुमतियाँ माँगी जाती हैं:'
                      : 'To deliver native mobile capabilities, Ucred requests explicit device access strictly on a just-in-time basis:'}
                  </p>
                  <div className="space-y-2 pt-1">
                    <div className="p-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)]">
                      <p className="font-bold text-xs text-[var(--ink)]">
                        {hi ? 'माइक्रोफ़ोन (RECORD_AUDIO)' : 'Microphone (RECORD_AUDIO)'}
                      </p>
                      <p className="text-[11px] text-[var(--ink-muted)]">
                        {hi
                          ? 'केवल तब उपयोग होता है जब आप बोलकर एंट्री बटन दबाते हैं। कोई पृष्ठभूमि रिकॉर्डिंग या वॉइस प्रिंट सेव नहीं होता।'
                          : 'Accessed only when you tap the microphone button in Voice Entry. Audio is transcribed on demand; zero ambient background recordings or voice prints are retained.'}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)]">
                      <p className="font-bold text-xs text-[var(--ink)]">
                        {hi
                          ? 'कैमरा और फ़ोटो गैलरी (CAMERA, READ_MEDIA_IMAGES)'
                          : 'Camera & Photo Gallery (CAMERA, READ_MEDIA_IMAGES)'}
                      </p>
                      <p className="text-[11px] text-[var(--ink-muted)]">
                        {hi
                          ? 'केवल तब उपयोग होता है जब आप रसीद स्कैनर में “फोटो लें” या “अपलोड करें” चुनते हैं।'
                          : 'Accessed only when you choose “Take Photo” or “Upload” in the Receipt Scanner. Used solely to convert handwritten slips or paper invoices into line items.'}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)]">
                      <p className="font-bold text-xs text-[var(--ink)]">
                        {hi
                          ? 'स्टोरेज व फ़ाइल सिस्टम (WRITE_EXTERNAL_STORAGE)'
                          : 'Storage & File System (WRITE_EXTERNAL_STORAGE)'}
                      </p>
                      <p className="text-[11px] text-[var(--ink-muted)]">
                        {hi
                          ? 'केवल बैकअप सहेजने, पीडीएफ बिल/स्टेटमेंट बनाने या व्हाट्सएप पर रसीद भेजने के लिए उपयोग होता है।'
                          : 'Used exclusively to export your encrypted JSON backups, generate GST invoice PDFs, or share payment reminder slips via WhatsApp.'}
                      </p>
                    </div>
                  </div>
                </section>

                {/* Privacy Clause 3 */}
                <section className="space-y-2">
                  <h3 className="font-display text-sm font-bold text-[var(--ink)] flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-[var(--brand)] shrink-0" />
                    <span>
                      {hi ? 'DPDP अधिनियम 2023 के अंतर्गत आपके अधिकार' : 'Your Rights under the DPDP Act 2023'}
                    </span>
                  </h3>
                  <p className="text-[var(--ink-muted)]">
                    {hi
                      ? 'भारतीय कानून के तहत डेटा स्वामी के रूप में आपके पास निम्नलिखित अधिकार हैं:'
                      : 'As a Data Principal under Indian law, you possess inviolable rights:'}
                  </p>
                  <ul className="list-disc pl-5 space-y-1 text-[var(--ink-muted)]">
                    <li>
                      {hi ? (
                        <>
                          <strong>डेटा निर्यात अधिकार:</strong> आप कभी भी “CSV निर्यात” या “JSON बैकअप” से अपना पूरा डेटा डाउनलोड कर सकते हैं।
                        </>
                      ) : (
                        <>
                          <strong>Right to Access &amp; Portability:</strong> Export all your ledger and cashbook entries anytime via the 1-click “Export CSV” or “Export JSON” buttons.
                        </>
                      )}
                    </li>
                    <li>
                      {hi ? (
                        <>
                          <strong>सुधार व मिटाने का अधिकार:</strong> किसी भी ग्राहक, लेन-देन या व्यापार प्रोफ़ाइल को तुरंत बदलें या हमेशा के लिए हटाएं।
                        </>
                      ) : (
                        <>
                          <strong>Right to Correction &amp; Erasure:</strong> Modify or permanently delete any customer, transaction, or business profile instantly. Because data is local, deletion clears data from your device storage immediately.
                        </>
                      )}
                    </li>
                    <li>
                      {hi ? (
                        <>
                          <strong>शिकायत निवारण अधिकार:</strong> नीचे दिए गए शिकायत अधिकारी से संपर्क करें।
                        </>
                      ) : (
                        <>
                          <strong>Right of Grievance Redressal:</strong> Contact our designated Grievance Officer below.
                        </>
                      )}
                    </li>
                  </ul>
                </section>

                {/* Privacy Clause 4: Grievance Officer */}
                <section className="space-y-2 pt-2 border-t border-[var(--surface-border)]">
                  <h3 className="font-display text-sm font-bold text-[var(--ink)] flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[var(--brand)] shrink-0" />
                    <span>
                      {hi
                        ? 'वैधानिक शिकायत निवारण अधिकारी (IT नियम 2021)'
                        : 'Statutory Grievance Redressal Officer (Rule 3(11) of IT Rules, 2021)'}
                    </span>
                  </h3>
                  <p className="text-[var(--ink-muted)]">
                    {hi
                      ? 'सूचना प्रौद्योगिकी नियम 2021 और DPDP अधिनियम 2023 के अनुपालन में हमारे शिकायत अधिकारी का विवरण:'
                      : 'In compliance with the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021 and the DPDP Act, 2023, the details of our designated Grievance Redressal Officer are as follows:'}
                  </p>
                  <div className="p-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] space-y-1">
                    <p className="font-bold text-xs text-[var(--ink)]">
                      {hi ? 'अधिकारी का नाम: नैतिक गुर्जर' : 'Officer Name: Naitik Gurjar'}
                    </p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {hi
                        ? 'पद: डेटा सुरक्षा एवं विधिक शिकायत अधिकारी'
                        : 'Designation: Data Protection & Legal Grievance Officer'}
                    </p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {hi ? 'ईमेल: ' : 'Email: '}
                      <a href="mailto:grievance@ucred.app" className="text-[var(--brand-accent)] font-semibold underline">
                        grievance@ucred.app
                      </a>
                    </p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {hi
                        ? 'पता: Ucred डिजिटल टेक्नोलॉजीज, मध्य प्रदेश, भारत'
                        : 'Address: Ucred Digital Technologies, Madhya Pradesh, India'}
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)] italic pt-1">
                      {hi
                        ? 'निपटान समय: 24–36 घंटे में पावती और 15 दिनों में वैधानिक समाधान।'
                        : 'Response Timeline: Grievances are formally acknowledged within twenty-four to thirty-six (24–36) hours and redressed within fifteen (15) days as mandated by Indian statute.'}
                    </p>
                  </div>
                </section>
              </div>
            )}
          </div>

          {/* Modal Footer */}
          <div className="p-3.5 sm:px-6 border-t border-[var(--surface-border)] bg-transparent flex items-center justify-between gap-3 shrink-0 pb-safe">
            <span className="text-[11px] font-medium text-[var(--ink-muted)]">
              {hi ? 'Ucred विधिक अनुपालन v1.0' : 'Ucred Legal Compliance v1.0'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 rounded-full ios-liquid-glass-regular text-[var(--ink)] text-xs font-bold active:scale-[0.965] transition"
              >
                {hi ? 'बंद करें' : 'Close'}
              </button>
              {onAgreeAndContinue && (
                <button
                  type="button"
                  onClick={() => {
                    onAgreeAndContinue();
                    onClose();
                  }}
                  className="min-h-[40px] px-5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-extrabold active:scale-[0.965] transition"
                >
                  {hi ? 'सहमत और जारी रखें' : 'Agree & Continue'}
                </button>
              )}
            </div>
          </div>
          </motion.div>
        </div>
      </>
    </AnimatePresence>
  );
};
