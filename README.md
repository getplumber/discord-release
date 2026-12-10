# discord-release

Posts the notes of a release to a Discord channel, through a channel webhook. The message has the version as a link to the GitHub Release, the notes, and link buttons to the changelog and, if you use it, to the Docker Hub tag.

```yaml
- uses: getplumber/discord-release@v1.0.0
  with:
    version: 1.2.3
    notes: ${{ needs.release.outputs.notes }}
    webhook-url: ${{ secrets.DISCORD_RELEASE_WEBHOOK_URL }}
    role-id: ${{ vars.DISCORD_RELEASE_ROLE_ID }}
    docker-image: getplumber/plumber
```

## Inputs

| Input | Required | Description |
|---|---|---|
| `version` | yes | Released version, without a leading `v` |
| `notes` | yes | Release notes in Markdown, as semantic-release writes them in `CHANGELOG.md` |
| `webhook-url` | no | Discord webhook URL, from a secret. Empty, the action skips with a notice, so a fork can run the workflow |
| `role-id` | no | Discord role to ping. Empty, nobody is pinged |
| `repository` | no | Released repository, as `owner/name`. Default: the current repository |
| `docker-image` | no | Docker Hub image, as `owner/name`. Empty, there is no Docker Hub button |

The output `message-id` is the id of the Discord message. It is empty when the action skipped.

## Set up Discord

1. In the channel settings, open *Integrations*, *Webhooks*, *New Webhook*.
2. Give it the name and avatar that the messages should show.
3. Copy its URL into a secret: `gh secret set DISCORD_RELEASE_WEBHOOK_URL`. Anyone who has this URL can post in the channel.
4. To ping a role, turn on developer mode in Discord, copy the role id from the server settings, then run `gh variable set DISCORD_RELEASE_ROLE_ID`. The role id is not a secret.

## Behavior

- Text in the notes cannot ping anyone. Only `role-id` is allowed to.
- Notes longer than the 4096 characters that Discord accepts are cut at the end of a line, and the message says so.
- The changelog button opens the compare link in the `## [1.2.3](...)` heading of the notes. Without one for this repository, it opens the GitHub Release.
- When Discord limits the rate, the action waits as long as Discord asks, up to a minute, and tries again up to three times.
- It never tries again after a timeout, a network error or a 5xx answer, because the message may already be in the channel. Check the channel before you run the job again.

## Try it

Post a real message to a test webhook from your machine:

```sh
npm run build
env "INPUT_VERSION=1.2.3" "INPUT_NOTES=* one change" "INPUT_REPOSITORY=getplumber/plumber" \
  "INPUT_DOCKER-IMAGE=getplumber/plumber" "INPUT_WEBHOOK-URL=$WEBHOOK_URL" \
  node dist/index.js
```

## Develop

You need the Node.js version in `.node-version`.

```sh
npm ci
npm test
npm run build
```

GitHub runs `dist/index.js`, not `src/`. Run `npm run build` after each change and commit `dist/`. CI fails when it is out of date, which includes dependency updates from Dependabot.

Releases use exact version tags. There is no moving `v1` tag.
