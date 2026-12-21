"""Build a self-contained, temporary T3 canvas from selected local files."""
import argparse
import hashlib
import json
from pathlib import Path

def render(board, output):
    canvas = (Path(__file__).parent / "static/canvas.js").read_text()
    # A shared preview needs only the latest visible version, never history or prompts.
    public = {key: board[key] for key in ("id","name","marks") if key in board}
    public["artifacts"] = [
        dict(id=a["id"], title=a["title"], kind=a["kind"], layout=a.get("layout"),
             versions=[dict(id=a["versions"][-1]["id"],content=a["versions"][-1]["content"])])
        for a in board["artifacts"] if a.get("versions")
    ]
    scope = board.get("scope", "export:" + str(board["id"]))
    public["viewScope"] = hashlib.sha256(scope.encode()).hexdigest()
    payload = json.dumps(public, ensure_ascii=False).replace("<", r"\u003c")
    output.write_text("""<!doctype html><html lang="ru"><meta charset="utf-8">
<style>[hidden]{display:none!important}#board{height:510px;border-radius:var(--radius);--bg-ivory:#f6f2ea;--ink:#1f1d1a;color-scheme:light}
dialog{background:var(--card);color:var(--foreground);width:90%;border:1px solid var(--border);border-radius:var(--radius)}
dialog iframe{width:100%;height:405px;border:none;background:white}dialog button{float:right;margin-bottom:8px}pre{white-space:pre-wrap;padding:16px}
@media(max-width:480px){#board{height:450px}dialog iframe{height:350px}}
@media(min-width:760px){#board{height:clamp(710px,72vw,1000px)}dialog iframe{height:clamp(600px,62vw,880px)}}
</style>
<div id="board"></div>
<div style="display:flex;align-items:center;gap:12px;padding-top:6px;font-size:12px">
<label style="cursor:pointer;border:1px solid var(--border);border-radius:var(--radius);padding:5px 9px">＋ Скриншот<input hidden multiple type="file" accept="image/png,image/jpeg,image/webp"></label>
<span id="status" role="status">Изменения остаются в этом окне</span></div><dialog><button>Закрыть</button><section></section></dialog>
<script>""" + canvas + "\nconst project=" + payload + r""";
const dialog=document.querySelector('dialog');
dialog.querySelector('button').onclick=()=>dialog.close();
dialog.onclose=()=>dialog.querySelector('section').replaceChildren();
function preview(a){
  const source=a.versions[a.versions.length-1].content;
  if(!['html','svg','htm'].includes(a.kind)){
    const pre=document.createElement('pre');pre.textContent=source;return pre;
  }
  const f=document.createElement('iframe');
  f.setAttribute('sandbox','allow-scripts');
  f.title=a.title;
  f.srcdoc=`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'">`+source;
  return f;
}
const board=window.StudioCanvas(document.getElementById('board'),{
  viewScope: project.viewScope,
  preview,
  save(pid,id,box){project.artifacts.find(a=>a.id===Number(id)).layout={...box}},
  saveMarks(pid,marks){project.marks=marks},
  open(id){
    dialog.querySelector('section').replaceChildren(preview(project.artifacts.find(a=>a.id===Number(id))));
    dialog.showModal();
  }
});
board.update(project);
const picker=document.querySelector('input[type=file]');
const root=document.getElementById('board');
async function importShots(files){
  for(const file of Array.from(files)){
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8388608){
      document.getElementById('status').textContent='Нужен PNG, JPEG или WebP до 8 МБ';
      continue;
    }
    const reader=new FileReader();
    reader.onload=()=>{
      const id=project.artifacts.reduce((n,a)=>Math.max(n,a.id),0)+1;
      const content='<style>html,body{height:100%;margin:0}img{width:100%;height:100%;object-fit:contain}</style><img src="'+reader.result+'">';
      project.artifacts.push({id,title:file.name||'Скриншот',kind:'html',versions:[{id,content}]});
      board.update(project,id);
    };
    reader.readAsDataURL(file);
  }
  picker.value='';
}
picker.onchange=()=>importShots(picker.files);
root.ondragover=e=>e.preventDefault();
root.ondrop=e=>{e.preventDefault();importShots(e.dataTransfer.files)};
document.addEventListener('paste',e=>{
  if(e.clipboardData?.files.length&&!e.target.closest('input,textarea,[contenteditable]')){
    e.preventDefault();importShots(e.clipboardData.files);
  }
});
</script></html>""")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("files", nargs="+", type=Path)
    parser.add_argument("-o", required=True, type=Path)
    args = parser.parse_args()
    items = []
    for i, path in enumerate(args.files, 1):
        items.append(dict(id=i, title=path.stem, kind=path.suffix[1:],
                          versions=[dict(id=i, content=path.read_text())]))
    render(dict(id=1,name="Мастерская",artifacts=items,scope=json.dumps([str(p.resolve()) for p in args.files])),args.o)
