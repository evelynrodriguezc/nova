# Nova

**Five things are going to slip this week.** Nova counted.

A workspace that reads projects, tasks and automations and says what will slip before it does. Everything on the page is live state: apply a suggestion, finish a task, pause an automation, let a day pass, and the brief changes. No account, no server, no model.

**Live:** [nova.evelynr.dev](https://nova.evelynr.dev) · [![CI](https://github.com/evelynrodriguezc/nova/actions/workflows/ci.yml/badge.svg)](https://github.com/evelynrodriguezc/nova/actions/workflows/ci.yml)

## What it does

- **Today's brief.** A rules engine runs over the workspace in your browser and lists what is at risk, with the evidence it fired on, a confidence score and one action that actually changes state.
- **Autopilot.** Left alone, Nova applies the strongest signal every few seconds, lets a day pass when the brief is clear, and stops after three simulated days. Any click or key hands control back to you.
- **Live GitHub.** The activity feed and one rule read the public GitHub API: real pushes, real pull requests waiting for review. Type any username under the brief, or open `nova.evelynr.dev?gh=vercel`, and Nova reads that account instead. Cached 15 minutes, no token.
- **Time.** Press `d` or `+1 day` and the whole workspace ages honestly: stalled reviews get worse, deadlines pass, noisy automations go quiet, dismissals expire.
- **Receipts.** Every action shows what it changed, computed from the same selectors the page renders: `Reassigned · signals 5→4 · Marcus 6→5 · 1 event`.

## How the "AI" works, and doesn't

There is no model. Six deterministic rules in [`nova/src/insights/rules.js`](nova/src/insights/rules.js):

| Rule | Fires when |
|---|---|
| Stalled review | a task has sat in review for more than 3 days |
| Overloaded owner | one person holds 35%+ of all open tasks |
| Batchable work | 3+ small unstarted tasks share a tag and an owner |
| Deadline risk | an open task is due within 48 hours or overdue |
| Noisy automation | an automation fired 6+ times in 24 hours |
| Waiting pull request | a pull request on GitHub has been open for more than 3 days |

Rules over an LLM because there is no backend to protect a key, rules are testable, and every signal can explain itself on the card. Confidence is rule weight times evidence strength. Dismissed signals stay quiet for seven days.

## How it is built

- React 19, Vite, Tailwind CSS v4. No UI library, no animation library.
- One workspace state: `useReducer` + Context in [`nova/src/store`](nova/src/store). Seeded deterministically with relative timestamps, persisted to `localStorage` under a versioned envelope with migrations.
- Every number on the page is derived from that state. Progress is counted from tasks; status comes from due dates and flags; hours saved are summed from automation run logs.
- Motion is CSS: one spring easing, transitions on state change only. Nothing animates on scroll.
- Theme: semantic tokens on `[data-theme]`, applied before first paint, persisted.

```
nova/src
  store/        seed, reducer, selectors, storage, WorkspaceProvider, receipt
  insights/     rules.js — the six rules
  github/       read-only client for the public GitHub API
  components/   brief, sections, layout, ui
  theme/        ThemeProvider, useTheme
```

## Run it

```bash
cd nova
pnpm install
pnpm dev        # http://localhost:5173
pnpm build      # production build to nova/dist
pnpm lint
pnpm test       # 29 Vitest tests: rules, reducer, selectors, receipts
```

The rules, the reducer and the selectors are pure functions, so they are tested without a DOM: [`nova/src/__tests__`](nova/src/__tests__).

Keys on the page: `a` applies the top signal, `d` advances a day.

## Not built, on purpose

Accounts, a backend, a real LLM, integrations beyond public GitHub reads, drag and drop. The point is data flowing end to end in the browser, with nothing faked.

Design and code by Evelyn Rodríguez, December 2026.
