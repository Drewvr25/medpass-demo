// Build only the static presentation. No backend or patient storage.
const fs = require('node:fs');
const postcss = require('postcss');
const tailwind = require('tailwindcss');

async function build() {
  const pages = ['index.html', 'calma-clinic.html', 'calma-client.html'];
  const styles = await postcss([tailwind({
    content: pages.slice(1).map(p => './' + p).concat('./calmaIcons.js'),
    theme: {extend: {boxShadow: {xs:'0 1px 2px rgb(0 0 0 / .05)'}}},
  })]).process('@tailwind base; @tailwind components; @tailwind utilities;', {from:undefined});
  fs.rmSync('dist', {recursive:true, force:true});
  fs.mkdirSync('dist');
  for (const p of [...pages,'calmaIcons.js','styles.css','demo.js','heroCollage.js','qrSvg.js','assets']) {
    fs.cpSync(p, 'dist/'+p, {recursive:true});
  }
  fs.writeFileSync('dist/workflow.css',styles.css);
  if (process.argv.includes('--refresh-css')) fs.writeFileSync('workflow.css', styles.css);
  fs.writeFileSync('dist/robots.txt','User-agent: *\nDisallow: /\n');
  console.log('Compiled static demo, including '+styles.css.length+' CSS characters.');
}
build().catch(error => { console.error(error); process.exitCode=1; });
