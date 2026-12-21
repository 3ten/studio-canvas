'use strict';
const fs = require('node:fs/promises');
const {join, dirname, resolve, delimiter} = require('node:path');
const {homedir} = require('node:os');
const {randomUUID} = require('node:crypto');
const jsonc = require('jsonc-parser');
const exists = file => fs.stat(file).then(()=>true,()=>false);
const key = 'studio_canvas';

function editJSON(raw, name, section, spec, remove) {
  const input = raw.trim() ? raw : '{}';
  const errors = [];
  const doc = jsonc.parse(input, errors, {allowTrailingComma:true});
  if (errors.length || !doc || typeof doc !== 'object' || Array.isArray(doc))
    throw Error('Invalid configuration, left unchanged');
  const group = doc[section];
  if (group !== undefined && (!group || typeof group !== 'object' || Array.isArray(group)))
    throw Error('Expected a server map, left unchanged');
  const old = group?.[key];
  if (old && !String(Array.isArray(old.command)?old.command[0]:old.command).includes('.studio-canvas'))
    throw Error('Existing studio_canvas is not managed by this installer');
  if (remove && !old) return raw;
  const entry = name === 'opencode' ? {type:'local',command:[spec.command,...spec.args],enabled:true}
    : name === 'vscode' ? {type:'stdio',...spec} : spec;
  if (!remove && JSON.stringify(old)===JSON.stringify(entry)) return raw;
  const edits = jsonc.modify(input,[section,key],remove?undefined:entry,
    {formattingOptions:{insertSpaces:true,tabSize:2,eol:input.includes('\r\n')?'\r\n':'\n'}});
  const result = jsonc.applyEdits(input,edits);
  const updated = jsonc.parse(result,errors,{allowTrailingComma:true});
  if(errors.length || JSON.stringify(updated[section]?.[key])!==JSON.stringify(remove?undefined:entry))
    throw Error('Could not validate edit');
  return result;
}

function editTOML(raw,spec,remove) {
  const marker = /# BEGIN studio-canvas\r?\n[\s\S]*?# END studio-canvas\r?\n?/;
  const base = raw.replace(marker,'');
  if (/^\s*\[\s*mcp_servers\s*\.\s*["']?studio_canvas["']?\s*\]/m.test(base))
    throw Error('Existing studio_canvas is not managed by this installer');
  if(remove)return base;
  return base+(base && !base.endsWith('\n')?'\n':'')+'# BEGIN studio-canvas\n[mcp_servers.studio_canvas]\ncommand = '+JSON.stringify(spec.command)+'\nargs = '+JSON.stringify(spec.args)+'\n# END studio-canvas\n';
}

async function update(file,edit,dry) {
  const stat=await fs.lstat(file).catch(e=>{if(e.code!=='ENOENT')throw e});
  if(stat && !stat.isFile())throw Error('Not a regular file');
  const raw=stat?await fs.readFile(file,'utf8'):'';
  const next=edit(raw);
  if(raw===next)return 'unchanged';
  if(dry)return 'would change';
  await fs.mkdir(dirname(file),{recursive:true,mode:0o700});
  const tmp=file+'.'+randomUUID();
  await fs.writeFile(tmp,next,{flag:'wx',mode:0o600});
  try {
    if(stat){
      if(await fs.readFile(file,'utf8')!==raw)throw Error('Config changed during installation');
      const backup=join(homedir(),'.studio-canvas','backups');
      await fs.mkdir(backup,{recursive:true,mode:0o700});
      const path=join(backup,randomUUID()+'.json');
      await fs.writeFile(path,JSON.stringify({file,raw}),{flag:'wx',mode:0o600});
    } else if(await exists(file))throw Error('Config appeared during installation');
    await fs.rename(tmp,file);
  } finally {await fs.rm(tmp,{force:true})}
  return 'updated';
}

async function setup(binary,args) {
  const home=homedir(), local=join(home,'.studio-canvas');
  const config=process.env.XDG_CONFIG_HOME||join(home,'.config');
  const apps=process.platform==='darwin'?join(home,'Library','Application Support'):
    process.platform==='win32'?process.env.APPDATA:config;
  const code=join(apps,'Code','User');
  const op=join(config,'opencode');
  const codex=process.env.CODEX_HOME||join(home,'.codex');
  const paths={
    claude:[join(home,'.claude.json'),join(home,'.claude')],
    desktop:[join(apps,'Claude','claude_desktop_config.json'),join(apps,'Claude')],
    codex:[join(codex,'config.toml'),codex],
    cursor:[join(home,'.cursor','mcp.json'),join(home,'.cursor')],
    vscode:[join(code,'mcp.json'),code,'servers'],
    antigravity:[join(home,'.gemini','config','mcp_config.json'),join(home,'.gemini','config')],
    gemini:[join(home,'.gemini','settings.json'),join(home,'.gemini','settings.json')],
    windsurf:[join(home,'.codeium','windsurf','mcp_config.json'),join(home,'.codeium','windsurf')],
    opencode:[join(op,await exists(join(op,'opencode.jsonc'))?'opencode.jsonc':'opencode.json'),op,'mcp']
  };
  const remove=args[0]==='uninstall', dry=args.includes('--dry-run');
  const clients=args.find(a=>a.startsWith('--clients='))?.slice(10).split(',');
  const root=args.find(a=>a.startsWith('--root='))?.slice(7);
  if(root && !(await fs.stat(resolve(root))).isDirectory())throw Error('Invalid project directory');
  const names=clients||Object.keys(paths);
  for(const name of names)if(!Object.hasOwn(paths,name))throw Error('Unknown client '+name);
  let count=0;
  for(const name of names){
    const [file,signal,section='mcpServers']=paths[name];
    const cli=(process.env.PATH||'').split(delimiter).some(d=>require('node:fs').existsSync(join(d,name+(process.platform==='win32'?'.cmd':''))));
    if(!clients && !cli && !await exists(signal) && !await exists(file))continue;
    const project=root?resolve(root):name==='desktop'?process.cwd():name==='vscode'?'${workspaceFolder}':null;
    const spec={command:binary,args:project?['mcp','--root',project]:['mcp']};
    try {
      const result=await update(file,raw=>name==='codex'?editTOML(raw,spec,remove):editJSON(raw,name,section,spec,remove),dry);
      console.log(name+': '+result);count++;
    } catch(e){process.exitCode=1;console.error(name+': '+e.message)}
  }
  if(!dry&&!remove){
    await fs.mkdir(local,{recursive:true,mode:0o700});
    await fs.copyFile(join(__dirname,'SKILL.md'),join(local,'SKILL.md'));
  }
  if(!remove){
    console.log('MCP stdio: '+JSON.stringify({command:binary,args:['mcp']}));
    if(!count)console.log('No supported client detected. Use --clients=codex,cursor or register the stdio command manually.');
    console.log('Restart configured clients. For T3 Code ask its agent to register studio_canvas with t3_mcp_server_update using the printed command and args ["mcp",environmentId,projectId,projectName,workspaceRoot].');
  }
}
module.exports={setup,editJSON,editTOML};
