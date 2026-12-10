const MAX_DESCRIPTION = 4096;
const CUT_NOTICE = '\n\n_The notes are cut here: the full list is in the changelog._';
const BLUE = 3447003;
const ACTION_ROW = 1;
const BUTTON = 2;
const LINK_STYLE = 5;

const FORMATS = {
  version: /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/,
  repository: /^[\w.-]+\/[\w.-]+$/,
  'role-id': /^\d*$/,
  'docker-image': /^([a-z0-9._-]+\/[a-z0-9._-]+)?$/,
};

export function buildPayload({ version, notes, repository, roleId = '', dockerImage = '', now = new Date() }) {
  check({ version, repository, 'role-id': roleId, 'docker-image': dockerImage });

  const tag = `v${version}`;
  const repositoryUrl = `https://github.com/${repository}`;
  const releaseUrl = `${repositoryUrl}/releases/tag/${tag}`;

  const buttons = [linkButton('Changelog', compareUrl(notes, repositoryUrl) ?? releaseUrl)];
  if (dockerImage) {
    buttons.push(linkButton('Docker Hub', `https://hub.docker.com/r/${dockerImage}/tags?name=${version}`));
  }

  return {
    ...(roleId && { content: `<@&${roleId}> ${tag}` }),
    allowed_mentions: { parse: [], roles: roleId ? [roleId] : [] },
    embeds: [
      {
        title: tag,
        url: releaseUrl,
        description: cut(formatNotes(notes)),
        color: BLUE,
        footer: { text: repository },
        timestamp: now.toISOString(),
      },
    ],
    components: [{ type: ACTION_ROW, components: buttons }],
  };
}

function check(inputs) {
  for (const [name, value] of Object.entries(inputs)) {
    if (!FORMATS[name].test(value)) throw new Error(`invalid ${name}: '${value}'`);
  }
}

function linkButton(label, url) {
  return { type: BUTTON, style: LINK_STYLE, label, url };
}

function compareUrl(notes, repositoryUrl) {
  const url = notes.match(/^## \[[^\]]*\]\(([^)\s]+)\)/m)?.[1];
  return url?.startsWith(`${repositoryUrl}/compare/`) ? url : undefined;
}

function formatNotes(notes) {
  return notes
    .split(/\r?\n/)
    .filter((line) => !line.startsWith('## '))
    .map((line) => line.trimEnd().replace(/^\* /, '- '))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function cut(text) {
  if (text.length <= MAX_DESCRIPTION) return text;
  const room = MAX_DESCRIPTION - CUT_NOTICE.length;
  const end = text.lastIndexOf('\n', room);
  return `${text.slice(0, Math.max(end, 0)).trimEnd()}${CUT_NOTICE}`.trim();
}
