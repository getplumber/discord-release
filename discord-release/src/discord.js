import { setTimeout as delay } from 'node:timers/promises';

const WEBHOOK_URL = /^https:\/\/discord\.com\/api\/webhooks\/\d+\/[\w-]+$/;
const TIMEOUT_MS = 30_000;
const MAX_RETRIES = 3;
const MAX_WAIT_SECONDS = 60;
const DEFAULT_WAIT_SECONDS = 5;
const CHECK_CHANNEL = 'The message may have been posted: check the channel before you run the job again.';

export async function postMessage(webhookUrl, payload, { fetch = globalThis.fetch, sleep = delay } = {}) {
  if (!WEBHOOK_URL.test(webhookUrl)) throw new Error('webhook-url is not a Discord webhook URL');

  for (let retries = 0; ; retries++) {
    const { status, body, headers } = await send(fetch, webhookUrl, payload);
    if (status >= 200 && status < 300) return JSON.parse(body);

    const wait = status === 429 ? waitSeconds(body, headers) : Infinity;
    if (retries === MAX_RETRIES || wait > MAX_WAIT_SECONDS) {
      const advice = status >= 500 ? ` ${CHECK_CHANNEL}` : '';
      throw new Error(`Discord answered ${status}: ${body}${advice}`);
    }
    await sleep(wait * 1000);
  }
}

async function send(fetch, webhookUrl, payload) {
  try {
    const response = await fetch(`${webhookUrl}?wait=true&with_components=true`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return { status: response.status, body: await response.text(), headers: response.headers };
  } catch (error) {
    throw new Error(`No answer from Discord (${error.cause?.code ?? error.name}). ${CHECK_CHANNEL}`);
  }
}

function waitSeconds(body, headers) {
  return Number(parseJson(body)?.retry_after ?? headers.get('Retry-After')) || DEFAULT_WAIT_SECONDS;
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
