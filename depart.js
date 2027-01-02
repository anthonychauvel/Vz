// Démarrage : on attend le rangement, puis le voyage de Vezoria s’il y en a un, puis la carte.
const leve = window.LEVE = () => document.body.classList.remove('charge'); setTimeout(leve, 9000);   // jamais bloqué, même sans réseau
if (window.PONT) { const b = document.getElementById('b-ret'); b.hidden = false; b.onclick = () => window.PONT.ferme(); }
await window.PRET;
if (window.PONT) { const { convertit } = await import('./voyage.js?v=27'); try { const { traces, ...v } = convertit(window.PONT.fiches()); window.VOYAGE = v; LS.setItem('labo-traces-' + v.id, JSON.stringify(traces)); document.title = v.titre; } catch (e) { console.warn(e); window.PONT.vide(); } document.body.classList.add('pont'); }
try { await import('./labo.js?v=91'); } catch (e) { leve(); throw e; }
