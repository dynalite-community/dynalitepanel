# dynalitepanel

The configuration panel for the [Dynalite integration](https://www.home-assistant.io/integrations/dynalite/)
in Home Assistant. It appears in the sidebar as "Dynalite" for admin users and
edits the integration's areas, presets, channels, templates and global
settings. Home Assistant installs it from PyPI as
[`dynalite-panel`](https://pypi.org/project/dynalite-panel/); you don't need
to install it yourself.

It's built against a pinned copy of the Home Assistant frontend (the
`homeassistant-frontend` submodule) and uses its components.

## Development

You need Node 24 (see `.nvmrc`), pnpm (`corepack enable pnpm`) and Python 3.10 or
later.

```sh
git clone --recurse-submodules https://github.com/dynalite-community/dynalitepanel.git
cd dynalitepanel
nvm use
script/bootstrap        # installs the JavaScript dependencies
```

Checks (CI runs the same ones on every pull request):

```sh
pnpm exec gulp gen-icons-json gen-translations-metadata   # once, for tsc
pnpm run lint           # ESLint, Prettier, TypeScript and lit-analyzer
```

Build the panel into `dynalite_panel/`, then the Python package into `dist/`:

```sh
script/build
python -m build
```

The Python checks need a build first, for the generated `constants.py`:

```sh
pip install ruff mypy
ruff check src dynalite_panel && ruff format --check src dynalite_panel
mypy dynalite_panel
```

To try a build, install the wheel into Home Assistant's Python environment
(or point the integration's `manifest.json` requirement at it) and restart
Home Assistant. `script/develop` rebuilds on every change instead, for use
with a development install of Home Assistant.

See [RELEASING.md](RELEASING.md) for publishing a release.

## Licence

Apache License 2.0, see [LICENSE](LICENSE).
