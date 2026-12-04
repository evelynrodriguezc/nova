# Nova

AI workspace for managing projects and tasks. Live at [nova.evelynr.dev](https://nova.evelynr.dev).

## Stack

- React 19
- Vite 8
- Tailwind CSS v4
- pnpm

## Run locally

```bash
cd nova
pnpm install
pnpm dev
```

## Scripts

```bash
pnpm build     # production build to nova/dist
pnpm preview   # serve the production build
pnpm lint      # eslint
```

## Project layout

```
nova/
  src/
    components/layout/    Navbar, Footer
    components/sections/  Hero, Dashboard, AIInsights, WorkflowAutomation, TeamActivity
    components/ui/        Button, Card, Badge, StatCard
    ThemeContext.jsx      light/dark theme
```
