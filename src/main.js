import { postMessage } from './discord.js';
import { buildPayload } from './payload.js';

export async function run(core, post = postMessage) {
  const webhookUrl = core.getInput('webhook-url');
  if (webhookUrl) core.setSecret(webhookUrl);

  const payload = buildPayload({
    version: core.getInput('version', { required: true }),
    notes: core.getInput('notes', { required: true }),
    repository: core.getInput('repository', { required: true }),
    roleId: core.getInput('role-id'),
    dockerImage: core.getInput('docker-image'),
  });
  core.info(JSON.stringify(payload, null, 2));

  if (!webhookUrl) {
    core.notice('webhook-url is empty: no announcement');
    return;
  }

  const message = await post(webhookUrl, payload);
  core.info(`Posted message ${message.id} in channel ${message.channel_id}`);
  core.setOutput('message-id', message.id);
}
