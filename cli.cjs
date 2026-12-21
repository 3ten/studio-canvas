#!/usr/bin/env node
'use strict';
const fs = require('node:fs/promises');
const {join, resolve} = require('node:path');
const {homedir} = require('node:os');
const {createHash, randomUUID} = require('node:crypto');
const {spawn} = require('node:child_process');
const {version} = require('./package.json');
const checksums = require('./checksums.json');
const exe = process.platform === 'win32' ? '.exe' : '';
const name = 'studio-canvas-' + process.platform + '-' + (process.arch === 'x64' ? 'amd64' : process.arch) + exe;
const dir = join(homedir(), '.studio-canvas', 'bin', version);
const binary = join(dir, 'studio-canvas' + exe);
const hash = data => createHash('sha256').update(data).digest('hex');

async function install() {
  const expected = checksums[name];
  if (!expected) throw Error('Unsupported platform: ' + name);
  try {
    if (hash(await fs.readFile(binary)) === expected) return;
  } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const url = 'https://github.com/3ten/studio-canvas/releases/download/v' + version + '/' + name;
  console.error('Downloading ' + name + ' v' + version);
  const response = await fetch(url, {signal: AbortSignal.timeout(180000)});
  if (!response.ok) throw Error('GitHub returned ' + response.status + ' for ' + url);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (hash(bytes) !== expected) throw Error('SHA-256 mismatch. Installation stopped.');
  await fs.mkdir(dir, {recursive:true, mode:0o700});
  const tmp = binary + '.' + randomUUID();
  await fs.writeFile(tmp, bytes, {mode:0o755, flag:'wx'});
  try { await fs.rename(tmp, binary); }
  finally { await fs.rm(tmp, {force:true}); }
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === '--help') {
    console.log('studio-canvas [init | serve | mcp ENVIRONMENT PROJECT NAME ROOT | --version]');
    return;
  }
  await install();
  if (args[0] === 'init') {
    console.log('Studio Canvas ' + version + ' installed: ' + binary);
    console.log('Start: ' + JSON.stringify(binary) + ' serve');
    console.log('T3 Code: register studio_canvas with t3_mcp_server_update for the current projectId. Replace placeholders with actual T3 project values:');
    console.log(JSON.stringify({command:binary,args:['mcp','ENVIRONMENT_ID','PROJECT_ID','PROJECT_NAME',resolve('.')]}));
    return;
  }
  const child = spawn(binary,args,{stdio:'inherit'});
  for (const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>child.kill(signal));
  child.on('error',err=>{console.error(err.message); process.exitCode=1;});
  child.on('exit',(code,signal)=>{process.exitCode=code ?? (signal === 'SIGINT' ? 130 : 1);});
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
