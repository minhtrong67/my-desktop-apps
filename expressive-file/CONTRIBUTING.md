# Contributing to Expressive File

Thank you for helping. Expressive File is free and open source (MIT), and every contribution is welcome.

## Ways to help

- **Report a bug** or **suggest a feature** on the author's [GitHub profile](https://github.com/minhtrong67). A screenshot and your Windows version help a lot.
- **Translate**: strings live in `src/lib/i18n` (`en.*.ts`, `vi.*.ts`). Add a language by copying one of them.
- **Send a pull request**: fixes, small improvements and new features.

## Set up

```bash
pnpm install
pnpm dev        # runs the desktop app
pnpm web:dev    # UI only, in a browser, with a demo file system
```

Needs Node.js 20+, pnpm, Rust and the Tauri prerequisites for Windows.

## Before you open a pull request

```bash
pnpm exec tsc --noEmit   # types
pnpm unused              # unused files, exports, dependencies
pnpm clean               # no build output or junk in the commit
```

- Keep changes focused: one fix or feature per pull request.
- Match the existing style (TypeScript strict, Tailwind classes, Rust with `cargo fmt`).
- New text goes through `t('key')` with English and Vietnamese strings.
- Colours come from the theme tokens in `src/index.css`, never hard-coded, so light, dark, Material You colours and the frosted glass effect keep working.
- Describe what changed and how you tested it.

## Code of conduct

Be kind and constructive. Disagree with ideas, not with people.
