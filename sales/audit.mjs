// Site audit for sales outreach.
// Usage: node sales/audit.mjs sales/leads-bg.txt   (one URL per line, "# name" optional after URL)
// Output: sales/audits/<host>.md + sales/audits/summary.csv
import { readFileSync, writeFileSync, mkdirSync } from 'fs';

const PSI_KEY = 'AIzaSyAzW9dxYLeEdPUmj1TZIlnbgjkB3DiBn-Q'; // same public key the site's /proverka-na-sait tool uses
const OUT = new URL('./audits/', import.meta.url);
mkdirSync(OUT, { recursive: true });

const lines = readFileSync(process.argv[2], 'utf8').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
const sites = lines.map(l => { const [url, ...rest] = l.split('#'); return { url: url.trim(), name: rest.join('#').trim() }; });

const CHAT = /tawk\.to|crisp\.chat|intercom|tidio|livechatinc|zendesk|customerchat|messenger|chatbot|botpress|voiceflow|manychat|jivosite|smartsupp|whatsapp/i;
const BOOKING = /запази час|запиши час|запишете час|записване|онлайн записване|резерв|booking|book an appointment|bookdento|superdoc|calendly|termin/i;

async function psi(url) {
  const q = new URLSearchParams({ url, strategy: 'mobile', key: PSI_KEY });
  for (const c of ['performance', 'seo', 'accessibility', 'best-practices']) q.append('category', c);
  const r = await fetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${q}`);
  const j = await r.json();
  if (j.error) throw new Error(j.error.message);
  const cat = j.lighthouseResult.categories, a = j.lighthouseResult.audits;
  const s = k => Math.round((cat[k]?.score ?? 0) * 100);
  return {
    perf: s('performance'), seo: s('seo'), a11y: s('accessibility'), bp: s('best-practices'),
    lcp: a['largest-contentful-paint']?.displayValue, cls: a['cumulative-layout-shift']?.displayValue,
    fcp: a['first-contentful-paint']?.displayValue,
  };
}

async function html(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130 Safari/537.36' }, redirect: 'follow' });
  const t = await r.text();
  const pick = re => (t.match(re)?.[1] || '').trim();
  const years = [...t.matchAll(/(?:©|&copy;|copyright)\s*(?:\d{4}\s*[-–]\s*)?(20\d\d)/gi)].map(m => +m[1]);
  return {
    finalUrl: r.url, https: r.url.startsWith('https://'),
    title: pick(/<title[^>]*>([^<]*)<\/title>/i),
    desc: pick(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)/i),
    viewport: /<meta[^>]+name=["']viewport/i.test(t),
    chat: (t.match(CHAT) || [''])[0], booking: (t.match(BOOKING) || [''])[0],
    tel: /href=["']tel:/i.test(t), schema: /application\/ld\+json/i.test(t),
    copyright: years.length ? Math.max(...years) : null,
  };
}

function problems(p, h) {
  const out = [];
  if (p) {
    if (p.perf < 50) out.push(`Сайтът се зарежда бавно на телефон (скорост ${p.perf}/100, основното съдържание се показва след ${p.lcp}). Google наказва бавните сайтове, а пациентите затварят преди да видят телефона.`);
    else if (p.perf < 75) out.push(`Скоростта на телефон е средна (${p.perf}/100, ${p.lcp} до основното съдържание) — има място за подобрение.`);
    if (p.seo < 90) out.push(`SEO основите не са пълни (${p.seo}/100) — Google не разбира напълно какво предлагате.`);
    if (p.a11y < 80) out.push(`Достъпност ${p.a11y}/100 — трудно четим текст/контраст за по-възрастни пациенти.`);
  }
  if (!h.https) out.push('Сайтът не е на HTTPS — браузърите го маркират като „Не е защитен“.');
  if (!h.desc) out.push('Липсва описание (meta description) — Google показва случаен текст под името ви в резултатите.');
  if (!h.booking) out.push('Не открих онлайн записване на час — пациентите, които търсят вечер, отиват при конкурент, който има.');
  if (!h.chat) out.push('Няма чат/асистент — въпросите „колко струва“, „работите ли в събота“ остават без отговор извън работно време.');
  if (!h.tel) out.push('Телефонът не е с бутон „обади се“ — на мобилен трябва да се копира ръчно.');
  if (!h.schema) out.push('Няма структурирани данни (адрес, работно време) за Google Maps/търсачката.');
  if (h.copyright && h.copyright < new Date().getFullYear() - 1) out.push(`Във футъра пише © ${h.copyright} — сайтът изглежда неподдържан.`);
  return out;
}

const rows = [['name', 'url', 'perf', 'seo', 'a11y', 'lcp', 'https', 'booking', 'chat', 'tel', 'desc', 'problems']];
async function auditOne({ url, name }) {
  let p = null, h, err = '';
  try { h = await html(url); } catch (e) { console.log('✗', url, e.message); return; }
  try { p = await psi(h.finalUrl); } catch (e) { err = e.message; }
  const probs = problems(p, h);
  const host = new URL(h.finalUrl).hostname.replace(/^www\./, '');
  const label = name || h.title.split(/[|–-]/)[0].trim() || host;
  const md = `# Одит: ${label}\n\n${h.finalUrl}  \nДата: ${new Date().toISOString().slice(0, 10)}\n\n` +
    (p ? `| Мобилна скорост | SEO | Достъпност | Добри практики | Основно съдържание (LCP) |\n|---|---|---|---|---|\n| ${p.perf}/100 | ${p.seo}/100 | ${p.a11y}/100 | ${p.bp}/100 | ${p.lcp} |\n\n` : `PageSpeed: неуспешно (${err})\n\n`) +
    `**Онлайн записване:** ${h.booking ? 'да' : 'не открих'} · **Чат:** ${h.chat ? 'да (' + h.chat + ')' : 'няма'} · **Бутон за обаждане:** ${h.tel ? 'да' : 'не'} · **HTTPS:** ${h.https ? 'да' : 'НЕ'}\n\n` +
    `## Какво губи сайтът\n\n${probs.length ? probs.map(x => `- ${x}`).join('\n') : '- Сайтът е в добро техническо състояние.'}\n`;
  writeFileSync(new URL(`${host}.md`, OUT), md);
  rows.push([label, h.finalUrl, p?.perf ?? '', p?.seo ?? '', p?.a11y ?? '', p?.lcp ?? '', h.https, !!h.booking, h.chat || 'no', h.tel, !!h.desc, probs.length]);
  console.log(`✓ ${host.padEnd(28)} perf ${String(p?.perf ?? '-').padStart(3)}  seo ${String(p?.seo ?? '-').padStart(3)}  booking ${h.booking ? 'Y' : 'N'}  chat ${h.chat ? 'Y' : 'N'}  problems ${probs.length}${err ? '  (psi: ' + err.slice(0, 40) + ')' : ''}`);
}

for (let i = 0; i < sites.length; i += 4) await Promise.all(sites.slice(i, i + 4).map(auditOne));
writeFileSync(new URL('summary.csv', OUT), rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n'));
console.log(`\nDone: ${rows.length - 1} sites → sales/audits/`);
