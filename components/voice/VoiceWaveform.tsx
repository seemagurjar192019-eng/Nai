'use client';

import React, { useEffect, useId, useRef, useState } from 'react';

export interface VoiceWaveformProps {
  active: boolean;
  aiParsing?: boolean;
  shareMicWithSpeechRec?: boolean;
}

function buildSineWavePath(
  width: number,
  height: number,
  amplitude: number,
  phase: number,
  cycles: number,
  freqMod = 1
): string {
  const midY = height / 2;
  const steps = 40;
  let d = '';
  for (let i = 0; i <= steps; i += 1) {
    const ratio = i / steps;
    const x = ratio * width;
    // Hann window envelope so wave tapers smoothly at both edges like Siri aurora
    const envelope = Math.pow(Math.sin(Math.PI * ratio), 1.35);
    const angle = ratio * Math.PI * 2 * cycles * freqMod + phase;
    const y = midY + Math.sin(angle) * amplitude * envelope;
    d += i === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

/**
 * Fluid Siri-Style Animated Aurora Wave (`AnalyserNode` backed).
 * Smoothly modulates multi-harmonic gradient waves to real mic RMS amplitude when active,
 * with zero-cost rAF organic wave when SpeechRecognition owns the hardware mic.
 */
export const VoiceWaveform: React.FC<VoiceWaveformProps> = ({
  active,
  aiParsing = false,
  shareMicWithSpeechRec = false,
}) => {
  const gradPrimaryId = useId();
  const gradSecondaryId = useId();
  const gradGlowId = useId();
  const [waveState, setWaveState] = useState<{ phase: number; energy: number }>({
    phase: 0,
    energy: 0.12,
  });
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!active && !aiParsing) {
      return;
    }

    let cancelled = false;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    const startTime = performance.now();

    const startSimLoop = () => {
      const tick = (now: number) => {
        if (cancelled) return;
        const t = (now - startTime) / 1000;
        const speed = aiParsing ? 6.2 : 4.1;
        const base = aiParsing ? 0.62 : 0.48;
        const osc = 0.28 * Math.sin(t * 3.1) + 0.14 * Math.cos(t * 5.7);
        setWaveState({
          phase: t * speed,
          energy: Math.max(0.22, Math.min(1, base + osc)),
        });
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    };

    const connectMic = async () => {
      if (
        aiParsing ||
        shareMicWithSpeechRec ||
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        startSimLoop();
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) {
          startSimLoop();
          return;
        }
        ctx = new Ctx();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.72;
        const source = ctx.createMediaStreamSource(stream);
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const tick = (now: number) => {
          if (cancelled) return;
          analyser.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i += 1) {
            sum += dataArray[i] ?? 0;
          }
          const avg = sum / Math.max(1, dataArray.length) / 255;
          const t = (now - startTime) / 1000;
          const ambient = 0.18 + 0.08 * Math.sin(t * 3.4);
          setWaveState({
            phase: t * 4.4,
            energy: Math.min(1, Math.max(0.22, avg * 2.1 + ambient)),
          });
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch {
        startSimLoop();
      }
    };

    void connectMic();

    return () => {
      cancelled = true;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (stream) stream.getTracks().forEach((tr) => tr.stop());
      if (ctx) ctx.close().catch(() => {});
    };
  }, [active, aiParsing, shareMicWithSpeechRec]);

  const effectiveEnergy = active || aiParsing ? waveState.energy : 0.09;
  const effectivePhase = active || aiParsing ? waveState.phase : 0.4;
  const ampMain = 14 * effectiveEnergy;
  const ampSecond = 10.5 * effectiveEnergy;
  const ampThird = 7.5 * effectiveEnergy;

  const width = 180;
  const height = 44;

  const pathA = buildSineWavePath(width, height, ampMain, effectivePhase, 2.2, 1);
  const pathB = buildSineWavePath(width, height, ampSecond, -effectivePhase * 0.82 + 1.2, 1.8, 1.15);
  const pathC = buildSineWavePath(width, height, ampThird, effectivePhase * 1.25 + 2.4, 2.7, 0.9);

  return (
    <div
      aria-label={active ? 'Live Siri-style audio waveform' : 'Paused waveform'}
      className="relative flex items-center justify-center h-11 px-2 flex-1 overflow-hidden"
    >
      {/* Soft Aurora Glow Halo */}
      {(active || aiParsing) && (
        <div
          aria-hidden="true"
          className="absolute inset-x-4 inset-y-1.5 rounded-full pointer-events-none opacity-45 blur-md"
          style={{
            background:
              'linear-gradient(90deg, rgba(56,189,248,0.45), rgba(99,102,241,0.55), rgba(52,211,153,0.45))',
          }}
        />
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="w-full h-full relative z-10 overflow-visible"
      >
        <defs>
          <linearGradient id={gradPrimaryId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="50%" stopColor="#6366F1" />
            <stop offset="100%" stopColor="#34D399" />
          </linearGradient>
          <linearGradient id={gradSecondaryId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#818CF8" stopOpacity="0.85" />
            <stop offset="50%" stopColor="#EC4899" stopOpacity="0.78" />
            <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.85" />
          </linearGradient>
          <linearGradient id={gradGlowId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.55" />
            <stop offset="50%" stopColor="#3B82F6" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0.55" />
          </linearGradient>
        </defs>

        <path
          d={pathC}
          fill="none"
          stroke={`url(#${gradGlowId})`}
          strokeWidth={active || aiParsing ? 2 : 1.2}
          strokeLinecap="round"
          opacity={active || aiParsing ? 0.65 : 0.25}
        />
        <path
          d={pathB}
          fill="none"
          stroke={`url(#${gradSecondaryId})`}
          strokeWidth={active || aiParsing ? 2.2 : 1.2}
          strokeLinecap="round"
          opacity={active || aiParsing ? 0.85 : 0.3}
        />
        <path
          d={pathA}
          fill="none"
          stroke={`url(#${gradPrimaryId})`}
          strokeWidth={active || aiParsing ? 2.8 : 1.5}
          strokeLinecap="round"
          opacity={active || aiParsing ? 0.98 : 0.38}
        />
      </svg>
    </div>
  );
};
