'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  Briefcase,
  Home,
  NotebookPen,
  Percent,
  Receipt,
  Settings,
  Store,
  Users,
} from 'lucide-react';
import { haptics } from '@/utils/haptics';
import { MunimVoiceOrb } from '../voice/MunimVoiceOrb';
import {
  SNAPPY_SPRING,
  SPATIAL_SPRING,
  getChromeGlideTransition,
} from '../motion/SpatialMotionEngine';
import { getAppCopy } from '@/lib/i18n';
import type { PersonaCapabilities } from '@/lib/persona';
import type { LanguageCode } from '@/lib/types';

export type DockDestination = 'home' | 'interest' | 'labour' | 'bills' | 'overdue' | 'settings';

export interface BottomSpatialDockProps {
  activeDestination: DockDestination;
  voiceModalOpen: boolean;
  isDockVisible?: boolean;
  capabilities: PersonaCapabilities;
  language?: LanguageCode;
  onSelectHome: () => void;
  onSelectBills: () => void;
  onOpenVoice: () => void;
  onSelectOverdue: () => void;
  onSelectSettings: () => void;
}

/**
 * Unified 5-Destination Liquid Glass Floating Capsule Dock (Jacob's Law + Apple HIG):
 * Home · Ledger · Centered Raised Voice Orb · Contacts · More
 * Smoothly glides down on downward scroll and glides back on upward scroll.
 */
export const BottomSpatialDock: React.FC<BottomSpatialDockProps> = ({
  activeDestination,
  voiceModalOpen,
  isDockVisible = true,
  capabilities,
  language = 'en',
  onSelectHome,
  onSelectBills,
  onOpenVoice,
  onSelectOverdue,
  onSelectSettings,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const copy = getAppCopy(language);
  const BillsIcon = capabilities.showGstBills ? Receipt : Activity;
  const OverdueIcon = capabilities.showGstBills ? Users : NotebookPen;
  const effectiveDockVisible = isDockVisible || voiceModalOpen;

  // Immediately hide/unmount whenever keyboard is open or search mode is active
  if (!effectiveDockVisible) {
    return null;
  }

  const renderDockButton = (params: {
    id: DockDestination;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    onClick: () => void;
  }) => {
    const active = activeDestination === params.id;
    const Icon = params.icon;

    return (
      <motion.button
        key={params.id}
        type="button"
        aria-current={active ? 'page' : undefined}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
        transition={SNAPPY_SPRING}
        onClick={() => {
          haptics.select();
          params.onClick();
        }}
        className={`relative flex-1 min-w-0 min-h-[48px] rounded-full flex flex-col items-center justify-center gap-0.5 px-1 text-[11px] whitespace-nowrap transition-colors ${
          active
            ? 'font-semibold text-[var(--ink)]'
            : 'font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]'
        }`}
      >
        {active && (
          <motion.span
            layoutId={prefersReducedMotion ? undefined : 'dockActiveTab'}
            transition={SPATIAL_SPRING}
            className="absolute inset-0.5 rounded-full bg-[var(--brand-tint)] border border-[var(--glass-border)]"
          />
        )}
        <motion.span
          animate={prefersReducedMotion ? undefined : { scale: active ? 1.05 : 1, y: active ? -0.5 : 0 }}
          transition={SPATIAL_SPRING}
          className="relative z-10 inline-flex items-center justify-center shrink-0"
        >
          <Icon className="w-[19px] h-[19px] shrink-0 stroke-[1.9]" />
        </motion.span>
        <span className="relative z-10 leading-none truncate max-w-full tracking-tight">
          {params.label}
        </span>
      </motion.button>
    );
  };

  return (
    <motion.footer
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={getChromeGlideTransition(true)}
      className="no-print relative shrink-0 z-40 w-full flex justify-center pt-3 pb-[max(8px,var(--safe-bottom))] bg-[var(--app-bg)]"
    >
      <nav
        aria-label="Primary navigation"
        className="w-full max-w-[420px] mx-3 mb-1 spatial-dock rounded-full px-2 py-1.5 flex items-center justify-between gap-1"
      >
        {renderDockButton({
          id: 'home',
          label: copy.home,
          icon: Home,
          onClick: onSelectHome,
        })}
        {capabilities.focus === 'personal'
          ? renderDockButton({
              id: 'interest',
              label: copy.interest,
              icon: Percent,
              onClick: onSelectBills,
            })
          : capabilities.focus === 'mandi'
            ? renderDockButton({
                id: 'labour',
                label: copy.labour,
                icon: Briefcase,
                onClick: onSelectBills,
              })
            : renderDockButton({
                id: 'bills',
                label: copy.bills,
                icon: BillsIcon,
                onClick: onSelectBills,
              })}

        {/* Centered Elevated Voice Munim Orb */}
        <div className="flex items-center justify-center -mt-4 px-1 relative z-20 shrink-0">
          <MunimVoiceOrb
            size="dock"
            listening={voiceModalOpen}
            onClick={onOpenVoice}
            ariaLabel={copy.speak}
          />
        </div>

        {renderDockButton({
          id: 'overdue',
          label: capabilities.focus === 'mandi' ? copy.dealers : copy.contacts,
          icon: capabilities.focus === 'mandi' ? Store : OverdueIcon,
          onClick: onSelectOverdue,
        })}
        {renderDockButton({
          id: 'settings',
          label: copy.settings,
          icon: Settings,
          onClick: onSelectSettings,
        })}
      </nav>
    </motion.footer>
  );
};
