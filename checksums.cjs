const fs = require('node:fs');
const {createHash} = require('node:crypto');
const sums = {};
for (const os of ['darwin','linux','windows']) {
  for (const arch of ['amd64','arm64']) {
    const name = 'studio-canvas-' + os + '-' + arch + (os==='windows'?'.exe':'');
    sums[name] = createHash('sha256').update(fs.readFileSync('releases/'+name)).digest('hex');
  }
}
fs.writeFileSync('checksums.json',JSON.stringify(sums,null,2)+'\n');
