import { t, lang, month, day } from './text.js'; import * as store from './store.js';
import { album, hasPhotos, forget, openAlbum, closeAll, watch, useSample, useFiles, retry, best, forPostcard, downloaded, clearAlbum } from './finder.js'; import { dot, decode, REUSED } from './rank.js'; 
const root = document.getElementById('app'), say = s => { document.getElementById('say').textContent = s; };
const now = () => new Date();

function h(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.'), e = document.createElement(name || 'div'); if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat(9).filter(x => x != null && x !== false)); return e;
}
const svg = (box, body, cls, size) => { const d = document.createElement('span'); d.innerHTML = `<svg viewBox="${box}" ${size ? `width="${size}" height="${size}"` : ''} class="${cls}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`; return d.firstChild; };
const I = { back: '<path d="m15 18-6-6 6-6"/>', check: '<path d="M20 6 9 17l-5-5"/>', plus: '<path d="M12 5v14M5 12h14"/>', image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>' };
const icon = n => svg('0 0 24 24', I[n], 'icon', 18);
const urls = new WeakMap(), src = p => p instanceof Blob ? (urls.has(p) || urls.set(p, URL.createObjectURL(p)), urls.get(p)) : p;
const link = (href, label, cls = 'link') => { const e = h('a.' + cls, { href }, label); if (href.startsWith('#/make/')) e.addEventListener('click', ev => { if (!ev.metaKey && !ev.ctrlKey && !ev.shiftKey) { ev.preventDefault(); go(href); } }); return e; };
const button = (label, onclick, cls = 'btn', props) => h('button.' + cls, { type: 'button', onclick, ...props }, label);
history.scrollRestoration = 'manual'; let last = null, swapped = false; // 화면마다 지나온 주소를 적어 둔다. 이미 지나온 화면으로 갈 때는 새로 쌓지 않고 그 자리로 되돌린다. 엽서 단계는 다른 화면을 사이에 두고 건너뛰지 않는다
const rewind = to => { const tr = history.state?.trail || [], i = tr.length > 1 ? tr.lastIndexOf(to, tr.length - 2) : -1; if (i < 0 || to !== '#/' && tr.slice(i).some(x => !x.startsWith(to.slice(0, -1)))) return false; history.go(i - tr.length + 1); return true; };
// 4단계에서 고치러 갈 때만 위에 쌓아, 뒤로 가기나 고친 뒤에 4단계로 돌아오게 한다
const fixAt = (a, n, f) => { after = f; location.hash = `#/make/${a.id}/${n}`; };
// 그 밖의 엽서 단계는 1, 2, 3, 4 순서로만 쌓는다. 사진만 바꾸고 2단계에서 4단계로 돌아갈 때는 3단계를 채워 넣는다
const go = p => { if (location.hash === p) return render(); const m = /^(#\/make\/[^/]+\/)(\d)$/, [, base, to] = m.exec(p) || [], [, on, from] = m.exec(location.hash) || []; if (base && rewind(p)) return; if (base && base === on && to < from) return swap(p); if (base && base === on) for (let n = +from + 1; n < +to; n++) { last = { trail: [...last.trail, base + n] }; history.pushState({ trail: last.trail }, '', location.pathname + location.search + base + n); } location.hash = p; }, swap = p => { swapped = location.hash !== p; location.replace(location.pathname + location.search + p); }; // swap은 뒤로 가기에 지금 화면을 남기지 않는다
const h1 = (text, sub) => h('header.head', null, h('h1', { tabindex: '-1' }, text), sub && h('p.sub', null, sub));
const h2 = text => h('h2', null, text);
const alertBox = id => h('p.error', { id, role: 'alert' });

// 소인: 엽서마다 보낸 달이 찍힌다
function postmark(d) {
  const e = svg('0 0 132 72', '<path d="M66 22c10-6 16 6 26 0s16 6 26 0M66 34c10-6 16 6 26 0s16 6 26 0M66 46c10-6 16 6 26 0s16 6 26 0"/><circle cx="36" cy="36" r="33"/><circle cx="36" cy="36" r="26"/><text x="36" y="34" text-anchor="middle"></text><text x="36" y="48" text-anchor="middle"></text>', 'postmark');
  const [a, b] = e.querySelectorAll('text'); a.textContent = new Intl.DateTimeFormat(lang === 'ko' ? 'ko-KR' : 'en-GB', { month: 'short' }).format(d).toUpperCase(); b.textContent = d.getFullYear(); return e;
}
const tie = s => s.replace(/(\d) (?=(?:kg|g|mg|l|ml)\b)/gi, '$1\u00a0'); // 숫자와 단위가 다른 줄로 갈리지 않게 한다
const postcard = (a, c) => h('article.card' + (c.h > c.w ? '.tall' : ''), null, h('img', { src: src(c.photo), alt: t('alt', { name: a.name }), width: c.w, height: c.h }), h('div.words', null, postmark(new Date(c.at)), h('p.msg', null, tie(c.msg)), h('p.from', null, t('from', { name: a.name, who: a.carer }))));

const supporters = a => store.all('people').filter(p => p.animal === a.id), cards = a => store.all('cards').filter(c => c.animal === a.id).reverse();
const sum = list => list.reduce((s, p) => s + p.amount, 0);
const names = l => l.map(p => p.name).join(', '), nextMonth = () => month(new Date(monthStart(now(), 1))), waiting = a => supporters(a).filter(p => p.from > Date.now());
const people = a => { const l = receivers(a), w = waiting(a); return [...(l.length ? [t(l.length === 1 ? 'one' : 'many', { n: l.length }) + ', ' + t('sumLine', { sum: sum(l) })] : w.length ? [] : [t('none')]), ...(w.length ? [t('startLater', { who: names(w), month: nextMonth(), sum: sum(w) })] : [])]; };
const sameMonth = (a, b) => a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();
const thisMonth = a => cards(a).find(c => sameMonth(new Date(c.at), now()));
const kindName = a => t(a.species);

// 견본 동물과 견본 엽서의 글은 지금 화면 언어로 보인다
store.localize((s, x) => s === 'animals' && x.sample ? { name: t('sampleName'), about: t('sampleAbout'), carer: t('sampleCarer'), ...x } : x.id === 'first' ? { ...x, paid: t('samplePaid'), msg: t('draft', { name: t('sampleName'), paid: t('samplePaid'), amount: x.amount }) } : x);

let draft = null, stop = null; // 쓰던 엽서는 동물마다 따로, 새로고침해도 남게 저장한다
const start = a => { draft = { id: a.id, at: Date.now(), paid: '', amount: '', msg: '', touched: false }; store.put('drafts', draft); };
let later; const keep = () => { clearTimeout(later); const d = draft; later = setTimeout(() => { if (d && store.get('drafts', d.id) === d) store.put('drafts', d); }, 200); };
const monthStart = (d, plus = 0) => new Date(d.getFullYear(), d.getMonth() + plus, 1).getTime();
const receivers = a => supporters(a).filter(p => p.from <= Date.now()); // 이번 달 엽서를 이미 만든 뒤 시작한 후원자는 다음 달부터 받는다
const inMonth = (a, d) => cards(a).filter(c => sameMonth(new Date(c.at), d));
// 그달 후원금. 중간에 후원을 멈춘 사람이 있어도 이미 받은 금액은 줄지 않는다
const cents = n => Math.round(n * 100) / 100, FEE = 1, pot = a => { const l = receivers(a), now1 = { to: l.length, gave: sum(l) }; return inMonth(a, now()).reduce((x, c) => c.gave > x.gave ? { to: c.to, gave: c.gave } : x, now1); }, afterFee = x => x.gave - FEE * x.to, net = a => cents(before(a, now()) + afterFee(pot(a)));
// 이번 달에 쓴 돈이 후원금보다 많으면 전부 후원금으로 냈다고 쓰지 않는다
const spentSoFar = a => inMonth(a, now()).reduce((n, c) => n + c.amount, 0), over = a => receivers(a).length > 0 && spentSoFar(a) + amount(draft.amount) > net(a), used = a => receivers(a).length > 0 && spentSoFar(a) >= net(a);
const cardName = (c, list) => month(new Date(c.at), true) + (list.filter(x => sameMonth(new Date(x.at), new Date(c.at))).length > 1 ? ', ' + tie(c.paid) : '');

async function seed() {
  const p = (await (await fetch('data/sample.json')).json()).find(x => x.id === 'p53'), d = now(), before = new Date(d.getFullYear(), d.getMonth() - 1, 27, 10).getTime(), from = monthStart(now(), -2);
  await store.put('animals', { id: 'biscuit', at: 1, species: 'dog', sample: true });
  for (const [i, [who, amount]] of [['Aina', 20], ['Wei Ling', 30], ['Raj', 20]].entries()) await store.put('people', { id: 'p' + i, at: before - 9e8 + i, animal: 'biscuit', name: who, amount, from });
  await store.put('cards', { id: 'first', at: before, animal: 'biscuit', photo: 'sample/p53.jpg', w: p.w, h: p.h, v: decode(p.v), amount: 65, to: 3, gave: 70, receipt: 'sample/receipt.svg', album: 'sample' });
}

// 되돌릴 수 없는 일은 한 번 더 묻는다. 두 번 누르는 습관으로 바로 실행되지 않게 취소를 먼저 두고, 실행 버튼은 잠시 뒤에 켠다
function twice(box, label, ask, yes, keepIt, act, hint) {
  const base = () => box.replaceChildren(button(label, open, 'link'), hint ? h('p.quiet', null, hint) : ''), open = () => { const go = button(yes, act, 'btn.danger', { disabled: true }), no = button(keepIt, base, 'btn.second'); box.replaceChildren(h('p', null, ask), h('div.row', null, no, go)); setTimeout(() => { go.disabled = false; }, 700); no.focus({ preventScroll: true }); box.scrollIntoView({ block: 'nearest' }); };
  base(); return box;
}
let flash = '';

// 만들던 엽서는 처음 화면과 모든 단계에서 버릴 수 있다. 뒤로 가도 버린 단계 대신 1단계가 열린다
const scrap = a => twice(h('div.stop'), t('scrap'), t('scrapAsk'), t('scrapYes'), t('scrapNo'), async () => { clearTimeout(later); await store.del('drafts', a.id); forget(a.id); openAlbum(a.id); clearAlbum(); draft = null; flash = t('scrapped'); if (location.hash === '#/' || !location.hash) render(); else swap('#/'); });

// ── 처음 화면
function home() {
  const said = flash; flash = ''; const list = store.all('animals'), first = list[0], shown = first && cards(first)[0];
  return [h('section.hero', null, h1(t('heroTitle'), t('heroSub')), shown && h('div.herocard', null, h('div', null, h2(t('latestOf', { name: first.name }))), postcard(first, shown))),
    h('section', null, h('div', null, h2(t('animals')), h('p.quiet.unit', null, t('rm'))), said && h('p', { role: 'status' }, said), h('ul.animals', null, list.map(a => {
      const c = cards(a), sent = thisMonth(a), m = month(now()), d = store.get('drafts', a.id), mine = d && (d.photo || (d.kind || d.pick) && (d.source === 'sample' || hasPhotos(a.id))), all = c.every(x => x.to), none = c.every(x => !x.to);
      return h('li.animal', null,
        h('div.who', null, c[0] ? h('img.face', { src: src(c[0].photo), alt: '' }) : h('span.face.blank', null, icon('image')),
          h('div', null, h('div.name', null, h('h3', null, a.name, a.sample && h('span.quiet', null, ' ' + t('sampleTag'))), link(`#/edit/${a.id}`, t('edit'), 'link.edit')), people(a).map(x => h('p.quiet', null, x)), h('p.quiet', null, sent ? t(sent.to ? 'sentOn' : 'savedOn', { month: m, date: day(new Date(sent.at)) }) : t(receivers(a).length ? 'notSent' : 'notMade', { month: m })))),
        h('div.acts', null, button(mine ? t(sent ? 'goOnMore' : 'goOn', { month: m }) : sent ? t(receivers(a).length ? 'again' : 'again0', { month: m }) : t('make', { month: m }), () => { if (!mine) start(a); go(`#/make/${a.id}/${mine ? d.photo ? 3 : 2 : 1}`); }, sent ? 'btn.second' : 'btn'), sent && !mine && h('p.quiet', null, t('extraFor')), link(`#/ask/${a.id}`, t('ask', { name: a.name }), 'btn.second'), mine ? scrap(a) : null),
        c.length ? h('div.past', null, h('p.label', null, t(all ? 'past' : none ? 'pastSaved' : 'pastBoth')), h('ul', null, c.map(x => h('li', null, link('#/card/' + x.id, cardName(x, c)))))) : null);
    })), link('#/new', [icon('plus'), t('addAnimal')], 'btn.second')),
    h('footer.foot', null, link('#/credits', t('credits')), resetter())];
}
const resetter = () => twice(h('div.reset'), t('reset'), t('resetAsk'), t('resetYes'), t('keepAll'), async () => { await store.reset(); await seed(); draft = null; closeAll(); render(); });

// ── 동물 추가
const field = (id, label, input, hint) => { const e = alertBox(id + '-e'); input.id = id; input.setAttribute('aria-describedby', id + '-e' + (hint ? ` ${id}-h` : '')); const w = h('div.field', null, h('label', { for: id }, label), hint && h('p.quiet', { id: id + '-h' }, hint), input, e); w.fail = (m, quiet) => { e.textContent = m || ''; input.setAttribute('aria-invalid', String(!!m)); if (m && !quiet) input.focus(); return !m; }; input.addEventListener('input', () => { e.textContent = ''; input.removeAttribute('aria-invalid'); if (input.maxLength > 0 && input.value.length >= input.maxLength) e.textContent = t('tooLong', { n: input.maxLength }); }); return w; };
const radios = (name, list, value, onpick, cls) => h('div.' + cls, null, list.map(([v, label, off]) => h('label.opt', null, h('input', { type: 'radio', name, value: String(v), checked: v === value, disabled: !!off, onchange: () => onpick(v) }), h('span', null, label))));
// 빈 칸을 한 번에 모두 알리고 첫 칸으로 보낸다
const checkAll = (...list) => list.reverse().map(([f, m]) => f.fail(m)).every(Boolean);
function newAnimal(id) {
  const old = id && store.get('animals', id); if (id && !old) return lost();
  const key = old ? 'edit:' + id : 'new', was = store.get('drafts', key), d = { ...old, ...was, id: key, at: 0 }, hold = () => store.put('drafts', d), drop = () => store.del('drafts', key), name = h('input', { type: 'text', maxlength: '30', autocomplete: 'off' }), about = h('textarea', { rows: '2', maxlength: '140', autocomplete: 'off' }), f0 = h('input', { type: 'text', maxlength: '40', autocomplete: 'given-name' }), f3 = field('carer', t('carer'), f0, t('carerHint')), f1 = field('name', t('name'), name), f2 = field('about', t('about'), about, t('aboutHint'));
  for (const [k, e] of [['name', name], ['about', about], ['carer', f0]]) { e.value = d[k] || (k === 'carer' && store.all('animals').filter(x => !x.sample).at(-1)?.carer) || ''; e.addEventListener('input', () => { d[k] = e.value; hold(); }); }
  const e4 = alertBox('species-e'), f4 = h('fieldset.field', { 'aria-describedby': 'species-e' }, h('legend', null, t('species')), radios('species', [['dog', t('dog')], ['cat', t('cat')]], d.species, v => { d.species = v; e4.textContent = ''; hold(); }, 'chips'), e4); f4.fail = m => { e4.textContent = m || ''; if (m) f4.querySelector('input').focus(); return !m; };
  const save = async e => {
    e.preventDefault(); if (!checkAll([f1, !name.value.trim() ? t('needName') : store.all('animals').some(x => x.id !== old?.id && x.name.trim().toLowerCase() === name.value.trim().toLowerCase()) && t('twin', { name: name.value.trim() })], [f4, !d.species && t('needSpecies')], [f2, !about.value.trim() && t('needAbout')], [f3, !f0.value.trim() && t('needYour')])) return;
    const a = await store.put('animals', { ...(old || { id: store.newId(), at: Date.now() }), name: name.value.trim(), species: d.species, about: about.value.trim().replace(/\s+/g, ' '), carer: f0.value.trim() }); await drop(); if (old) return go('#/');
    start(a); swap(`#/make/${a.id}/1`);
  };
  const gone = old && !old.sample && twice(h('div.stop'), t('delete', { name: old.name }), t('deleteAsk', { name: old.name }), t('delete', { name: old.name }), t('keepName', { name: old.name }), async () => { for (const s of ['cards', 'people']) for (const x of store.all(s)) if (x.animal === id) await store.del(s, x.id); forget(id); await drop(); await store.del('drafts', id); await store.del('animals', id); flash = t('deleted', { name: old.name }); swap('#/'); });
  return [h('nav.steps', null, backTo('#/', 'home')), h1(old ? t('editTitle', { name: old.name }) : t('newTitle')), old && was && h('p.quiet', null, t('unsaved')), h('form.form.narrow', { novalidate: true, onsubmit: save }, f1, f4, f2, f3, h('div.row', null, h('button.btn', { type: 'submit' }, t(old ? 'save' : 'saveNext')), h('a.btn.second', { href: '#/', onclick: drop }, t('cancel')))), gone];
}

// ── 엽서 만들기
const backTo = (to, label) => { const e = link(to, [icon('back'), t(label)], 'backlink'); e.addEventListener('click', ev => { if (to === '#/' && !ev.metaKey && !ev.ctrlKey && !ev.shiftKey && rewind(to)) ev.preventDefault(); }); return e; };
const steps = (a, n) => h('nav.steps', null, n > 1 && n < 5 ? backTo(`#/make/${a.id}/${n === 2 && fromCheck && ready() ? 4 : n - 1}`, 'back') : backTo('#/', 'home'), h('span.quiet', null, t('step', { n })));
let leaving; const leave = () => { const at = location.hash; history.back(); clearTimeout(leaving); leaving = setTimeout(() => { if (location.hash === at) swap('#/'); }, 300); };
function make(id, n) {
  const a = store.get('animals', id); if (!a) return lost(); draft = store.get('drafts', id); const sent = thisMonth(a); if (!draft && sent) { leave(); return []; } const fresh = !draft; if (fresh) start(a); openAlbum(id); // 보낸 뒤 뒤로 가면 끝난 단계를 건너뛰고 처음 화면으로 간다
  n = fresh ? 1 : +n || 1; if (n > 2 && !draft.photo) n = 2; if (n === 2 && !album.items.length) { if (draft.source === 'sample') useSample(); else n = 1; } if (n > 3 && !ready()) n = 3; const at = `#/make/${id}/${n}`; if (location.hash !== at) history.replaceState(history.state, '', location.pathname + location.search + at); // 보이는 단계와 주소를 맞춘다
  return [steps(a, n), ...[step1, step2, step3, step4][n - 1](a), n > 1 || draft.photo || draft.kind || draft.pick ? scrap(a) : null];
}
const named = s => /\p{L}/u.test(s), ready = () => named(draft.paid) && amount(draft.amount) && draft.msg.trim();
const MOST = 999999, amount = s => { const m = String(s).trim().replace(/^rm\s*/i, '').replace(/,(?=\d{3})/g, ''); return /^\d{1,6}(\.\d{1,2})?$/.test(m) && +m > 0 && +m <= MOST ? +m : 0; };
const extra = a => { const c = thisMonth(a); return c && h('p', null, t(c.to ? 'second' : 'second0', { month: month(new Date(c.at)), date: day(new Date(c.at)) })); };
function step1(a) {
  fromCheck = false; const bad = noneOpen, open = album.items.filter(i => i.state !== 'failed').length, has = album.source === 'phone' && open > 0; noneOpen = false;
  const input = h('input.sr', { type: 'file', accept: 'image/*', multiple: true, id: 'files', onchange: async () => { const f = [...input.files]; if (!f.length) return; if (!has) draft.pick = null; draft.source = 'phone'; store.put('drafts', draft); await useFiles(f); go(`#/make/${a.id}/2`); } });
  const toSample = async () => { draft.pick = null; draft.source = 'sample'; store.put('drafts', draft); await useSample(); go(`#/make/${a.id}/2`); }; // 고른 내 사진이 있으면 바꾸기 전에 묻는다
  return [h1(t('s1', { name: a.name }), t('s1sub')), extra(a), draft.photo && !album.items.length ? h('div.have', null, h('img.face', { src: src(draft.photo), alt: '' }), h('p', null, t('savedDraft')), link(`#/make/${a.id}/${ready() ? 4 : 3}`, t('toDraft'), 'btn.second')) : null, !draft.photo && !album.items.length && draft.source === 'phone' ? h('p.notice', null, t('lostPhotos')) : null,
    album.items.length ? h('div.have', null, h('p', null, album.source === 'sample' ? t('haveSample') : t(open === 1 ? 'have1' : 'have', { n: open })), link(`#/make/${a.id}/2`, t('keep'), 'btn')) : null,
    h('div.choices', null, h('div', null, input, h('label.' + (album.items.length ? 'btn.second' : 'btn'), { for: 'files' }, icon(has ? 'plus' : 'image'), t(has ? 'addMore' : 'pick')), h('p.quiet', null, t('pickNote')), h('p.error', { role: 'alert' }, bad ? t('noneOpen') : ''), !downloaded() && h('p.quiet', null, t('pickLoad')), has && twice(h('div.stop'), t('dropAll'), t('dropAsk'), t('dropYes'), t('dropNo'), () => { clearAlbum(); draft.pick = draft.source = null; keep(); render(); })),
      album.source === 'sample' && album.items.length ? null : h('div', null, album.items.length ? twice(h('div.stop'), t('sample'), t('swapAsk', { n: album.items.length }), t('swapYes'), t('swapNo'), toSample) : button(t('sample'), toSample, 'btn.second'), h('p.quiet', null, t(a.species === 'cat' ? 'sampleCat' : 'sampleNote'))))];
}
const glide = (e, block, now) => e.scrollIntoView({ block, behavior: now || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
const GROUPS = [['concept', ['rest', 'happy', 'outdoors', 'loved']], ['action', ['ball', 'eat']], ['item', ['toy', 'clothes', 'towel']]];
function step2(a) {
  let checking = false, openAll = false, shown = [], locked = false, switched = false; const status = h('div.status'), picks = h('div.grid.five'), rest = h('div.grid.many'), more = h('div'), bar = h('div.bar'), note = h('div'), sample = album.source === 'sample', head = h('h2'), sub = h('p.sub', { role: 'status' }), results = h('section', { hidden: !draft.kind }, head, sub, picks);
  const tile = i => h('button.tile', { type: 'button', 'aria-pressed': String(draft.pick === i.id), 'aria-label': t('photoN', { n: album.items.indexOf(i) + 1 }), onclick: () => { draft.pick = i.id; keep(); note.replaceChildren(); draw(); } }, h('img', { src: i.url, alt: '' }), h('span.tick', null, icon('check')));
  const fill = (box, list) => { const key = list.map(i => i.id).join(); if (box.dataset.key !== key) { const at = [...box.children].indexOf(document.activeElement); box.replaceChildren(...list.map(i => i.blank ? h('span.tile.wait') : tile(i))); box.dataset.key = key; if (at >= 0) box.children[at]?.focus(); } else [...box.children].forEach((c, k) => { if (!list[k].blank) c.setAttribute('aria-pressed', String(draft.pick === list[k].id)); }); };
  const progress = (v, max, label) => [h('p', null, label), h('progress', { value: v, max, 'aria-label': label })];
  function draw() {
    const m = album.model, all = album.items, good = all.filter(i => i.url), read = all.filter(i => i.v).length, bad = all.filter(i => i.state === 'failed').length, total = all.length - bad;
    if (!sample && all.length && !total) { stop?.(); stop = null; noneOpen = true; draft.source = null; draft.pick = null; keep(); setTimeout(() => { clearAlbum(); swap(`#/make/${a.id}/1`); }); return; } // 열린 사진이 하나도 없으면 고르기로 돌아가 이유를 알린다
    results.hidden = !draft.kind || m.state === 'failed'; if (draft.kind) head.textContent = t(!sample && read < total ? 'soFar' : 'picks', { kind: t(draft.kind) }); const s = good.length && (sample || read >= total) ? [h('p.quiet', null, sample ? t('haveSample') + '. ' + t('notInSample') : t(total === 1 ? 'allRead1' : 'allRead', { n: total }))] : [];
    if (!sample) {
      if (m.state === 'failed') s.push(h('p.error', null, t('failed')), button(t('retry'), () => { retry(); draw(); }, 'btn.second'));
      else if (m.state === 'loading') s.push(...progress(m.loaded, m.total, t('getting', { a: Math.floor(m.loaded / m.total * 100) })));
      else if (m.state === 'opening') s.push(h('p', null, t('opening')));
      else if (read < total) s.push(...progress(read, total, read ? t('reading', { a: read, b: total }) : t('reading0', { b: total })));
      if (bad) s.push(h('p.quiet', null, t(bad === 1 ? 'bad1' : 'bad', { n: bad })));
    }
    const top0 = picks.getBoundingClientRect().top; status.replaceChildren(...s); const moved = picks.getBoundingClientRect().top - top0; if (draft.kind && moved && scrollY > 0) scrollBy({ top: moved, behavior: 'instant' }); // 안내 줄 높이가 바뀌어도 보던 사진은 제자리에 둔다
    const before = checking;
    let list = draft.kind ? best(draft.kind, sample ? 'dog' : a.species) : []; checking = !sample && m.state !== 'failed' && read < total; const was = shown.indexOf(draft.pick), it = was >= 0 && all.find(i => i.id === draft.pick);
    if (it) { list = list.filter(i => i !== it); list.splice(Math.min(was, list.length), 0, it); list = list.slice(0, 5); } // 고른 사진은 추천이 바뀌어도 자리를 지킨다
    if (checking) locked = !!draft.kind; const top5 = list; // 확인하는 동안 나온 사진은 저절로 바꾸지 않는다. 다 끝나 더 맞는 사진이 있으면 버튼을 눌렀을 때 바꾼다
    if (locked) { const cur = shown.map(id => all.find(i => i.id === id)).filter(Boolean); list = [...cur, ...list.filter(i => !cur.includes(i))].slice(0, 5); }
    const better = locked && !checking && (top5.some(i => !list.includes(i)) || list.some(i => !top5.includes(i)));
    if (switched) { switched = false; if (!list.some(i => i.id === draft.pick)) { draft.pick = null; keep(); } } // 장면을 바꿔도 쓰던 사진이 새 추천에 있으면 고른 상태를 지킨다
    if (better && draft.kind) head.textContent = t('soFar', { kind: t(draft.kind) }); // 새로 고치기 전에는 일부만 확인한 추천임을 제목에 남긴다
    const tip = t(checking || list.length ? !checking && !better && list.length < Math.min(5, total) ? list.length === 1 ? 'pickFew1' : 'pickFew' : 'pickOne' : 'pickNone', { n: list.length, kind: t(draft.kind || 'eat') }); if (sub.textContent !== tip) sub.textContent = tip;
    shown = list.map(i => i.id); fill(picks, checking ? [...list, ...Array.from({ length: Math.max(0, Math.min(5, total) - list.length) }, (_, k) => ({ id: 'wait' + k, blank: true }))] : list);
    const show = openAll || m.state === 'failed'; more.replaceChildren(!show && draft.kind && !checking && good.length <= shown.length ? link(`#/make/${a.id}/1`, t('otherPhotos')) : good.length ? button(show ? t('hideAll') : t(checking ? 'seeAllNow' : good.length === 1 ? 'seeOne' : draft.kind && shown.length ? 'seeAll' : 'seeAll0', { n: good.length }), () => { openAll = !openAll; more.style.marginBottom = ''; draw(); if (openAll) glide(more, 'start'); }, 'link') : ''); more.hidden = m.state === 'failed'; rest.hidden = !show; if (show) fill(rest, good);
    const p = all.find(i => i.id === draft.pick);
    bar.hidden = !draft.kind && !show; const asks = note.childElementCount > 0; bar.classList.toggle('asks', asks); if (asks) { bar.classList.remove('both'); if (note.parentNode !== bar) bar.replaceChildren(note); return; } // 이미 쓴 사진인지는 막대 안에서 물어, 화면을 어디까지 내렸든 답 버튼이 보인다
    bar.replaceChildren(better ? button(t('better'), () => { locked = false; draw(); glide(results, innerWidth < 760 ? 'start' : 'nearest'); }, p ? 'btn.second' : 'btn') : '', p ? h('img', { src: p.url, alt: '' }) : '', p ? button(t('use'), () => use(p), 'btn') : h('p.quiet', null, checking ? t('readBar', { a: read, b: total }) : better ? t('allRead', { n: total }) : t('chooseFirst'))); bar.classList.toggle('both', !!(p && better));
    const slip = picks.getBoundingClientRect().top - top0; if (before && !checking && scrollY > 0 && slip > 0) { more.style.marginBottom = slip + 'px'; scrollBy({ top: slip, behavior: 'instant' }); } // 추천이 5장보다 적게 끝나 빈 칸이 사라져도 보던 사진은 제자리에 둔다
  }
  async function use(p, sure) {
    const hit = !sure && p.v && store.all('cards').filter(c => c.v && dot(c.v, p.v) >= REUSED).sort((x, y) => dot(y.v, p.v) - dot(x.v, p.v))[0];
    if (hit) { const o = store.get('animals', hit.animal), same = hit.animal === a.id, said = t(hit.to ? same ? 'usedSame' : 'usedOther' : same ? 'usedSaved' : 'usedSavedOther', { name: o.name, month: month(new Date(hit.at)) });
      const anyway = button(t('useAnyway'), () => use(p, true), 'btn.second', { disabled: true }); setTimeout(() => { anyway.disabled = false; }, 700); // 같은 자리를 두 번 눌러 그냥 넘어가지 않게 잠시 뒤에 켠다
      note.replaceChildren(h('div.notice', { role: 'alertdialog', 'aria-label': said }, h('p', null, said), h('p.quiet', null, t(same ? 'usedSameSub' : 'usedOtherSub', { now: a.name })), h('div.row', null, button(t('pickOther'), () => { draft.pick = null; note.replaceChildren(); draw(); }, 'btn'), anyway))); draw(); note.querySelector('button').focus({ preventScroll: true }); return; }
    let f; try { f = await forPostcard(p.file || p.url); } catch { f = { blob: await (await fetch(p.url)).blob(), w: p.w, h: p.h }; }
    Object.assign(draft, { photo: f.blob, w: f.w, h: f.h, v: p.v, album: album.source }); keep(); go(`#/make/${a.id}/${fromCheck && ready() ? 4 : 3}`);
  }
  stop = watch(draw); draw();
  return [h1(t('s2'), t('s2sub')), h('div.kinds', null, GROUPS.map(([g, ks]) => h('fieldset', null, h('legend', null, t(g)), radios('kind', ks.map(k => [k, t(k), sample && ['clothes', 'towel'].includes(k)]), draft.kind, k => { if (draft.kind !== k) { more.style.marginBottom = ''; switched = true; shown = []; locked = false; } draft.kind = k; keep(); note.replaceChildren(); draw(); glide(results, innerWidth < 760 ? 'start' : 'nearest', checking); say(head.textContent); }, 'chips'), sample && g === 'item' && h('p.quiet.under-chips', null, t('noItems'))))), status, results, more, rest, bar];
}
const digits = n => n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2 }), money = n => 'RM' + digits(+n);
// 문장 중간에 들어가므로 'Cat food'는 소문자로 바꾸고, 'Royal Canin'이나 'IV drip'은 그대로 둔다
const inside = s => /^[A-Z][a-z]*( [^A-Z]|$)/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
function write(a) {
  const paid = tie(inside(draft.paid.trim())), n = amount(draft.amount), cost = n ? digits(n) : '', text = paid && n ? t(!receivers(a).length ? 'draft0' : used(a) ? 'draftUsed' : over(a) ? 'draftPart' : 'draft', { name: a.name, paid, amount: cost }) : '', b = draft.base;
  if (!draft.touched) draft.msg = text; else if (text && b?.text && draft.msg.includes(b.text)) draft.msg = draft.msg.replace(b.text, () => text); else return; // 고쳐 쓴 글은 초안 부분만 새 값으로 바꾼다
  if (text) draft.base = { text, paid, cost: 'RM' + cost };
}
const amounts = () => draft.msg.match(/RM\s?\d[\d,]*(?:\.\d+)?/gi) || [], adds = n => { const l = amounts().map(amount).filter(x => x !== n); return l.length > 1 && Math.abs(l.reduce((x, y) => x + y, 0) - n) < .005; }; // 여러 비용을 나눠 적고 합계를 입력한 글
// 직접 고친 글에 바꾸기 전 금액이나 쓴 곳이 남아 있으면 그 말을 돌려준다
function stale() { const b = draft.base, n = amount(draft.amount), paid = tie(inside(draft.paid.trim())); if (!draft.touched || !n || adds(n)) return null; const said = amounts(), odd = said.length && !said.some(x => amount(x) === n) ? { old: said[0], now: money(n) } : null; if (!b) return odd; const has = x => new RegExp(x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\d.,]*\\d)').test(draft.msg); return b.cost !== money(n) && has(b.cost) ? { old: b.cost, now: money(n) } : paid && b.paid !== paid && has(b.paid) ? { old: b.paid, now: paid } : odd; }
const fixStale = old => { draft.msg = draft.msg.split(old.old).join(old.now); Object.assign(draft.base ??= {}, { paid: tie(inside(draft.paid.trim())), cost: money(amount(draft.amount)) }); };
// 쓴 곳을 바꿨는데 직접 고친 글에는 바꾸기 전 말도 새 말도 없으면 알려만 준다
const unsaid = () => {
  const b = draft.base, paid = tie(inside(draft.paid.trim())), n = amount(draft.amount), m = tie(draft.msg).toLowerCase(); if (!draft.touched || !b?.paid || !m.trim()) return false;
  if (paid && b.paid !== paid && !m.includes(paid.toLowerCase()) && !m.includes(b.paid.toLowerCase())) return { now: paid };
  const more = n && !adds(n) && amounts().find(x => amount(x) !== n); if (more) return { key: 'alsoSaid', now: more };
  return n && !/rm\s?\d/.test(m) && { now: money(n) }; // 금액을 지웠거나 잘못 고쳐 글에 금액이 없을 때
};
// 4단계에서 고치러 갔다 오는 길: 글은 글 칸으로 바로 보내고, 사진만 바꾸면 4단계로 돌아온다
let fromCheck = false, after = null, noneOpen = false;
// 비용이 후원금보다 크다는 판정을 먼저 쓰고 계산에 쓴 값을 아래에 모두 보인다
function overLines(a) {
  const l = pot(a), so = spentSoFar(a), n = amount(draft.amount), w = waiting(a);
  const earlier = before(a, now());
  return [h('p', null, t(used(a) ? 'overUsed' : 'over')), h('p.quiet', null, so ? t('overCosts', { month: month(now()), a: digits(so), b: digits(n), n: digits(so + n) }) : t('overCost', { n: digits(n) })), sums([['sumGave', money(l.gave)], ...(earlier ? [['sumEarlier', money(earlier)]] : []), ['sumFee', '\u2212' + money(FEE * l.to)], ['sumAvail', money(net(a))]]), w.length ? h('p.quiet', null, t('notYet', { who: names(w), month: nextMonth() })) : ''];
}
function step3(a) {
  fromCheck = false;
  const paid = h('input', { type: 'text', maxlength: '80', autocomplete: 'off', autocapitalize: 'none', value: draft.paid }), cost = h('input', { type: 'text', inputmode: 'decimal', maxlength: '10', autocomplete: 'off', value: draft.amount }), msg = h('textarea', { rows: '5', maxlength: '400', placeholder: t('msgWait') }), live = h('div.live'), slip = h('div.slip'), redo = h('div.redo'), note = h('div.over'), gets = receivers(a).length; let mine = null;
  const f1 = field('paid', t('paid'), paid, t(a.species === 'cat' ? 'paidExCat' : 'paidEx')), f2 = field('cost', t('amount'), cost, t('amountEx')), f3 = field('msg', t(gets ? 'message' : 'message0'), msg, t('msgHint'));
  const draw = () => { write(a); keep(); if (msg.value !== draft.msg) msg.value = draft.msg; if (draft.msg.trim() && msg.getAttribute('aria-invalid') === 'true') f3.fail(''); msg.placeholder = t(draft.touched && draft.paid.trim() && amount(draft.amount) ? 'msgEmpty' : 'msgWait'); live.replaceChildren(postcard(a, { ...draft, at: Date.now() })); note.replaceChildren(...(amount(draft.amount) && over(a) ? overLines(a) : [])); const old = stale(), miss = !old && unsaid(); redo.replaceChildren(...(miss ? [h('p.quiet', null, t(miss.key || 'notSaid', miss))] : []), ...(old ? [h('p.error', { role: 'status' }, t('stale', old)), button(t('fixIt', old), () => { fixStale(old); draw(); }, 'btn.second')] : []), draft.touched ? button(t('rewrite'), () => { mine = draft.msg.trim() ? { msg: draft.msg, base: draft.base } : null; draft.touched = false; draw(); }, 'link') : mine ? button(t('undo'), () => { Object.assign(draft, mine, { touched: true }); mine = null; draw(); }, 'link') : ''); };
  // 금액은 다 쓰지 않은 값이면 기다리고, 틀린 값이면 바로 알린다
  paid.addEventListener('input', () => { draft.paid = paid.value; draw(); }); cost.addEventListener('input', () => { draft.amount = cost.value; draw(); const v = cost.value.trim(), d = v.replace(/^rm\s*/i, '').replace(/,/g, ''); if (v && !amount(v) && !/^r?m?\s*$/i.test(v) && !/^\d{0,6}(\.0?)?$/.test(d)) f2.fail(t('needAmount'), true); }); msg.addEventListener('input', () => { draft.msg = msg.value; draft.touched = true; mine = null; draw(); });
  const slipErr = alertBox('slip-e'), pick = h('input.sr', { type: 'file', accept: 'image/*', id: 'slip', onchange: async () => { if (!pick.files[0]) return; slipErr.textContent = ''; try { draft.receipt = (await forPostcard(pick.files[0])).blob; } catch { slipErr.textContent = t('badImage'); } pick.value = ''; keep(); slips(); } });
  let taken = null; // 방금 뺀 영수증. 되돌릴 수 있게 이 화면에 있는 동안 갖고 있는다
  const slips = () => { slip.classList.remove('big'); slip.replaceChildren(...(draft.receipt ? [h('div.slipbar', null, button(t('larger'), e => { const big = slip.classList.toggle('big'); e.target.textContent = t(big ? 'smaller' : 'larger'); }, 'link'), button(t('removeReceipt'), () => { taken = draft.receipt; draft.receipt = null; keep(); slips(); }, 'link')), h('img', { src: src(draft.receipt), alt: t('receipt') })] : [taken && h('div.slipbar', { role: 'status' }, h('p.quiet', null, t('receiptGone')), button(t('receiptBack'), () => { draft.receipt = taken; taken = null; slipErr.textContent = ''; keep(); slips(); }, 'link')), pick, h('label.btn.second', { for: 'slip' }, icon('plus'), t('addReceipt'))].filter(Boolean))); };
  live.classList.add('preview'); slips(); draw();
  return [h1(t(gets && !used(a) ? 's3' : 's30', { name: a.name }), t('s3sub')), h('div.two', null, h('form.form', { novalidate: true, onsubmit: e => { e.preventDefault(); const p = !named(draft.paid), c = !amount(draft.amount); if (checkAll([f1, p && t('needPaid')], [f2, c && t('needAmount')], [f3, !p && !c && !draft.msg.trim() && t('needMsg')])) go(`#/make/${a.id}/4`); } },
    f1, h('div', null, f2, note), h('div.field', null, h('p.label', null, t('receipt')), h('p.quiet', null, t(gets ? 'receiptHint' : 'receiptHint0')), slip, slipErr), f3, redo, h('div.row', null, h('button.btn', { type: 'submit' }, t('next')))), live)];
}
const toField = id => () => { const m = document.getElementById(id); m.focus({ preventScroll: true }); m.closest('.field').scrollIntoView({ block: 'start' }); };
function step4(a) {
  fromCheck = false;
  const l = receivers(a), next1 = supporters(a).filter(p => !l.includes(p)), part = over(a), gone = used(a), old = stale(), miss = !old && unsaid(), next = month(new Date(monthStart(now(), 1))), money1 = pot(a), sends = l.length > 0;
  const save = async e => { e.target.disabled = true; const { photo, w, h: hh, v, paid, amount: am, receipt, msg } = draft, c = await store.put('cards', { id: store.newId(), at: Date.now(), animal: a.id, photo, w, h: hh, v, paid: paid.trim(), amount: amount(am), receipt, msg: msg.trim(), to: l.length, part, used: gone, gave: sends ? money1.gave : 0, album: draft.album }); clearTimeout(later); await store.del('drafts', a.id); forget(a.id); draft = null; swap('#/done/' + c.id); };
  const editMsg = button(t('editMsg'), () => { fixAt(a, 3, toField('msg')); }, 'btn.second'), editCost = button(t('editCost'), () => fixAt(a, 3, toField('cost')), 'btn.second'), editPhoto = button(t('editPhoto'), () => { fromCheck = true; fixAt(a, 2); }, 'btn.second');
  // 글과 비용이 어긋나면 고치는 버튼을 앞에 두고, 그대로 보내려면 한 번 더 묻는다
  const fix = old && button(t('fixIt', old), () => { fixStale(old); keep(); const y = scrollY; render(); scrollTo(0, y); say(t('fixIt', old)); });
  return [h1(t(sends ? 's4' : 's40')), extra(a), h('div.two.check', null, h('div', null, postcard(a, { ...draft, at: Date.now() }), costs(a, new Date(), { ...draft, id: 'draft', at: Date.now(), animal: a.id, to: l.length, part, used: gone, gave: money1.gave }, true)), h('div.sendto', null,
    h('div', null, h('p', null, sends ? [h('span.label', null, t('to') + ' '), l.map(p => p.name).join(', ')] : t(next1.length ? 'toNoneNow' : 'toNone')), next1.length ? h('p.quiet', null, t('toLater', { who: next1.map(p => p.name).join(', '), month: next })) : null),
    old && h('p.error', { role: 'status' }, t('staleFix', old)), miss && h('p.quiet', null, t(miss.key || 'notSaid', miss)),
    h('div.row', null, old ? fix : button(l.length > 1 ? t('send', { n: l.length }) : t(sends ? 'send1' : 'send0'), save), editMsg, editPhoto, editCost),
    old && twice(h('div.stop'), t(sends ? 'anyway' : 'anyway0'), t('anywayAsk', old), t(sends ? 'anywayYes' : 'anywayYes0'), t('back'), save), sends ? h('p.quiet', null, t('how')) : null))];
}

const proof = c => c.receipt ? h('details.receipt', { ontoggle: e => { e.target.querySelector('span').textContent = t(e.target.open ? 'hideReceipt' : 'seeReceipt'); } }, h('summary', null, c.id === 'draft' && h('img.mini', { src: src(c.receipt), alt: '' }), h('span', null, t('seeReceipt'))), typeof c.receipt === 'string' && h('p.quiet', null, t('sampleItems')), h('img', { src: src(c.receipt), alt: t(typeof c.receipt === 'string' ? 'sampleReceipt' : 'receipt') })) : h('p.quiet', null, t('noReceipt', { who: store.get('animals', c.animal).carer }));
// 그달 비용 표. 항목마다 영수증 여부를 붙이고, 아래에 후원금으로 얼마를 냈고 얼마가 남았는지 적는다
const before = (a, d) => { // 지난달까지 쓰지 않고 남아 이번 달로 넘어온 후원금. 오래된 달부터 차례로 넘긴다
  const m = new Map(); for (const c of cards(a)) { const k = monthStart(new Date(c.at)); if (c.to && k < monthStart(d)) m.set(k, [...(m.get(k) || []), c]); }
  return [...m].sort((x, y) => x[0] - y[0]).reduce((n, [, l]) => Math.max(0, cents(n + afterFee(l.reduce((x, c) => c.gave > x.gave ? c : x)) - l.reduce((x, c) => x + c.amount, 0))), 0);
};
// 받은 돈에서 뺀 금액을 줄마다 오른쪽에 맞춘다
const sums = l => h('dl.sum', null, l.map(([k, v]) => h('div', null, h('dt', null, t(k)), h('dd', null, v))));
function costs(a, d, c0, mine) {
  const have = inMonth(a, d).reverse(), l = c0 && !have.some(c => c.id === c0.id) ? [...have, c0] : have, all = l.reduce((n, c) => n + amount(c.amount), 0), m = month(d);
  const most = l.reduce((x, c) => c.to && c.gave > (x?.gave || 0) ? c : x, null), paid = most && l.every(c => c.to), earlier = paid ? before(a, d) : 0, have1 = paid ? cents(earlier + afterFee(most)) : 0, rest = cents(have1 - all), short = paid && all > have1, got = paid && [['sumGave', money(most.gave)], ...(earlier ? [['sumEarlier', money(earlier)]] : []), ['sumFee', '\u2212' + money(FEE * most.to)]], title = !paid || short ? (l.length === 1 && !paid ? 'costH' : 'costPast') : mine ? 'paidH' : 'paidPast';
  return h('section', null, h2(t(title, { name: a.name, month: m })), h('dl.spent', null, l.map(c => h('div', null, h('dt', null, tie(c.paid.trim())), h('dd', null, money(amount(c.amount))), h('dd.proof', null, proof(c)))), l.length > 1 && h('div.total', null, h('dt', null, t('totalAll', { n: l.length, month: m })), h('dd', null, money(all)))),
    paid && (short ? h('div.over', null, h('p', null, t('covered', { n: digits(have1), all: digits(all) })), sums(got))
      : h('div.over', null, h('p', null, t(rest > 0 ? 'leftNow' : 'leftZero', { month: m, n: digits(rest) })), sums([...got, ['sumSpent', '\u2212' + money(all)]]), rest > 0 && h('p.quiet.kept', null, t('left', { name: a.name })))));
}
function done(id) {
  const c = store.get('cards', id), a = c && store.get('animals', c.animal); if (!a) return lost(); const m = month(new Date(c.at));
  return [h1(t((cards(a).some(x => x.at < c.at && sameMonth(new Date(x.at), new Date(c.at))) ? 'doneMore' : 'done') + (c.to > 1 ? '' : c.to ? '1' : '0'), { month: m, n: c.to }), t(c.to > 1 ? 'doneSub' : c.to ? 'doneSub1' : 'doneSub0', { n: c.to })), h('div.wide.solo', null, postcard(a, c)), h('div.row', null, link('#/card/' + id, t(c.to ? 'seeCard' : 'seeCard0'), 'btn'), link('#/', t('home'), 'btn.second')), h('section', null, h2(t(supporters(a).length ? 'doneAsk' : 'doneAsk0', { name: a.name })), h('p.sub', null, t('doneAskSub')), link('#/ask/' + a.id, t('ask', { name: a.name }), 'btn.second'))];
}

// ── 후원자와 지인이 보는 화면. 맨 위 줄은 데모에서만 보이며 돌보미 화면으로 돌아가는 길이다
const outsideBar = k => h('nav.steps', null, h('span.quiet', null, t(k)), link('#/', t('toCarer')));
const mixed = a => cards(a).some(c => c.album === 'sample') && cards(a).length > 1 && h('p.quiet', null, t('mixed'));
// 이 후원자가 받은 엽서인지: 엽서를 보내기 전에 시작했고 그달부터 받는 사람이어야 한다
const got = (p, c) => c.to > 0 && p.at < c.at && p.from <= c.at;
function card(id, viewer) {
  const c = store.get('cards', id), a = c && store.get('animals', c.animal); if (!a) return lost(); const all = cards(a), old = all.filter(x => x.at < c.at), p = viewer && store.get('people', viewer), before = p && !got(p, c);
  return [outsideBar(p || c.to ? 'supporter' : 'friend'), h1(t(old.some(x => sameMonth(new Date(x.at), new Date(c.at))) ? 'cardMore' : 'cardTitle', { name: a.name, month: month(new Date(c.at)) })), before && h('p.notice', null, t(c.to ? 'before' : 'beforeSaved', { name: a.name, who: a.carer, month: month(new Date(c.at)), next: month(new Date(p.from)) })), h('div.two.check', null, h('div', null, postcard(a, c), mixed(a), all[0].id !== c.id && !before && link('#/card/' + all[0].id, t('latest'))), h('div', null, costs(a, new Date(c.at), c, !before), p && link('#/thanks/' + p.id, t('mine1')))), old.length ? h('section', null, h2(t('earlier')), h('ul.thumbs', null, old.map(x => h('li', null, h('a', { href: '#/card/' + x.id }, h('img', { src: src(x.photo), alt: '' }), cardName(x, all)))))) : null];
}
const here = p => location.href.split('#')[0] + p;
function ask(id) {
  const a = store.get('animals', id); if (!a) return lost(); const url = here('#/support/' + id), text = t('askMsg', { name: a.name, who: a.carer, kind: t(a.species === 'cat' ? 'aCat' : 'aDog') }), heard = h('p.sr', { role: 'status' }), out = alertBox('copy-e'); let timer;
  const quote = h('blockquote', null, h('p', null, text), h('p.url', null, url));
  return [h('nav.steps', null, backTo('#/', 'home')), h1(t('askTitle', { name: a.name }), t('askSub')), h('div.wide', null, quote, h('div.row', null, button(t('copy'), async e => { const me = e.currentTarget; try { await navigator.clipboard.writeText(text + '\n' + url); me.style.minWidth = me.getBoundingClientRect().width + 'px'; out.textContent = ''; heard.textContent = me.textContent = t('copied'); clearTimeout(timer); timer = setTimeout(() => { me.textContent = t('copy'); heard.textContent = ''; }, 3000); } catch { out.textContent = t('copyFail'); getSelection().selectAllChildren(quote); } }), link('#/support/' + id, t('preview'), 'btn.second'), heard), out, h('p.quiet', null, t('linkNote')))];
}
function support(id) {
  const a = store.get('animals', id); if (!a) return lost(); const c = cards(a)[0]; const kept = store.get('drafts', 'give:' + id) || { id: 'give:' + id, at: 0, n: 20, who: '' }; let n = kept.n; const fee = h('p.quiet', { 'aria-live': 'polite' }), btn = h('button.btn', { type: 'submit' }), who = h('input', { type: 'text', maxlength: '40', autocomplete: 'given-name' }), f = field('who', t('yourName'), who, t('nameHint', { name: a.name, who: a.carer })), err = alertBox('many'), mine = supporters(a).filter(p => p.self), spent = c && costs(a, new Date(c.at), c);
  who.value = kept.who; who.addEventListener('input', () => { kept.who = who.value; store.put('drafts', kept); });
  const draw = () => { fee.textContent = t('fee', { all: n, rest: n - FEE, name: a.name }); btn.textContent = t('give', { n }); }; draw();
  const body = h('div.form', { hidden: mine.length > 0 }, h('fieldset.field', null, h('legend', null, t('howMuch')), h('p.quiet', null, t('rm')), radios('amount', [20, 30, 50].map(x => [x, 'RM' + x]), n, v => { n = kept.n = v; store.put('drafts', kept); draw(); }, 'chips'), h('div.under', null, fee, h('p', null, t('plan')), !spent?.querySelector('.kept') && h('p.quiet', null, t('left', { name: a.name })))), f, h('div.under', null, btn, h('p.quiet', null, t('payLine'))), err);
  return [outsideBar('friend'), h1(t('supTitle', { name: a.name, kind: t(a.species === 'cat' ? 'aCat' : 'aDog') }), a.about), a.sample && h('p.quiet.unit', null, t('madeUp', { name: a.name })), c && h('div.phone.jump', null, button(t(mine.length ? 'supMine' : 'supH'), () => glide(root.querySelector('main form'), 'start'), mine.length ? 'btn.second' : 'btn')), h(c ? 'div.two' : 'div.wide', null, h('div', null, h('p', null, t(c?.to ? 'supPromise' : 'supPromise0', { who: a.carer, name: a.name, month: c && month(new Date(c.at)) })), c && h('div.live', null, postcard(a, c), mixed(a), spent)),
    h('form.form', { novalidate: true, onsubmit: async e => { e.preventDefault(); const same = who.value.trim().toLowerCase(); if (!f.fail(!same ? t('needYour') : mine.some(p => p.name.toLowerCase() === same) && t('sameName', { who: who.value.trim(), name: a.name }))) return; const recent = (store.get('drafts', 'support-times')?.times || []).filter(x => Date.now() - x < 36e5); /* 중단한 후원도 센다 */ if (recent.length >= 3) { err.textContent = t('tooMany'); return; } const p = await store.put('people', { id: store.newId(), at: Date.now(), animal: id, name: who.value.trim(), amount: n, self: true, from: monthStart(now(), thisMonth(a) ? 1 : 0) }); await store.put('drafts', { id: 'support-times', at: 0, times: [...recent, Date.now()] }); await store.del('drafts', kept.id); fresh = p.id; go('#/thanks/' + p.id); } },
      h2(t(mine.length ? 'supMine' : 'supH')), mine.map(p => h('div.have', null, h('p', null, t('already', { who: p.name, name: a.name, n: p.amount })), link('#/thanks/' + p.id, t('mySupport')))), mine.length ? button(t('another'), e => { e.target.hidden = true; body.hidden = false; who.focus(); }, 'btn.second') : null, body))];
}
let fresh = null; // 방금 시작했을 때만 감사 제목을 쓰고, 다시 열면 후원 내역으로 보인다
function thanks(id) {
  const isNew = fresh === id; fresh = null;
  const p = store.get('people', id), a = p && store.get('animals', p.animal); if (!a) return lost(); const c = cards(a)[0], last = cards(a).find(x => got(p, x)), box = h('div.stop');
  twice(box, t('stop'), t('stopAsk', { n: p.amount, name: a.name }), t('stop'), t('keepSupport'), async () => { await store.del('people', id); const m = document.querySelector('main'); m.replaceChildren(outsideBar('friend'), h1(t('stopped'), t('stoppedSub', { name: a.name })), link('#/support/' + a.id, t('seePage', { name: a.name }), 'btn')); m.querySelector('h1').focus(); }, t('keepLink'));
  return [outsideBar('supporter'), h1(t(isNew ? 'thanks' : 'mineTitle', { name: a.name }), t(last ? 'gotSub' : 'thanksSub', { who: p.name, n: p.amount, month: month(new Date(last ? last.at : p.from)) })), h('div.under', null, last && h('p', null, t('charged')), h('p', null, t('planAgain'))), h('div.row', null, c && link('#/card/' + c.id + '/' + id, t('latest'), 'btn'), link('#/support/' + a.id, t('seePage', { name: a.name }), 'btn.second')), box];
}
function credits() {
  const tight = s => s.replace(/ /g, '\u00a0').replace(/-/g, '\u2011');
  const ul = h('ul.credits'); fetch('data/sample.json').then(r => r.json()).then(l => ul.append(...l.map(p => h('li', null, h('img', { src: `sample/${p.id}.jpg`, alt: '', loading: 'lazy' }), h('p', null, link(p.page, p.title), h('span.quiet', null, p.author + ', ', p.license_url ? link(p.license_url, tight(p.license)) : tight(p.license)))))));
  return [h('nav.steps', null, backTo('#/', 'home')), h1(t('credits'), t('creditsSub')), ul, h('section', null, h2(t('software')), h('ul.plain', null, h('li', null, 'SigLIP 2 base patch16-224 (Google), ', link('licences/apache-2.0.txt', 'Apache License 2.0')), h('li', null, t('modelChanged')), h('li', null, 'ONNX Runtime Web (Microsoft), ', link('licences/onnxruntime.txt', 'MIT License'))))];
}
const lost = () => [h1(t('lost'), t('lostSub')), link('#/', t('home'), 'btn')];

const VIEWS = { '': home, new: () => newAnimal(), edit: newAnimal, make, done, card, ask, support, thanks, credits };
function render() {
  if (!history.state?.trail) { const was = last?.trail || []; history.replaceState({ trail: [...(swapped ? was.slice(0, -1) : was), location.hash || '#/'].slice(-60) }, ''); } swapped = false;
  stop?.(); stop = null; const [, name = '', ...rest] = location.hash.split('/'), outside = ['card', 'support', 'thanks'].includes(name);
  const main = h('main.v-' + (name || 'home'), null, (VIEWS[name] || lost)(...rest));
  root.replaceChildren(h('header.top', null, h('a.brand', { href: outside ? location.hash || '#/' : '#/' }, svg('0 0 24 24', '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M13 8v8M16 13h3M16 16h3"/><path d="M16.5 8h2.5v2.5h-2.5z"/>', 'icon', 22), t('brand')), h('p.demo', null, t('demo'))), main);
  document.title = (main.querySelector('h1')?.textContent || '') + ' | ' + t('brand'); last = { trail: [...history.state.trail.slice(0, -1), location.hash || '#/'] }; history.replaceState(last, ''); scrollTo(0, 0); if (render.again) main.querySelector('h1')?.focus({ preventScroll: true }); render.again = true; const f = after; after = null; f?.();
}
document.documentElement.lang = lang; addEventListener('hashchange', render); await store.start(seed); render();
