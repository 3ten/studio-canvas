const assert = require('node:assert/strict');
const {editJSON,editTOML}=require('./setup.cjs');
const spec={command:'/tmp/.studio-canvas/bin/2.0.0/studio-canvas',args:['mcp']};
for(const [name,group] of [['vscode','servers'],['cursor','mcpServers'],['opencode','mcp']]){
  const raw='{// keep\n"'+group+'":{"other":{"command":"node"},}}';
  const after=editJSON(raw,name,group,spec,false);
  assert.match(after,/keep/);
  assert.equal(after,editJSON(after,name,group,spec,false));
  const parsed=require('jsonc-parser').parse(editJSON(after,name,group,spec,true));
  assert.deepEqual(parsed[group],{other:{command:'node'}});
}
assert.throws(()=>editJSON('{bad','cursor','mcpServers',spec,false));
assert.throws(()=>editJSON('{"mcpServers":{"studio_canvas":{"command":"custom"}}}','cursor','mcpServers',spec,false));
const toml='[features]\nenabled = true\n';
const installed=editTOML(toml,spec,false);
assert.equal(installed,editTOML(installed,spec,false));
assert.equal(editTOML(installed,spec,true),toml);
