const fs=require('node:fs');
const path=require('node:path');
const at=x=>fs.readFileSync(path.join(__dirname,x),'utf8');
const source=at('page.html')
 .replace('/*STYLE*/',()=>at('style.css'))
 .replace('/*CORE*/',()=>at('core.cjs'))
 .replace('/*APP*/',()=>at('app.js'));
fs.writeFileSync(path.join(__dirname,'index.html'),source);
console.log('Built index.html (standalone offline browser entry point)');
