# Plumber actions

GitHub Actions shared by the Plumber repositories.

| Action | What it does |
|---|---|
| [`discord-release`](discord-release) | Posts the notes of a release to a Discord channel |

## Use an action

Each action is a folder. Name the folder and an exact version:

```yaml
- uses: getplumber/actions/discord-release@v1.0.0
```

A version covers the whole repository, so all actions share the same number. There is no moving `v1` tag.

## Develop

You need the Node.js version in `.node-version`.

```sh
npm ci
npm test
npm run build
```

GitHub runs `dist/index.js`, not `src/`. Run `npm run build` after each change and commit `dist/`. CI fails when it is out of date, which includes dependency updates from Dependabot.

To add an action:

1. Create a folder with `action.yml`, `README.md`, `src/index.js` and `test/`.
2. Add the folder name to the list in `rollup.config.js`.
3. Add a job that runs it in `.github/workflows/ci.yml`.
4. Add it to the table above.
