# Stellar Raise Frontend

![Stellar Ecosystem](https://img.shields.io/badge/Stellar-Ecosystem-7D00FF?style=flat-square&logo=stellar)
![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwind-css)

A decentralized crowdfunding platform frontend built on the [Stellar](https://stellar.org/) network using [Next.js](https://nextjs.org/) (App Router), React 19, TypeScript, and Soroban smart contracts.

> **Companion Repositories:**
> - Smart Contracts: [`stellar-raise/stellar-raise-contracts`](https://github.com/stellar-raise/stellar-raise-contracts)
> - TypeScript SDK: [`stellar-raise/stellar-raise-sdk`](https://github.com/stellar-raise/stellar-raise-sdk) (`@stellar-raise/sdk`)

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Getting Started](#getting-started)
- [Available Scripts](#available-scripts)
- [Environment Variables](#environment-variables)
- [Architecture & Subsystems](#architecture--subsystems)
- [Performance, Bundle Size & Documentation](#performance-bundle-size--documentation)
- [CI/CD Workflows](#cicd-workflows)
- [Deployment](#deployment)
- [Contributing](#contributing)

---

## Overview

The Stellar Raise Interface lets backers discover, filter, and fund campaigns on Stellar while giving creators analytics, milestone visibility, and fund-management tools. It integrates with Freighter and mobile wallets for authentication and transaction signing, and interacts directly with on-chain Soroban contracts.

---

## Key Features

| Feature | Description |
| --- | --- |
| **Wallet Integration** | Connect and sign Soroban transactions via Freighter (`@stellar/freighter-api`) or mobile wallet QR flow (`MobileConnectModal`) |
| **Campaign Discovery** | Virtualized campaign grid, live funding progress bars, countdown timers, grace-period indicators, and activity feed |
| **Pledge, Withdraw & Refund Modals** | Interactive flows for pledging tokens, creator withdrawals, and pull-based refunds when a campaign misses its goal |
| **Creator Analytics Dashboard** | Owner-only campaign analytics (`/dashboard`, `/dashboard/[campaignId]`) protected by wallet signature-challenge authentication |
| **Admin Moderation Console** | Admin routes (`/admin`, `/admin/campaigns`, `/admin/audit-log`) for reviewing and moderating campaigns |
| **KYC Verification Gate** | Configurable KYC threshold, jurisdiction, and campaign-type exemption checks (`src/lib/kyc/`) |
| **Notification Subsystem** | Opt-in, wallet-bound, privacy-first notification preferences and pluggable email/browser-push channels |
| **Internationalization (i18n)** | Localized routing and message catalogs (`en`, `ar`) powered by `next-intl` |
| **Theme & Feature Flags** | Light/dark theme toggling (`ThemeContext`) and progressive rollout flags (`useFeatureFlag`) |

---

## Tech Stack

- **Framework:** Next.js `16.1.6` (App Router), React `19.2.3`, TypeScript `5`
- **Styling & UI:** Tailwind CSS `v4`, Radix UI (`@radix-ui/react-slot`), Framer Motion, Lucide React, `qrcode.react`
- **Blockchain:** `@stellar-raise/sdk`, `@stellar/stellar-sdk` `16.0.1`, `@stellar/freighter-api` `6.0.1`
- **i18n:** `next-intl` `4.13.2`
- **Testing & Quality:** Vitest `2.1.8`, React Testing Library, ESLint `9`, Husky + Commitlint, Semantic Release

---

## Project Structure

```text
StellarRaise--frontend/
├── .github/
│   └── workflows/                 # Bundle size, commitlint, Lighthouse performance, release
├── .husky/
│   └── commit-msg                 # Enforces Conventional Commits locally
├── docs/
│   ├── accessibility-audit.md
│   ├── admin-moderation-decisions.md
│   ├── bundle-size.md
│   └── milestone-release-ui-spec.md
├── messages/
│   ├── en.json                    # English translations
│   └── ar.json                    # Arabic translations
├── scripts/
│   ├── analyze-lighthouse-results.js
│   └── check-bundle-size.mjs
├── src/
│   ├── app/
│   │   ├── (app)/
│   │   │   ├── admin/             # Admin login, dashboard, campaigns, audit-log
│   │   │   └── dashboard/         # Creator analytics dashboard
│   │   ├── [locale]/              # Localized entry layout and page
│   │   └── api/
│   │       ├── analytics/[campaignId]/route.ts
│   │       ├── auth/              # challenge, verify, logout routes
│   │       └── owner/campaigns/route.ts
│   ├── components/
│   │   ├── admin/                 # AdminGuard, AdminLayout, AdminSidebar
│   │   ├── analytics/             # AnalyticsDashboard, FundingOverTime, FunnelMetrics, OwnerAuthGate
│   │   ├── kyc/                   # KycVerificationPanel
│   │   ├── layout/                # Navbar
│   │   └── ui/                    # Modals (Pledge, Withdraw, Refund, MobileConnect), NotificationDock, etc.
│   ├── context/                   # AdminContext, NotificationContext, ThemeContext, WalletContext
│   ├── hooks/                     # useActivityFeed, useFeatureFlag, useGracePeriodStatus, useKycGate
│   ├── i18n/                      # next-intl request & routing config
│   ├── lib/
│   │   ├── client/                # analytics-client, owner-auth-client
│   │   ├── kyc/                   # KYC config, gate, provider registry, mockProvider
│   │   ├── notifications/         # Pluggable notification service, storage, channels, hooks
│   │   ├── server/                # analytics-provider, owner-auth, ownership verification
│   │   ├── activityFeed.ts
│   │   ├── admin.ts
│   │   ├── feature-flags.ts
│   │   ├── format.ts
│   │   ├── mobileWallets.ts
│   │   ├── soroban.ts
│   │   ├── useDialogA11y.ts
│   │   ├── utils.ts
│   │   └── withdrawal.ts
│   └── types/
│       └── analytics.ts
├── CHANGELOG.md
├── CONTRIBUTING.md
├── FEATURE_FLAGS.md
├── PERFORMANCE_BUDGET.md
├── PERFORMANCE_TESTING.md
├── commitlint.config.js
├── lighthouserc.json
├── middleware.ts
├── next.config.ts
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

---

## Prerequisites

- [Node.js](https://nodejs.org/) **v20** or higher
- **npm** (or compatible package manager)
- [Freighter Wallet Browser Extension](https://www.freighter.app/) for signing Soroban transactions

---

## Getting Started

```bash
# 1. Clone the repository
git clone https://github.com/stellar-raise/Stellar-raise--frontend.git
cd Stellar-raise--frontend

# 2. Install dependencies
npm install

# 3. Create .env.local with your Stellar / Soroban settings (see Environment Variables below)

# 4. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Available Scripts

Defined in `package.json`:

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the production Next.js bundle |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint across the project |
| `npm run check-bundle-size` | Build and verify client bundle size budgets |

Additional verification commands using installed devDependencies:

```bash
npx vitest run      # Run unit & component tests once
npx vitest          # Run Vitest in watch mode
npx tsc --noEmit    # Run TypeScript type checking
```

---

## Environment Variables

Configure these in `.env.local` for local development or in your hosting provider's environment settings:

### Stellar & Soroban

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_SOROBAN_RPC_URL` | Soroban RPC endpoint (e.g. `https://soroban-testnet.stellar.org`) |
| `NEXT_PUBLIC_CONTRACT_ID` | Deployed Stellar Raise crowdfund/factory contract ID |
| `NEXT_PUBLIC_STELLAR_NETWORK` | Network identifier (e.g. `TESTNET`, `PUBLIC`) |
| `NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE` | Network passphrase matching the target Stellar network |
| `NEXT_PUBLIC_HORIZON_URL` | Stellar Horizon API URL |
| `NEXT_PUBLIC_INDEXER_URL` | Optional campaign/analytics indexer endpoint |

### Notifications, Auth & Admin

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_NOTIFICATIONS_API_URL` | Backend email notification API base URL; falls back to simulated delivery when unset |
| `OWNER_SESSION_SECRET` | Server-side secret used to sign/verify creator analytics sessions |
| `NEXT_PUBLIC_ADMIN_USERNAME` | Admin console login username |
| `NEXT_PUBLIC_ADMIN_SECRET` | Admin console login secret |

### KYC Gate Configuration

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_KYC_ENABLED` | Enable or disable the KYC gate (`true` / `false`) |
| `NEXT_PUBLIC_KYC_PROVIDER` | Active KYC provider key (e.g. `mock`) |
| `NEXT_PUBLIC_KYC_THRESHOLD` | Contribution/campaign threshold requiring KYC verification |
| `NEXT_PUBLIC_KYC_JURISDICTION_THRESHOLDS` | Per-jurisdiction threshold overrides |
| `NEXT_PUBLIC_KYC_EXEMPT_CAMPAIGN_TYPES` | Comma-separated campaign types exempt from KYC |
| `NEXT_PUBLIC_KYC_EXEMPT_JURISDICTIONS` | Comma-separated jurisdictions exempt from KYC |

---

## Architecture & Subsystems

### Context Providers

- **`WalletContext`:** Manages Freighter connection state (`address`, `isConnecting`, `error`, `connect`, `disconnect`).
- **`NotificationContext`:** Wraps `WalletContext` at the root layout and exposes `preferences`, `register`, `update`, `optOut`, and `refresh`.
- **`ThemeContext` & `AdminContext`:** Manage UI theme state and admin moderation session state.

### Backend API Routes (`src/app/api/`)

- `GET/POST /api/auth/challenge`, `POST /api/auth/verify`, `POST /api/auth/logout` — Wallet signature-challenge authentication for campaign creators.
- `GET /api/owner/campaigns` — Lists campaigns owned by the authenticated wallet.
- `GET /api/analytics/[campaignId]` — Returns campaign funnel and funding analytics for verified owners.

### Notification Subsystem (`src/lib/notifications/`)

```text
React UI (NotificationDock + NotificationSettingsModal)
  └── NotificationContext (consumes WalletContext)
        └── NotificationService (register / update / optOut / dispatch)
              ├── localStorage adapter (SSR-safe, wallet-bound)
              └── Pluggable Channels (emailChannel, pushChannel, custom...)
```

- **Supported events:** `campaign.deadline_approaching` (≤ 24h remaining) and `campaign.refund_eligible` (deadline passed without meeting goal).
- **Privacy-first & consent-gated:** Explicit consent is required before saving preferences; `redactEmail` and `redactWallet` prevent PII in logs; preferences are stored per wallet under `stellarraise:notifications:prefs:<walletAddress>` and completely deleted on opt-out.
- **Pluggable channels:** Implement `NotificationChannel` in `src/lib/notifications/types.ts` and register it with `getNotificationService().setChannels([...])`.

### Smart Contract Interaction Model

1. **Pledge:** The UI builds a Soroban transaction envelope via `src/lib/soroban.ts` and requests a signature from Freighter (`@stellar/freighter-api`).
2. **Pull-Based Refunds:** If a campaign misses its funding goal or is cancelled, contributors see a **Claim Refund** flow that invokes the contract's pull-based refund entrypoint directly from their wallet.

---

## Performance, Bundle Size & Documentation

Lighthouse CI targets enforced on pull requests (`lighthouserc.json`):

| Metric | Target |
| --- | --- |
| Performance | ≥ 75 |
| Accessibility | ≥ 90 |
| Best Practices | ≥ 85 |
| SEO | ≥ 90 |
| LCP | < 2.5s |
| CLS | < 0.1 |

Additional project documentation:

- [Performance Testing Guide](./PERFORMANCE_TESTING.md)
- [Performance Budget](./PERFORMANCE_BUDGET.md)
- [Bundle Size Guide](./docs/bundle-size.md)
- [Feature Flags](./FEATURE_FLAGS.md)
- [Accessibility Audit](./docs/accessibility-audit.md)
- [Admin Moderation Decisions](./docs/admin-moderation-decisions.md)
- [Milestone Release UI Spec](./docs/milestone-release-ui-spec.md)
- [Changelog](./CHANGELOG.md)

---

## CI/CD Workflows

| Workflow | Purpose |
| --- | --- |
| `.github/workflows/bundle-size.yml` | Checks Next.js client bundle size against thresholds |
| `.github/workflows/commitlint.yml` | Validates Conventional Commit messages on PRs |
| `.github/workflows/performance.yml` | Runs Lighthouse CI performance and budget checks |
| `.github/workflows/release.yml` | Automates versioning and changelog updates via Semantic Release |

---

## Deployment

### Vercel

1. Import `stellar-raise/Stellar-raise--frontend` into [Vercel](https://vercel.com/new).
2. Keep the **Next.js** framework preset.
3. Configure your environment variables (`NEXT_PUBLIC_SOROBAN_RPC_URL`, `NEXT_PUBLIC_CONTRACT_ID`, `OWNER_SESSION_SECRET`, etc.).
4. Deploy.

---

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for development setup, branch conventions, and PR guidelines. Commit messages must follow [Conventional Commits](https://www.conventionalcommits.org/) (enforced locally by `.husky/commit-msg` and `commitlint.config.js`).
