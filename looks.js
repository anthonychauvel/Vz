// Les 12 personnages au choix : trois corps de Quaternius (CC0), habillés et coiffés autrement. f = le modèle, c = ses couleurs.
const H = (haut, pull, sac, bas, peau, cheveux) => ({ f: 'voyageur', c: { LightGreen: haut, Green: bas, Brown: sac, Brown2: '#4a3220', Skin: peau, Hair: cheveux, Eyebrows: cheveux, Grey: pull } }), F = (haut, bas, pied, peau, cheveux) => ({ f: 'voyageuse', c: { White: haut, Grey: bas, Hair_Brown: cheveux, Hair_Blond: cheveux, Orange: pied, Skin: peau } }), G = (pull, col, bas, peau, ombre) => ({ f: 'voyageur-2', c: { Red_Dark: col, LightBrown: pull, White: '#f1f4f8', LightBlue: bas, Skin: peau, Skin_Darker: ombre } });
export const LOOKS = [
  H('#f97316', '#5b6472', '#8a5a2b', '#2b4778', '#dda17c', '#3b2416'), F('#0d9488', '#28395c', '#f1f4f8', '#e2ab88', '#5a3218'), G('#7c3aed', '#e2e8f0', '#1f3a68', '#a86f4a', '#96613f'),
  F('#e11d48', '#1f2937', '#fde68a', '#8d5a3b', '#1c1210'), H('#16a34a', '#334155', '#1f2937', '#78716c', '#7a4a2e', '#17100d'), F('#facc15', '#1d4ed8', '#ffffff', '#f0c3a2', '#d9a441'),
  G('#0ea5e9', '#0f172a', '#57534e', '#f0c3a2', '#dcae8c'), H('#dc2626', '#1e293b', '#57534e', '#111827', '#f0c3a2', '#b4561f'), F('#a855f7', '#f1f5f9', '#14213d', '#c98a62', '#2b1a12'),
  G('#f59e0b', '#ffffff', '#14532d', '#6b4027', '#5b3520'), H('#f1f5f9', '#0d9488', '#b45309', '#1d4ed8', '#c98a62', '#a8a29e'), F('#1d4ed8', '#9f1239', '#f1f4f8', '#f0c3a2', '#b4441f')
];
