// 用法：node rep.cjs <文件> <替换表.json>（[[旧, 新], ...]，必须各自唯一命中）
const fs = require('fs');
const [f, j] = process.argv.slice(2);
let s = fs.readFileSync(f, 'utf8');
for (const [a, b] of JSON.parse(fs.readFileSync(j, 'utf8'))) {
  const n = s.split(a).length - 1;
  if (n !== 1) { console.log('MISS(' + n + ')', a.slice(0, 70)); continue; }
  s = s.replace(a, () => b);
}
fs.writeFileSync(f, s);
console.log('ok', f);
