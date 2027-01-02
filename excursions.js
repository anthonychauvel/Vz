// Les grandes excursions à la journée, à leur vraie place. Elles sont souvent loin de la ville de départ : une recherche « près du centre »
// tombe sur une rue ou un quartier du même nom (Montserrat près de Barcelone). [longitude, latitude], noms sans accents.
export const EXCURSIONS = {
  'montserrat': [1.8376, 41.5934], 'pont du gard': [4.5355, 43.9473], 'moulins de zaanse schans': [4.8168, 52.474], 'zaanse schans': [4.8168, 52.474], 'harry potter studio': [-0.4182, 51.6903], 'stonehenge': [-1.8262, 51.1789],
  'falaises de moher': [-9.4256, 52.9719], 'potsdam': [13.0385, 52.4042], 'kutna hora': [15.2636, 49.9449], 'grottes de postojna': [14.2037, 45.7826], 'cap sounion': [24.0246, 37.6503], 'abou simbel': [31.6258, 22.3372],
  'cercle d or': [-20.1199, 64.3271], 'blue lagoon': [-22.4495, 63.8804], 'mont fuji': [138.733, 35.3949], 'miyajima': [132.3198, 34.296], 'nara': [135.8398, 34.689], 'marche flottant': [99.9594, 13.5198], 'delta du mekong': [106.365, 10.3541],
  'versailles': [2.1204, 48.8049], 'neuschwanstein': [10.7498, 47.5576], 'auschwitz birkenau': [19.2034, 50.0266], 'mine de sel de wieliczka': [20.0556, 49.9833], 'monastere de rila': [23.3403, 42.1333], 'chateau de bran': [25.3672, 45.5149],
  'canyon de matka': [21.2985, 41.9519], 'garni geghard': [44.7303, 40.1125], 'jiufen': [121.8452, 25.1099], 'grande muraille': [116.5704, 40.4319], 'armee de terre cuite': [109.2785, 34.3841], 'kennedy space center': [-80.6819, 28.5236],
  'lac de come': [9.0823, 45.8144], 'chutes de kravica': [17.6085, 43.156], 'cap spartel grottes d hercule': [-5.9393, 35.76], 'pompei': [14.4848, 40.7489], 'vesuve': [14.4262, 40.8214], 'etna': [15.0003, 37.6994], 'jerash': [35.891, 32.276],
  'cap de bonne esperance': [18.474, -34.3568], 'dmz': [126.74, 37.8895], 'lac rose': [-17.2344, 14.8383], 'ait ben haddou': [-7.1319, 31.047], 'palais de knossos': [25.1631, 35.298], 'gorges de samaria': [23.9183, 35.3083], 'mont batur': [115.375, -8.2421],
  'iles phi phi': [98.7784, 7.7407], 'prambanan': [110.4915, -7.752], 'borobudur': [110.2038, -7.6079], 'husavik': [-17.3389, 66.0449], 'jokulsarlon': [-16.179, 64.0482], 'vallee des rois': [32.6014, 25.7402], 'mitad del mundo': [-78.4558, -0.0022]
};
const n0 = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), VAGUE = /^(?:(?:visite|excursion|journee|monastere|abbaye|sanctuaire|ruines|site|guidee?|a|au|aux|de|du|des|la|le|les|l|d)\s+)+/;
// la vraie place d’une excursion connue, si elle est à une distance crédible de l’étape (350 km)
export function excursion(nom, p, dist) { const n = n0(nom), e = EXCURSIONS[n] || EXCURSIONS[n.replace(VAGUE, '')]; if (e) return dist(e, p) < 350000 ? e.slice() : null;
  // « De Naples : Pompéi », « Billet coupe-file Pompéi » : le nom connu est au milieu de la phrase, et le lieu est proche
  const m = ' ' + n + ' ', k = Object.keys(EXCURSIONS).filter(k => k.length > 4 && m.includes(' ' + k + ' ') && dist(EXCURSIONS[k], p) < 90000 && dist(EXCURSIONS[k], p) > 4000).sort((a, b) => b.length - a.length)[0]; return k ? EXCURSIONS[k].slice() : null; }
