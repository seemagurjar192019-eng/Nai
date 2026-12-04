'use client';

import React, { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Camera, ImagePlus, Trash2 } from 'lucide-react';
import { compressAvatarImageFile } from '@/lib/ux-helpers';
import { haptics } from '@/utils/haptics';
import { DetentSheetOverlay } from './DetentSheetOverlay';
import { ProfileAvatar } from './ProfileAvatar';
import { SNAPPY_SPRING } from './SpatialMotionEngine';

export interface PhotoPickerSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  displayName: string;
  currentPhoto?: string | null;
  fallbackPhoto?: string | null;
  monochromeFallback?: boolean;
  isHindi?: boolean;
  onSavePhoto: (dataUrl: string) => Promise<void> | void;
  onRemovePhoto?: () => Promise<void> | void;
}

export const PhotoPickerSheet: React.FC<PhotoPickerSheetProps> = ({
  open,
  onClose,
  title,
  subtitle,
  displayName,
  currentPhoto,
  fallbackPhoto,
  monochromeFallback = false,
  isHindi = false,
  onSavePhoto,
  onRemovePhoto,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    setBusy(true);
    try {
      const dataUrl = await compressAvatarImageFile(file);
      await onSavePhoto(dataUrl);
      haptics.success();
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isHindi
            ? 'फोटो सेव नहीं हो सकी'
            : 'Could not process selected photo.'
      );
    } finally {
      setBusy(false);
    }
  };

  const sizeKb = currentPhoto ? Math.max(1, Math.round((currentPhoto.length * 3) / 4 / 1024)) : 0;

  return (
    <DetentSheetOverlay
      open={open}
      onClose={() => {
        if (busy) return;
        setErrorMsg('');
        onClose();
      }}
      title={title}
      subtitle={subtitle}
      initialDetent="peek"
      allowDetentToggle={false}
    >
      <div className="space-y-4">
        <div className="flex flex-col items-center gap-2.5 py-2">
          <div className="relative">
            <ProfileAvatar
              src={currentPhoto}
              fallbackSrc={fallbackPhoto}
              name={displayName}
              sizeClass="w-24 h-24 ring-2 ring-[var(--glass-border)] shadow-lg"
              textClass="text-3xl"
              monochromeFallback={monochromeFallback}
              pulseOnUpdate
            />
          </div>
          {currentPhoto ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 py-1 text-[11px] font-semibold text-[var(--ink-muted)] font-tabular">
              <span>{isHindi ? `कस्टम फोटो · ${sizeKb} KB` : `Custom Photo · ${sizeKb} KB`}</span>
            </span>
          ) : (
            <span className="text-xs font-medium text-[var(--ink-muted)]">
              {isHindi
                ? 'फोटो अपने आप स्क्वेयर आकार में सेव होगी'
                : 'Square-cropped & optimized automatically'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <motion.button
            type="button"
            disabled={busy}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.965 }}
            transition={SNAPPY_SPRING}
            onPointerDown={(e) => haptics.pointerTap(e)}
            onClick={(e) => {
              haptics.clickFallbackTap(e.detail);
              galleryInputRef.current?.click();
            }}
            className="min-h-[48px] rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-extrabold inline-flex items-center justify-center gap-2 disabled:opacity-60 will-change-transform"
          >
            <ImagePlus className="w-4 h-4" strokeWidth={1.8} />
            <span>
              {busy
                ? isHindi
                  ? 'प्रोसेसिंग...'
                  : 'Optimizing...'
                : isHindi
                  ? 'गैलरी से चुनें'
                  : 'Choose Photo'}
            </span>
          </motion.button>

          <motion.button
            type="button"
            disabled={busy}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.965 }}
            transition={SNAPPY_SPRING}
            onPointerDown={(e) => haptics.pointerTap(e)}
            onClick={(e) => {
              haptics.clickFallbackTap(e.detail);
              cameraInputRef.current?.click();
            }}
            className="min-h-[48px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] text-xs font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60 will-change-transform"
          >
            <Camera className="w-4 h-4" strokeWidth={1.8} />
            <span>{isHindi ? 'कैमरा खोलें' : 'Take Photo'}</span>
          </motion.button>
        </div>

        {currentPhoto && onRemovePhoto && (
          <motion.button
            type="button"
            disabled={busy}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
            transition={SNAPPY_SPRING}
            onClick={async () => {
              haptics.tap();
              setBusy(true);
              setErrorMsg('');
              try {
                await onRemovePhoto();
                onClose();
              } finally {
                setBusy(false);
              }
            }}
            className="w-full min-h-[44px] rounded-2xl bg-[var(--credit-tint)] text-[var(--credit-red)] text-xs font-extrabold inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Trash2 className="w-4 h-4" strokeWidth={1.8} />
            <span>{isHindi ? 'फोटो हटाएं' : 'Remove Custom Photo'}</span>
          </motion.button>
        )}

        {errorMsg && (
          <p role="alert" className="text-xs font-bold text-[var(--credit-red)] text-center">
            {errorMsg}
          </p>
        )}

        <input
          ref={galleryInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/*"
          onChange={handleFile}
          className="hidden"
          aria-label={isHindi ? 'गैलरी से फोटो चुनें' : 'Select image from gallery'}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="user"
          onChange={handleFile}
          className="hidden"
          aria-label={isHindi ? 'कैमरे से फोटो लें' : 'Take photo with camera'}
        />
      </div>
    </DetentSheetOverlay>
  );
};
