// La fiche d’un lieu, comme dans Vezoria : photo et résumé (Wikipédia), horaires, site, téléphone, accès (OpenStreetMap).
// Gardée 30 jours sur le téléphone, donc lisible hors ligne. Lecture des horaires : même code que Vezoria.
import { overpass } from './trajets.js?v=15';
const OH_D = ['Mo','Tu','We','Th','Fr','Sa','Su'], OH_M = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
// horaires OpenStreetMap (« Mo-Fr 09:00-18:00; Sa 10:00-17:00; Su off ») → plages du jour donné ; null = inconnu
export function ohDay(oh, iso){
  if(!oh) return null; oh = String(oh).trim(); if(oh === '24/7') return ['00:00-24:00'];
  const dt = new Date(iso + 'T12:00:00'), wd = (dt.getDay() + 6) % 7, mo = dt.getMonth();
  let res = null, any = false;
  for(let rule of oh.split(';').map(s=>s.trim()).filter(Boolean)){
    rule = rule.replace(/\s*"[^"]*"\s*/g, ' ').trim();
    if(/^PH\b|^SH\b/.test(rule)) continue;
    // mois (« Apr-Oct ») en tête de règle
    const mm = rule.match(/^((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:-(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec))?(?:,(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:-(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec))?)*)\s*:?\s*/);
    if(mm){ const ok = mm[1].split(',').some(p=>{ const [a, b] = p.split('-').map(x=>OH_M.indexOf(x)); return b == null ? mo === a : a <= b ? mo >= a && mo <= b : mo >= a || mo <= b; }); rule = rule.slice(mm[0].length); if(!ok) continue;
      const dd = rule.match(/^(\d{1,2})(?:-(\d{1,2}))?(?=\s|$)/);   // « Dec 25 off » : un jour précis du mois
      if(dd){ const a = +dd[1], b = dd[2] ? +dd[2] : a, dn = dt.getDate(); if(dn < a || dn > b) continue; rule = rule.slice(dd[0].length).trim(); any = true; if(/^(off|closed)\b/i.test(rule)){ res = []; continue; } const tr = rule.match(/\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}\+?/g); if(tr) res = tr.map(x=>x.replace(/\s/g, '')); continue; } }
    const dm = rule.match(/^((?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?(?:\[[^\]]*\])?(?:,(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?(?:\[[^\]]*\])?)*)\s*/);
    let hit = true;
    if(dm){ hit = dm[1].replace(/\[[^\]]*\]/g, '').split(',').some(p=>{ const [a, b] = p.split('-').map(x=>OH_D.indexOf(x)); return b == null ? wd === a : a <= b ? wd >= a && wd <= b : wd >= a || wd <= b; }); rule = rule.slice(dm[0].length); }
    else if(!/^\d/.test(rule) && !/^(off|closed)$/i.test(rule)) continue;   // forme inconnue : ignorée
    if(!hit) continue;
    any = true;
    if(/^(off|closed)\b/i.test(rule)){ res = []; continue; }
    const tr = rule.match(/\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}\+?/g); if(tr) res = tr.map(x=>x.replace(/\s/g, ''));
  }
  return any ? (res || []) : null;
}
export const ohNow = (ranges, hm) => (ranges || []).some(r=>{ const [a, b] = r.replace('+', '').split('-'); return hm >= a.padStart(5, '0') && hm < (b === '24:00' ? '24:00' : b.padStart(5, '0')); });

