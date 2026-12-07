// SRT → subs.json：只在词边界断句（Intl.Segmenter 中文分词），英文名连写不拆，优先在空格/停顿处断
const fs=require('fs');
const [,,inp,out,...overrides]=process.argv;
const txt=fs.readFileSync(inp,'utf8').replace(/^\uFEFF/,'');
const ts=s=>{const m=s.match(/(\d+):(\d+):(\d+),(\d+)/);return +m[1]*3600+ +m[2]*60+ +m[3]+ +m[4]/1000};
const W=s=>[...s].reduce((a,c)=>a+(/[\u4e00-\u9fff，。、？！：]/.test(c)?1:0.55),0);
// 专有名词词典（assets/terms/terms.json）：auto 直接改，confirm 只报告
const TERMS=JSON.parse(fs.readFileSync(require('path').join(__dirname,'..','assets','terms','terms.json'),'utf8'));
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const tpat=f=>/[A-Za-z]/.test(f)?new RegExp('(?<![A-Za-z0-9])'+esc(f)+'(?![A-Za-z0-9])','gi'):new RegExp(esc(f),'g');
const AUTO=TERMS.auto.flatMap(r=>r.from.sort((a,b)=>b.length-a.length).map(f=>[tpat(f),r.to]));
const CONF=TERMS.confirm.flatMap(r=>r.from.map(f=>[tpat(f),r.to,r.unless||[],r.why||'']));
const changed=[],confirm=[];
const terms=s=>{for(const [p,to] of AUTO)s=s.replace(p,m=>{if(m!==to)changed.push(m+'→'+to);return to});
  for(const [p,to,unless,why] of CONF)for(const m of s.matchAll(p)){if(m[0]===to)continue;const ctx=s.slice(Math.max(0,m.index-8),m.index+m[0].length+8);if(unless.some(u=>ctx.toLowerCase().includes(u.toLowerCase())))continue;confirm.push(`「${ctx}」里的 ${m[0]} 可能是 ${to}（${why}）`)}
  return s;};
const fix=s=>terms(s.replace(/Fable-5\.2/g,'Fable 5.2')).replace(/，/g,' ').replace(/\s+/g,' ').trim();
const seg=new Intl.Segmenter('zh',{granularity:'word'});
const NO_START=/^(的|了|吗|呢|啊|嘛|吧|呀)$/;
const isLat=c=>/[A-Za-z0-9.%\-]/.test(c);
// 人工指定的断点（整句: 前半|后半），分词仍不理想时用
const MANUAL={};
for(const o of overrides){const [a,b]=o.split('|');MANUAL[(a+b).replace(/ /g,'')]=b?[a.trim(),b.trim()]:[a.trim()];}
function cands(s){ // 允许断开的位置（字符下标），带惩罚
  const pos=new Map();let i=0;const words=[...seg.segment(s)];
  for(let k=0;k<words.length-1;k++){i+=words[k].segment.length;const prev=words[k].segment,next=words[k+1].segment;
    // 英文名（含空格连接的多个英文词）不拆；数字和单位不拆
    const pl=prev.trim(), nl=next.trim();
    const latinJoin=(isLat(prev.slice(-1))||prev===' ')&&(isLat(next[0])||next===' ');
    if(latinJoin){ // 只有「英文 + 空格 + 中文」或「中文 + 空格 + 英文」才允许
      continue;}
    let pen=0;if(prev===' '||next===' ')pen-=3;
    if(NO_START.test(nl))continue; // 行首禁字：的了吗呢啊嘛吧呀 不能放下一行开头（硬性）
    if(/^(和|或者|还有|但是|所以|然后|因为|如果|甚至|也|就|并且|而)$/.test(nl))pen-=1.5; // 连词开头最自然
    pos.set(i,pen);}
  // 空格：英文与中文之间的空格可以断
  [...s].forEach((c,j)=>{if(c===' '){const a=s[j-1],b=s[j+1];if(!(isLat(a)&&isLat(b)))pos.set(j,-3)}});
  return pos;}
function split(s){ if(W(s)<=17) return [s];
  if(MANUAL[s.replace(/ /g,'')]) return MANUAL[s.replace(/ /g,'')];
  let best=-1,bs=1e9;for(const [i,pen] of cands(s)){const a=s.slice(0,i).trim(),b=s.slice(i).trim();if(W(a)<4||W(b)<4)continue;const sc=Math.abs(W(a)-W(b))+pen;if(sc<bs){bs=sc;best=i}}
  if(best<0) return [s];
  return [s.slice(0,best).trim(),s.slice(best).trim()].flatMap(split);}
const res=[];
for(const blk of txt.split(/\r?\n\r?\n/)){const l=blk.trim().split(/\r?\n/);if(l.length<3)continue;
  const [a,b]=l[1].split('-->').map(ts);const parts=split(fix(l.slice(2).join(' ')));
  const tot=parts.reduce((x,p)=>x+W(p),0);let t=a;
  for(const p of parts){const d=(b-a)*W(p)/tot;res.push([+t.toFixed(3),+(t+d).toFixed(3),p]);t+=d}
  if(parts.length>1)console.log(a.toFixed(1).padStart(6),parts.join('  ‖  '));}
// 兜底：断行后行首仍是禁字（只能来自人工断点）就报出来
const bad=res.filter(r=>/^[的了吗呢啊嘛吧呀](?![一-鿿])/.test(r[2]));
if(bad.length)console.log('⚠ 行首禁字',bad.map(r=>r[0].toFixed(1)+' '+r[2]).join(' / '));
if(changed.length)console.log('词典已改',[...new Set(changed)].join('、'));
if(confirm.length)console.log('⚠ 需确认（没自动改）\n  '+[...new Set(confirm)].join('\n  '));
fs.writeFileSync(out,JSON.stringify(res));
console.log('lines',res.length,'max width',Math.max(...res.map(r=>W(r[2]))).toFixed(1));
