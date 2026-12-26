// 문구별 최댓값으로 순위를 매기고 거의 같은 사진은 한 장만 남긴다. 규칙 비교는 model-test/concept_contrast.py에 있다.
export const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
export const SAME = .9;    // 같은 장면으로 보는 유사도
export const REUSED = .95; // 이미 보낸 사진으로 보는 유사도
const FAR = .025, EATS = .04; // 휴식은 1등보다 이만큼 낮은 사진과 먹는 모습에 뚜렷하게 가까운 사진을 빼고, 5장보다 적게 보이기도 한다. 비교는 model-test/rest_cut.mjs에 있다
const OTHER = .018;        // 개와 고양이를 가르는 차이
export const decode = s => new Float32Array(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer);
export function parseKinds(j) {
  const d = o => ({ dog: o.dog.map(decode), cat: o.cat.map(decode) });
  return { quality: d(j.quality), kinds: j.kinds.map(k => ({ id: k.id, group: k.group, ...d(k) })) };
}
export function top(photos, set, kindId, species = 'dog', n = 5, same = SAME) {
  const k = set.kinds.find(x => x.id === kindId), [good, bad] = set.quality[species], other = set.quality[species === 'dog' ? 'cat' : 'dog'];
  // 행복, 돌봄, 휴식 같은 넓은 말은 아무 사진에나 조금씩 맞으므로, 다른 컨셉에 고루 맞는 만큼을 뺀다. 휴식은 절반만 빼고, 먹는 모습도 함께 뺀다
  const cut = { happy: 1, loved: 1, rest: .5 }[kindId] || 0, wide = cut ? set.kinds.filter(x => x.group === 'concept' || kindId === 'rest' && x.id === 'eat') : [], fit = (x, v) => Math.max(...x[species].map(t => dot(v, t)));
  // 등록한 동물이 아닌 쪽에 뚜렷하게 가까운 사진은 맨 뒤로 보낸다
  const wrong = v => (dot(v, other[0]) + dot(v, other[1]) - dot(v, good) - dot(v, bad)) / 2 > OTHER;
  const score = v => fit(k, v) + (k.group === 'concept' ? .2 * (dot(v, good) - dot(v, bad)) : 0) - (cut ? cut * wide.reduce((n, x) => n + fit(x, v), 0) / wide.length : 0) - (wrong(v) ? 1 : 0); // 컨셉은 밝고 선명한 사진을 앞에
  const list = photos.map(p => ({ p, s: score(p.v) })).sort((a, b) => b.s - a.s), keep = [];
  const eat = kindId === 'rest' && set.kinds.find(x => x.id === 'eat'), off = x => eat && (list[0].s - x.s > FAR || fit(eat, x.p.v) - fit(k, x.p.v) > EATS);
  for (const x of [...list.filter(x => !off(x)), ...list.filter(off).slice(0, 2)]) { if (off(x) && keep.length > 1) break; if (keep.every(q => dot(q.v, x.p.v) < same)) keep.push(x.p); if (keep.length === n) break; }
  return keep;
}
