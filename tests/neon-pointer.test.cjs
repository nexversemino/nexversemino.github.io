const assert=require('node:assert/strict');
const fs=require('node:fs');
const css=fs.readFileSync('assets/neon-pointer.css','utf8');
assert.match(css,/cursor:var\(--morfiai-cursor-image\) 1 1, auto !important/);
assert.match(css,/morfiai-arrow-spectrum 6s steps\(1,end\) infinite/);
assert.match(css,/\.morfiai-neon-pointer \{ display:none !important; \}/);
assert.match(css,/\(forced-colors:none\)/);
assert.match(css,/prefers-reduced-motion:reduce/);
assert.match(css,/cursor:auto !important/);
assert.match(css,/cursor:text !important/);
assert.match(css,/video\[controls\]/);
assert.match(css,/:not\(\.morfiai-game-cursor\):not\(\.morfiai-arena-pointer\)/);
const glyphs=new Set([...css.matchAll(/data:image\/svg\+xml,([^"]+)/g)].map(m=>m[1]));
assert.equal(glyphs.size,12);
for(const glyph of glyphs) assert.match(decodeURIComponent(glyph), /<svg.*width="23" height="29".*<path.*<\/svg>/);
for(const page of ["index.html","laya/index.html","blog/index.html","engine/index.html","milo/index.html","command-center/index.html","3d-tisky/index.html","minobuddy/index.html","svet/index.html","templates/head.html"]){
 const html=fs.readFileSync(page,'utf8');
 assert.equal((html.match(/neon-pointer\.css\?v=2/g)||[]).length,1,page);
 assert.doesNotMatch(html,/neon-pointer\.js/,page);
}
assert.doesNotMatch(fs.readFileSync('assets/site-client.js','utf8'),/morfiai-cursor-(?:ring|ball)/);
assert.doesNotMatch(fs.readFileSync('assets/article-story.js','utf8'),/article-prism-cursor/);
console.log('PASS: native single pointer, 12 synchronized phases, accessibility and all 9 pages.');