# Nova

**A portfolio project by [Evelyn R.](https://evelynr.dev), software engineer.**

Nova reads a demo team's tasks, code, calendars and automations together and spots what's about to go wrong: a task that looks fine but waits on a review nobody can do, two automations paying for the same job, one person holding half the work. Eight plain rules, no AI model. Tasks come live from a demo Linear workspace and code from GitHub; people, calendars and automations are sample data. Everything on the page is live state: apply a suggestion, finish a task, pause an automation, let a day pass, and the brief changes.

**Live:** [nova.evelynr.dev](https://nova.evelynr.dev) · [![CI](https://github.com/evelynrodriguezc/nova/actions/workflows/ci.yml/badge.svg)](https://github.com/evelynrodriguezc/nova/actions/workflows/ci.yml)

**Where to look in the code:** the [rules engine](nova/src/insights/rules.ts) (pure functions, tested) · the [typed actions and reducer](nova/src/store/reducer.ts) every click goes through · the [Linear proxy](nova/api/linear.ts) and its [date replay](nova/src/linear/client.ts).

![Nova on autopilot: it finds problems across tasks, code and automations, and fixes them one by one until you take over](docs/nova-autopilot.gif)

## What it does

- **Today's brief.** A rules engine runs over the workspace in your browser and lists what is at risk, with the evidence it fired on, a whole-percent confidence and one action that actually changes state. Signals that join several tools lead, since no single tool can show them; the rest follow by confidence. Four show first; the rest are one click away. Several deadlines on one project become one card.
- **Autopilot.** Left alone, Nova applies the strongest signal every few seconds, lets a day pass when the brief is clear, and stops after three simulated days. Any click or key hands control back to you.
- **Live GitHub.** The activity feed and one rule read the public GitHub API: real pushes, real pull requests waiting for review. Type any username under the brief and press **Try yours**, or open `nova.evelynr.dev?gh=vercel`, and Nova reads that account instead. Requests go through a small read-only proxy ([`nova/api/github.ts`](nova/api/github.ts)) with one fine-grained token and a 15-minute CDN cache.
- **Live Linear.** The tasks are read from a demo Linear workspace through a second read-only proxy ([`nova/api/linear.ts`](nova/api/linear.ts)): one fixed GraphQL query, a read-only key, the same 15-minute cache. One issue links a real pull request in [`nova-demo-api`](https://github.com/evelynrodriguezc/nova-demo-api/pull/1); the proxy asks GitHub whether it is still open, and the hidden-dependency rule fires on that. Merge it and the signal goes away. What stays sample: the people (an `Owner` label group maps each issue to a teammate), their calendars, the automations. Dates are replayed: the latest change in Linear is placed at now and every gap is kept, so the demo never goes stale. If Linear is down, the same board loads from [`sample-board.ts`](nova/src/store/sample-board.ts), which [`scripts/seed-linear.ts`](nova/scripts/seed-linear.ts) also writes into Linear.
- **Time.** Press `d` or `+1 day` and the whole workspace ages honestly: stalled reviews get worse, deadlines pass, noisy automations go quiet, dismissals expire.
- **⌘K.** One palette for everything on the page. Empty, it offers six things: the three strongest signals, a day passing, another GitHub account, the theme. Type and it finds the rest: dismiss a signal, finish a task, pause an automation, jump to a section, or `gh <username>`. A native `<dialog>` and an ARIA combobox, no library.
- **Receipts.** Every action shows what it changed, computed from the same selectors the page renders: `Reassigned · signals 5→4 · Marcus 6→5 · 1 event`.

## How the "AI" works, and doesn't

There is no model. Eight deterministic rules in [`nova/src/insights/rules.ts`](nova/src/insights/rules.ts):

| Rule | Fires when |
|---|---|
| Stalled review | a task has sat in review for more than 3 days |
| Overloaded owner | one person holds 35%+ of all open tasks |
| Batchable work | 3+ small unstarted tasks share a tag and an owner |
| Deadline risk | an open task is due within 48 hours or overdue |
| Hidden dependency | a task on an on-track project waits on an unapproved pull request whose only reviewer is out before the due date |
| Duplicate automation | two active automations share a trigger and one of them mostly changes nothing; priced in API credits per month |
| Noisy automation | an automation fired 6+ times in 24 hours |
| Waiting pull request | a pull request on GitHub has been open for more than 3 days |

Rules over an LLM because there is no backend to protect a key, rules are testable, and every signal can explain itself on the card. Confidence is rule weight times evidence strength. Dismissed signals stay quiet for seven days.

## How it is built

- React 19, TypeScript (strict, `noUncheckedIndexedAccess`), Vite, Tailwind CSS v4. No UI library, no animation library.
- Domain types in [`nova/src/types.ts`](nova/src/types.ts): each insight's action is a discriminated union the reducer switches on, so a rule cannot propose an action the reducer doesn't handle.
- One workspace state: `useReducer` + Context in [`nova/src/store`](nova/src/store). Seeded deterministically with relative timestamps, persisted to `localStorage` under a versioned envelope with migrations.
- Every number on the page is derived from that state. Progress is counted from tasks; status comes from due dates and flags; hours saved are summed from automation run logs.
- Motion is CSS: one spring easing, transitions on state change only. Nothing animates on scroll.
- Theme: semantic tokens on `[data-theme]`, applied before first paint, persisted.

```
nova/src
  types.ts      the workspace, insights and actions
  store/        seed, reducer, selectors, storage, WorkspaceProvider, receipt
  insights/     rules.ts — the eight rules
  github/       read-only client for the public GitHub API
  linear/       demo Linear board: payload in, replayed board out
  command/      ⌘K palette: commands.ts (pure, tested) and the dialog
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
pnpm typecheck  # tsc --noEmit, strict
pnpm test       # 82 Vitest tests: rules, reducer, selectors, palette, brief, both proxies, Linear mapping
```

The rules, the reducer and the selectors are pure functions, so they are tested without a DOM: [`nova/src/__tests__`](nova/src/__tests__).

Keys on the page: `⌘K` / `Ctrl K` opens the palette, `a` applies the top signal, `d` advances a day.

## Not built, on purpose

Accounts, a database, a real LLM, connecting your own Linear or Slack (that needs OAuth, token storage and a backend; nobody should connect a work account to a portfolio), writing back to Linear, drag and drop. The only server code is two read-only proxies. The point is data flowing end to end in the browser, with every stand-in labelled. Running cost: $0.

Design and code by Evelyn R., December 2026.
