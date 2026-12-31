# Labo du globe

Essais hors de Vezoria : globe à nous, bâtiments coloriés, objets 3D. Voyage de démo, aucun vrai carnet, aucune clé, pas d'Esri.

Cloudflare Pages : aucun framework, aucune commande de build, dossier de sortie `/`.

- `labo.js` : le code ; `avion.js` : le modèle 3D ; `data/` : image de la Terre, pays, villes ; `vendor/` : MapLibre et Three.js
- Terre : NASA Blue Marble. Pays et villes : Natural Earth (domaine public)
- Encore chargé par internet : plan des rues (OpenFreeMap), satellite proche (EOxCloudless 2016, CC BY 4.0), trajet à pied (routing.openstreetmap.de), forme des bâtiments (OpenStreetMap, Overpass)
- Personnage : « Adventurer » de Quaternius (CC0). Photos aériennes de près : IGN, swisstopo, PNOA, PDOK, USGS, GSI (libres, voir `orthos.js`)
- Véhicules : Michael van Bonn, [3dcity.live](https://3dcity.live), CC BY 4.0 (couleurs changées, fichiers allégés)
- Hors ligne : `sw.js` et `hors-ligne.js`. L’utilisateur télécharge seulement les villes de son voyage (OpenFreeMap : 3 000 morceaux, 50 Mo, 4 demandes à la fois au plus)
- Transports publics : `transports.js`, une petite base par ville (tracés et arrêts d’OpenStreetMap, ODbL), sans horaires
- Simulation : `simu.js` (choix jour par jour), `voyage.js` (lecture de l’export Vezoria sur le téléphone), `moteur3d.js` (toute la 3D, chargée seulement ici). `live.js` : voyageurs en images. Personnages : Quaternius (CC0). Aéroports : OurAirports (domaine public)
