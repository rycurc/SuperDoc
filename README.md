# Agent Turbo Template

Starter Turborepo for building multi-package AI agents. It ships with:
- `apps/_template` Next.js app wired for TRPC + InstantDB
- `packages/instantdb` schema helpers
- `packages/logger` logging utilities
- Shared TypeScript + Vitest config packages

## Getting Started

1. Install dependencies: `bun install`
2. Copy the app template: `turbo gen repo-app --args my-agent apps/_template`
3. Run the dev server: `bun run dev --filter=my-agent`

## Environment

Create a `.env.local` at the repository root for app-level secrets and
`packages/instantdb/db/.env` for InstantDB credentials. See the
corresponding `.env.example` for the required keys.

## Tooling

- `bun run lint` / `typecheck` enforce Biome + TypeScript
- `bun run test` executes Vitest where available
- `lefthook` is configured for pre-commit and pre-push checks

Feel free to customize the `apps/_template` golden app and add new packages via
`turbo gen`.
