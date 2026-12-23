# Releasing dynalite-panel

Releases go to [PyPI](https://pypi.org/project/dynalite-panel/) from GitHub
Actions, using PyPI trusted publishing: no API token is stored anywhere.
Publishing a GitHub release whose tag is `vX.Y.Z` builds the panel and the
Python package and uploads them.

Home Assistant pins an exact version of `dynalite-panel`, so a release only
reaches users once someone bumps that pin in Home Assistant core.

## One-time setup

- A GitHub environment named `pypi` in this repository, limited to tags
  matching `v*`.
- A trusted publisher on the PyPI project: owner `dynalite-community`,
  repository `dynalitepanel`, workflow `release.yml`, environment `pypi`.

## Steps

1. **Start from a green `main`.** Check that the latest CI run passed:

   ```sh
   git switch main && git pull
   gh run list --branch main --limit 1
   ```

2. **Bump the version** in `pyproject.toml`, commit it and push (or merge
   it as a pull request).

3. **Publish a GitHub release** for a new tag `v` plus the version, for
   example `v0.0.5`, on the commit from step 2:

   ```sh
   gh release create v0.0.5 --target main --generate-notes
   ```

   The Release workflow checks that the tag matches the version, builds,
   publishes to PyPI with an attestation of which workflow built the files, and
   attaches the wheel and sdist to the release.

4. **Check the upload**: `pip install dynalite-panel==0.0.5` in a clean
   environment, and look for `dynalite_panel/entrypoint-*.js` in the
   installed package.
