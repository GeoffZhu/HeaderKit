# HeaderKit Agent Guide

This repo is being prepared as a browser extension project built with WXT, React, and TypeScript.

## Project conventions

- Use WXT entrypoints under `entrypoints/` for extension surfaces.
- Keep popup UI code in `entrypoints/popup/`.
- Keep background logic in `entrypoints/background.ts`.
- Prefer TypeScript for all extension code.
- Use `npm run dev` for local extension development and `npm run build` before packaging.

## Agent skills

### Domain docs

This repo uses a single-context domain-doc layout with `CONTEXT.md` and `docs/adr/` at the repo root when they exist. See `docs/agents/domain.md`.
