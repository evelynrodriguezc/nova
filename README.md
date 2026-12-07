# Nova

**A portfolio project by [Evelyn R.](https://evelynr.dev), software engineer.**

Nova reads a team's tasks, code, calendars and automations together and spots what's about to go wrong, like a task that looks on track but waits on a pull request whose only reviewer is out. Eight plain rules, no AI model.

**Live:** [nova.evelynr.dev](https://nova.evelynr.dev) · [![CI](https://github.com/evelynrodriguezc/nova/actions/workflows/ci.yml/badge.svg)](https://github.com/evelynrodriguezc/nova/actions/workflows/ci.yml)

![Nova on autopilot: it finds problems across tasks, code and automations, and fixes them one by one until you take over](docs/nova-autopilot.gif)

## What's live and what's sample

- **Live:** tasks from a demo Linear workspace, and pull requests and activity from GitHub (any account: type it under the brief, or open `nova.evelynr.dev?gh=vercel`).
- **Sample:** the people, their calendars and the automations.
- **Real link between them:** one Linear task waits on an open pull request in [`nova-demo-api`](https://github.com/evelynrodriguezc/nova-demo-api/pull/1). Merge it and the signal disappears.

## What it does

- **Today's brief** lists what's at risk, why, and one action that changes the workspace.
- **Autopilot** applies the strongest signal every few seconds until you click or press a key.
- **Time:** press `d` or `+1 day` and reviews stall, deadlines pass, dismissals expire.
- **Receipts:** every action says what it changed, e.g. `signals 6→5 · Nina 3→4 · 1 event`.
- **⌘K** reaches everything on the page from the keyboard.
- Everything runs in your browser; nothing to sign up for.

## The eight rules

| Rule | Fires when |
|---|---|
| Stalled review | a task has sat in review for more than 3 days |
| Overloaded owner | one person holds 35%+ of all open tasks |
| Batchable work | 3+ small unstarted tasks share a tag and an owner |
| Deadline risk | an open task is due within 48 hours or overdue |
| Hidden dependency | an on-track task waits on an unapproved pull request whose only reviewer is out before the due date |
| Duplicate automation | two automations share a trigger and one mostly changes nothing |
| Noisy automation | an automation fired 6+ times in 24 hours |
| Waiting pull request | a GitHub pull request has been open for more than 3 days |

Rules instead of an LLM: they are testable, cost nothing to run, and every signal can say why it fired. Signals that join several tools come first.

## Where to look in the code

- [`insights/rules.ts`](nova/src/insights/rules.ts): the rules, as pure functions
- [`store/reducer.ts`](nova/src/store/reducer.ts): every click goes through typed actions here
- [`api/linear.ts`](nova/api/linear.ts) and [`linear/client.ts`](nova/src/linear/client.ts): the Linear proxy and its date replay
- [`__tests__`](nova/src/__tests__): 83 tests, no DOM needed

## Run it

```bash
cd nova
pnpm install
pnpm dev        # http://localhost:5173
pnpm test       # 83 Vitest tests
pnpm typecheck  # strict TypeScript
```

<details>
<summary><strong>More on how it's built</strong></summary>

- **Stack:** React 19, TypeScript (strict, `noUncheckedIndexedAccess`), Vite, Tailwind CSS v4. No UI or animation library.
- **State:** one `useReducer` + Context in [`nova/src/store`](nova/src/store), persisted to `localStorage` with versioned migrations. Each insight's action is a discriminated union the reducer switches on, so a rule can't propose an action the reducer doesn't handle. Every number on the page is derived from that state.
- **Two read-only proxies** on Vercel, so the browser never sees a key: [`api/github.ts`](nova/api/github.ts) (one fine-grained token) and [`api/linear.ts`](nova/api/linear.ts) (one fixed GraphQL query, read-only key). Both cache on the CDN for 15 minutes.
- **Linear dates are replayed:** the latest change in Linear is placed at "now" and every gap is kept, so the demo never goes stale. An `Owner` label group maps issues to the sample teammates. If Linear is down, the same board loads from [`sample-board.ts`](nova/src/store/sample-board.ts), which [`scripts/seed-linear.ts`](nova/scripts/seed-linear.ts) also writes into Linear.
- **Accessibility:** small text clears 4.5:1 in both themes, autopilot respects reduced motion, the palette is a native `<dialog>` with an ARIA combobox.
- **Not built, on purpose:** accounts, a database, a real LLM, connecting your own Linear or Slack (that needs OAuth and a backend). Running cost: $0.

</details>

Design and code by Evelyn R., December 2026.
