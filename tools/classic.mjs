// Turns the module script in dist/index.html into a plain one at the end of the page.
// Some viewers (file previews, older web views) skip module scripts, which leaves the menu showing and nothing behind it.
import {readFileSync, writeFileSync} from 'node:fs';
const f = 'dist/index.html';
let s = readFileSync(f, 'utf8');
const tag = /<script type="module"[^>]*>/.exec(s);
if (!tag) throw new Error('no module script found');
const a = tag.index,
  b = s.indexOf('</script>', a),
  code = s.slice(a + tag[0].length, b).trim();
if (/^\s*(import|export)[\s{*]/m.test(code) || code.includes('import.meta')) throw new Error('module-only code left in the build');
if (code.includes('<!--')) throw new Error('code holds an HTML comment, which plain scripts treat specially');
s = s.slice(0, a) + s.slice(b + 9);
const end = s.lastIndexOf('</body>');
s = s.slice(0, end) + '<script>' + code + '</script>\n' + s.slice(end);
writeFileSync(f, s);
console.log('plain script,', code.length, 'characters');
