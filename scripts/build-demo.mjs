import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {build} from 'esbuild';
const assetCache=new Map();
async function inlineAssets(text){
  const urls=[...new Set(text.match(/\/(?:assets\/[a-z0-9-]+\.webp|fonts\/[a-z0-9-]+\.woff)/g)??[])];
  for(const url of urls){
    if(!assetCache.has(url))assetCache.set(url,(url.endsWith('.woff')?'data:font/woff;base64,':'data:image/webp;base64,')+(await readFile('public'+url)).toString('base64'));
    text=text.replaceAll(url,assetCache.get(url));
  }
  return text;
}
const css=await inlineAssets(await readFile('public/style.css','utf8'));
const source=(await readFile('public/app.js','utf8')).replace('const DEMO=false;','const DEMO=true;');
const bundled=await build({stdin:{contents:source,resolveDir:resolve('public'),sourcefile:'app.js'},bundle:true,write:false,format:'iife',target:'es2022',legalComments:'none'});
const code=(await inlineAssets(bundled.outputFiles[0].text)).replace(/<\/script/gi,'<\\/script');
const html=(await readFile('public/index.html','utf8'))
 .replace('<link rel="stylesheet" href="/style.css">',`<style>${css}</style>`)
 .replace('<script type="module" src="/app.js"></script>','')
 .replace('</body>',`<script>\n${code}\n</script></body>`);
await writeFile(process.argv[2]||'srub-demo.html',html);
