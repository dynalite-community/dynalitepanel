# Notes for contributors and AI agents

The Dynalite configuration panel for Home Assistant: a Lit/TypeScript frontend built against the
`homeassistant-frontend` submodule, shipped as the `dynalite-panel` Python package.

## Plans
- Panel roadmap: #4. Overall order of work: dynalite-community/python-dynalite-devices#21.

## Merging
- Open the PR and wait 24 hours. If no maintainer objects, merge. This applies to everything
  that isn't urgent, fixes included. A PR with at least one maintainer approval and no requested
  changes can merge without waiting. Only an urgent fix (something broken for users now) can
  merge as soon as CI passes; say why in the PR.
- Merge with **squash and merge**. The PR title becomes the commit message, so make it a clear
  sentence.

## Rules
- Keep area, template and other settings the panel doesn't edit when it saves (#8). A setting
  added in the library or core must survive a save from the released panel, or the panel release
  has to ship first.
- Home Assistant core pins an exact `dynalite-panel` version, so a release reaches users only
  through a core PR that bumps the pin (a standalone bump PR). A panel feature that needs new core
  settings is not usable until core supports them.

## Checks (run before pushing; CI runs the same)
- Setup, lint, build and Python checks: "Development" in `README.md`. In short: Node from
  `.nvmrc` (`nvm use`), pnpm via `corepack enable pnpm`, submodule checked out, then
  `pnpm run lint`, `pnpm exec gulp build-dynalite`, ruff + `mypy dynalite_panel` (after a build,
  for the generated `constants.py`), and `python -m build`.
- `tsc` needs `pnpm exec gulp gen-icons-json gen-translations-metadata` once first.

## Releases
- `RELEASING.md`. Version lives in `pyproject.toml` only. A GitHub release tagged `v<version>`
  runs `release.yml` (PyPI trusted publishing). Never upload by hand.
