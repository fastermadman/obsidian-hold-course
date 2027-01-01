import path from 'node:path';
const here = import.meta.dirname;

export const config = {
  runner: 'local',
  specs: ['./specs/*.e2e.mjs'],
  maxInstances: 1,
  capabilities: [{
    browserName: 'obsidian',
    browserVersion: 'latest',
    'wdio:obsidianOptions': {
      installerVersion: 'latest',
      plugins: [path.resolve(here, '..')],
      vault: 'vault',
    },
    // Root (cloud containers) cannot use Chromium's sandbox.
    'goog:chromeOptions': { args: process.getuid?.() === 0 ? ['--no-sandbox'] : [] },
  }],
  services: ['obsidian'],
  reporters: ['spec'],
  framework: 'mocha',
  mochaOpts: { timeout: 60000 },
  cacheDir: path.resolve(here, '.obsidian-cache'),
  logLevel: 'warn',
};
