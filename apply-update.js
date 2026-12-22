// Patches your existing files, so earlier fixes stay.
const fs = require('fs');
const edit = (file, fn) => { const a = fs.readFileSync(file, 'utf8'); fs.copyFileSync(file, file + '.bak'); fs.writeFileSync(file, fn(a)); console.log('OK', file); };

edit('server/src/app.js', (s) => s.includes("permanent==='1'") ? s : s.replace(
  /(staff\.delete\('\/frames\/:id'[\s\S]*?)(f\.isActive=false;)/,
  "$1if(req.query.permanent==='1'){await f.deleteOne();return ok(res,{id:req.params.id})}$2"));

edit('server/private/console.html', (s) => s.includes('permanent=1') ? s : s + `
<script>
const baseTable=table;
table=(title,rows)=>{if(title==='Products')rows.forEach(([,actions],i)=>actions.push(['Delete',async()=>{const f=data.frames[i];if(confirm('Delete '+f.name+' permanently?')){await call('/frames/'+f._id+'?permanent=1','DELETE');load()}}]));baseTable(title,rows)};
</script>
`);
