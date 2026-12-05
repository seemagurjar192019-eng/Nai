# Ucred (BolBahi)

A privacy-first **khata / ledger + billing PWA** for Indian small businesses —
kirana shops, mandi traders, wholesalers and farmers. Record udhaar/jama by
typing, speaking (Hinglish/Hindi) or scanning a parchi, generate GST bills,
track stock, cashbook and interest (vyaaj), and back everything up — with the
ledger encrypted on-device.

Built with **Next.js 15 (App Router) + React 19 + TypeScript**, shipped as a
web PWA and as an Android app via **Capacitor**.

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 15 (App Router), React 19, TypeScript 5.9 |
| Styling | Tailwind CSS 4, `tailwind-merge`, `framer-motion` / `motion` |
| Data | Firebase Auth + Firestore (offline persistence), IndexedDB vault |
| Crypto | WebCrypto E2EE vault (`lib/e2ee.ts`), WebAuthn passkeys |
| AI | Google Gemini via `@google/genai` (server routes only) |
| Mobile | Capacitor 8 (Android/iOS) |
| Tests | `node:test` run through `tsx` |

## Getting started

```bash
npm install --legacy-peer-deps   # peer deps are intentionally loose
cp .env.example .env.local       # then fill in the values
npm run dev                      # http://localhost:3000
```

### Environment

See `.env.example`. The app reads Firebase config from
`NEXT_PUBLIC_FIREBASE_CONFIG` (a JSON string) or the individual
`NEXT_PUBLIC_FIREBASE_*` vars, falling back to `firebase-applet-config.json`.
The Gemini API key is **server-only** and must never be exposed with a
`NEXT_PUBLIC_` prefix.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Run the unit suite (`tsx --test lib/*.test.ts`) |
| `npm run build:android` | Build web + `cap sync android` |

## Project layout

```
app/                 Next.js App Router pages + API routes (app/api/ucred/*)
components/          UI (BolBahiApp shell and feature screens)
lib/                 Domain logic, stores, crypto, parsers, security, tests
hooks/               React hooks (offline sync queue, vault security, …)
types/               Shared TypeScript types
android/             Capacitor Android project
firestore.rules      Firestore security rules
.github/workflows/   CI: build-apps.yml, build.yml, test.yml
```

## Testing

Unit tests live next to the code as `lib/*.test.ts` and use the built-in
`node:test` runner (no extra framework). Run them with:

```bash
npm test
```

CI (`.github/workflows/test.yml`) runs `typecheck` + `test` on every push and
pull request.

## Security model

- **On-device encryption.** The ledger vault is encrypted with WebCrypto
  (`lib/e2ee.ts`); the server never sees plaintext ledger data.
- **Same-origin API guard.** `verifyApiRequestBoundary` (`lib/security.ts`)
  rejects cross-site and non-JSON requests to the AI routes.
- **Rate limiting.** Per-IP limits on the paid Gemini routes
  (`lib/rate-limit.ts`), keyed on edge-set headers so the limit can't be
  bypassed with a spoofed `x-forwarded-for`.
- **Safe import.** Backups are validated against a strict schema and stripped
  of prototype-pollution keys before import (`validateSafeBackupJson`).
- **CSV export.** Cells are neutralized against spreadsheet formula injection.

## License

No license file is present yet — add one before distributing.
