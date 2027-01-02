// Démarrage : on attend le rangement, puis le voyage de Vezoria s’il y en a un, puis la carte.
await window.PRET;
if (window.PONT) { const { convertit } = await import('./voyage.js?v=26'); try { const { traces, ...v } = convertit(window.PONT.fiches()); window.VOYAGE = v; LS.setItem('labo-traces-' + v.id, JSON.stringify(traces)); document.title = v.titre; } catch (e) { console.warn(e); window.PONT.vide(); } document.body.classList.add('pont'); }
await import('./labo.js?v=82');
