# Apple iOS 26 Liquid Glass System Tokens (`Ucred`)

## Design Architecture
- **5-Tier Elevation & Sheet Primitives**:
  - `.ios-liquid-glass-clear`: Lightweight passive lens chrome (`blur(20px) saturate(180%)`).
  - `.ios-glass-regular` (`.ios-liquid-glass-regular`): Interactive pill capsules, cards, filter switches (`blur(28px) saturate(190%)`, `0.5px` crystal bevel + radial top light catch).
  - `.ios-glass-thick` (`.ios-liquid-glass-thick`): Floating dock track, magnified droplet, high-prominence surfaces (`blur(36px) saturate(210%)`).
  - `.ios-glass-tinted` (`.ios-liquid-glass-tinted-jama`, `.ios-liquid-glass-tinted-udhar`): Semantic status badges, balance callouts.
  - `.ios-glass-scrim`: Full-viewport `z-40` modal backdrop (`rgba(0,0,0,0.75)` + `blur(18px)`).
  - `.ios-glass-sheet`: High-density frosted `z-50` modal/bottom sheet (`rgba(255,255,255,0.94)` Light / `rgba(24,24,28,0.92)` Dark + `blur(40px) saturate(180%)`) guaranteeing zero background bleed-through.
  - `.ios-pill-scroll-mask`: Smooth horizontal edge mask (`mask-image`) preventing sharp clipping on scrollable segmented pills.
  - `.ios-progressive-header`: Sticky top progressive blur mask.

## Optical Physics & Specular Rims
- **Specular Bevel**: Hairline `0.5px` structural border with `inset 0 0.5px 0.5px rgba(255,255,255,0.95)` (Light) / `rgba(255,255,255,0.35)` (Dark), eliminating harsh thick white outlines.
- **Top Light Catch**: `radial-gradient(60% 40% at 50% 0%, rgba(255,255,255,0.14), transparent)` layered into curved glass surfaces.
- **Refraction Filter**: Global `<LiquidGlassFilter />` SVG filter (`#ios-liquid-glass`, `feTurbulence` + `feGaussianBlur` + `feDisplacementMap`).
- **Tactile Spring**: `type: "spring", stiffness: 420, damping: 30, mass: 0.75`.

## 3-Layer Hold + Drag Scrub Dock
1. **Layer 1**: Translucent frosted track (`.ios-glass-thick`, `z-30`, `touch-action: none`, `env(safe-area-inset-bottom)`).
2. **Layer 2**: Independent floating Liquid Glass magnifying droplet (`pointer-events: none`) tracking `clientX` with spring physics & expansion (`scaleX: 1.14, scaleY: 1.18`).
3. **Layer 3**: Pointer hold-and-slide gesture engine triggering `6ms` haptic ticks (`haptics.scrubTick()`) and magnifying hovered tab icons (`scale: 1.16`).
