import * as core from '@actions/core';

import { run } from './main.js';

try {
  await run(core);
} catch (error) {
  core.setFailed(error.message);
}