const lire = k => { try { return JSON.parse(LS.getItem(k)); } catch (e) { return null; } }, ranger = (k, v) => { try { LS.setItem(k, JSON.stringify(v)); } catch (e) {} };
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), VIDES = new Set('de du des la le les l d et a au aux en the of and di del della von der die das el los las san saint sainte st ste'.split(' ')), mots = x => norm(x).replace(/[^a-z0-9]+/g, ' ').split(' ').filter(z => z.length > 1 && !VIDES.has(z));
// l’article doit vraiment parler de CE lieu, jamais de la commune ou du quartier
const accord = (nom, titre) => { const n = mots(nom), t = new Set(mots(titre)); return n.length ? n.filter(z => t.has(z)).length / n.length : 0; };
// une activité réservée (« Les Trésors de Rome ») n’est pas un fait d’histoire : ni le sac de Rome, ni une bataille, et le nom de la ville seul ne suffit pas
const FAIT = /^(bataille|sac|siege|prise|campagne|guerre|liberation|chute|attentat|massacre|incendie|traite|revolution|revolte|expedition|operation|conference|seisme|tremblement|election|occupation|insurrection|marche sur|histoire)\b/;
const juste = (l, t) => { const a = accord(l.nom, t); if (!l.act) return a; if (FAIT.test(norm(t))) return 0; const V = new Set(mots(l.vil)), n = mots(l.nom).filter(z => !V.has(z)); return n.length ? accord(n.join(' '), t) : a; };
const cherche = l => { const V = new Set(mots(l.vil)), n = mots(l.nom).filter(z => !V.has(z)); return l.act && n.length ? n.join(' ') : l.nom; };
const json = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error('http ' + r.status); return r.json(); }, wk = (lg, q) => json(`https://${lg}.wikipedia.org/w/api.php?${q}&format=json&origin=*`);
const lien = w => { let m = String(w || '').match(/^https?:\/\/(\w+)\.wikipedia\.org\/wiki\/(.+)$/); if (m) return { lg: m[1], t: decodeURIComponent(m[2]).replace(/_/g, ' ') }; m = String(w || '').match(/^(\w{2,3}):(.+)$/); return m ? { lg: m[1], t: m[2] } : null; };
export const url = u => /^https?:\/\//i.test(String(u || '')) ? String(u) : '';
const loin = (a, b) => Math.hypot((a[0] - b[0]) * Math.cos(a[1] * Math.PI / 180), a[1] - b[1]) * 111;
async function wiki(l, w) { const page = async (lg, t) => Object.values(((await wk(lg, 'action=query&prop=pageimages|extracts|langlinks&piprop=thumbnail&pithumbsize=640&exintro=1&explaintext=1&exsentences=4&lllang=fr&redirects=1&titles=' + encodeURIComponent(t))).query || {}).pages || {})[0];
  if (w && l.act && FAIT.test(norm(w.t))) w = null;
  if (!w) { const g = await wk('fr', `action=query&list=geosearch&gsradius=${l.exc ? 3000 : 1500}&gslimit=20&gscoord=${l.p[1].toFixed(5)}|${l.p[0].toFixed(5)}`).catch(() => null), b = (((g || {}).query || {}).geosearch || []).map(x => ({ t: x.title, f: juste(l, x.title), d: x.dist })).filter(x => x.f >= .5).sort((a, b) => b.f - a.f || (l.act ? a.t.length - b.t.length : 0) || a.d - b.d)[0]; if (b) w = { lg: 'fr', t: b.t }; }
  if (!w) { const s = await wk('fr', 'action=query&generator=search&gsrlimit=10&prop=coordinates&colimit=20&gsrsearch=' + encodeURIComponent(cherche(l))), b = Object.values((s.query || {}).pages || {}).map(x => ({ t: x.title, f: juste(l, x.title), c: (x.coordinates || [])[0] })).filter(x => x.c ? x.f >= .6 && loin(l.p, [+x.c.lon, +x.c.lat]) < 30 : x.f >= .99 && mots(l.nom).length > 1).sort((a, b) => b.f - a.f || a.t.length - b.t.length)[0]; if (b) w = { lg: 'fr', t: b.t }; }
  if (!w) return {}; let d = await page(w.lg, w.t); const ll = d && (d.langlinks || [])[0]; if (w.lg !== 'fr' && ll && ll['*']) { const f = await page('fr', ll['*']).catch(() => null); if (f && f.extract) { d = { ...f, thumbnail: f.thumbnail || d.thumbnail }; w = { lg: 'fr', t: ll['*'] }; } }
  return d && d.extract ? { txt: d.extract.slice(0, 700), wl: w.lg, wt: d.title || w.t, img: d.thumbnail ? d.thumbnail.source : '' } : {}; }
async function osm(l) { const E = (await overpass(`[out:json][timeout:20];nwr(around:90,${l.p[1].toFixed(5)},${l.p[0].toFixed(5)})["name"];out tags 60;`, 22000)).elements.map(e => e.tags || {}), L = E.map(t => ({ t, f: Math.max(...['name', 'name:fr', 'name:en', 'official_name'].map(k => t[k] ? Math.min(accord(l.nom, t[k]), accord(t[k], l.nom) + .3) : 0)) })).filter(x => x.f >= .6).sort((a, b) => b.f - a.f || !!b.t.opening_hours - !!a.t.opening_hours), v = (...K) => { for (const x of L) for (const k of K) if (x.t[k]) return x.t[k]; return ''; };
  return L.length ? { oh: v('opening_hours'), web: v('website', 'contact:website', 'url'), tel: v('phone', 'contact:phone'), wc: v('wheelchair'), fee: v('fee'), wiki: v('wikipedia') } : {}; }
// une activité dont la fiche vient d’une ancienne recherche sur le seul nom (l’île de Montserrat pour le monastère) : on la redemande
export const connue = l => { const c = lire('labo-info-' + l.id); return c && (!l.act || c.v === 4 && (!c.p || loin(c.p, l.p) < .5)) ? c : l.info || null; }; const cours = {};
// maj(infos) est rappelée à chaque nouvelle information : d’abord le texte et la photo, puis les horaires
export function infos(l, maj, neuf) { const k = 'labo-info-' + l.id, c = connue(l); if (c) maj(c, !(neuf || !c.fait || Date.now() - c.ts > 30 * 864e5)); if (c && c.fait && !neuf && Date.now() - c.ts < 30 * 864e5) return Promise.resolve(c); if (!navigator.onLine) { maj(c || {}, true); return Promise.resolve(c); }
  if (cours[k]) return cours[k].then(i => { maj(i, true); return i; }); return cours[k] = (async () => { let I = { ...(c || {}) }, ok = 0; try { const w = await wiki(l, lien(l.w)); ok++; I = { ...I, ...w }; maj(I, false); } catch (e) {} try { const o = await osm(l); ok++; for (const x in o) if (o[x]) I[x] = o[x]; if (!I.txt && o.wiki) Object.assign(I, await wiki(l, lien(o.wiki)).catch(() => ({}))); } catch (e) { if (e.errors && e.errors.some(x => x.message === 'vide')) ok++; } I.v = 4; I.p = l.p; I.ts = Date.now(); I.fait = ok === 2 ? 1 : 0; ranger(k, I); maj(I, true); return I; })().finally(() => { delete cours[k]; }); }

// seulement la photo (Wikipédia), sans interroger la carte : pour les souvenirs d’exemple
export async function photo(l) { const c = connue(l); if (c && c.img) return c.img; const w = await wiki(l, lien(l.w)); if (w.img) ranger('labo-info-' + l.id, { ...(c || {}), ...w, v: 4, p: l.p, ts: Date.now(), fait: 0 }); return w.img || ''; }
