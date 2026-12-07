# Note de passation : teaser vidéo Vaso Shop (à refaire sur le MSI)

## Contexte

Un teaser de 30 s (1920 x 1080, 30 i/s), destiné à être diffusé **en boucle en boutique**, a été
produit sur un vieux portable (Intel HD 4000, sans WebGL utilisable en automatisation).
Le résultat est correct, mais le propriétaire veut des améliorations qui demandent de
**recalculer les vases 3D**. Le MSI a une vraie carte graphique : c'est la machine adaptée.

Tout le kit est dans ce dossier `teaser/` du dépôt vaso-shop :

| Fichier | Rôle |
|---|---|
| `cards.mjs` | Génère les cartons PNG (fond, textes t1 à t6, carton final avec QR code) |
| `compose.sh` | Montage ffmpeg : minutage, fondus, musique (lire ce script en premier) |
| `capture.mjs` | Capture image par image des vases 3D (horloge Playwright figée) |
| `size.mjs` | Image fixe de la scène « Se rendre compte de la taille » |
| `lib.mjs` | Fonctions communes (navigateur, clics, mise en plein cadre du canvas) |
| `assets/klm-calma-extrait.mp3` | Musique : « Klm – Calma », première minute (extrait utilisé : 0:12 à 0:42) |
| `assets/qrcode-vaso-shop.png` | QR code vérifié, il mène à la boutique |
| `work/` | Images de travail, ignorées par Git |

Les photos de vases réels viennent de `public/images/hero/`, le logo de
`src/assets/shop/workshop-vaso.png`.

## Déroulé actuel (à conserver dans l'esprit)

| Temps | Séquence |
|---|---|
| 0 – 5,5 s | Photos réelles en fondu dans un médaillon + « Des vases imprimés en 3D » |
| 5,5 – 12 s | Vases générés en 3D + « Chaque vase est généré aléatoirement », puis « Une forme unique » |
| **12 s** | **Temps fort de la musique** (0:24 du morceau) : changements de couleur toutes les 1,02 s |
| 12 – 19,2 s | « Du PLA produit en France » (Loire-Atlantique, près de Nantes), puis « Issu de l'amidon de maïs » |
| 19,2 – 24,5 s | Scène de comparaison de taille (mur de briques, bouteille, verre Duralex) + « Visualisez sa taille » |
| 24,5 – 30 s | Carton final : logo, « Atelier VASO », mrklm.github.io/vaso-shop, photos, QR code, « Musique : Klm – Calma » |

Fondu au noir au début et à la fin (lecture en boucle). Musique : fondu d'entrée 0,8 s, de sortie 2,5 s.

## Retours du propriétaire à appliquer

1. **Les vases tournent beaucoup trop vite** : ils doivent tourner **lentement**, pour qu'on
   apprécie les textures. Cible : environ un tour en 20 à 30 s.
   - **Cause identifiée** : `capture.mjs` fige l'horloge (`page.clock`) et avance de 33 ms par
     image, mais le moteur 3D (React Three Fiber) calcule le `delta` de rotation avec le temps
     **réel**. Chaque image prenait 2 à 5 s de calcul, d'où une rotation de 40 à 60° par image.
     Patcher `performance.now()` pour le caler sur `Date.now()` provoque une récursion infinie
     dans l'horloge Playwright : piste abandonnée.
   - **Solution recommandée sur le MSI** : ne plus figer l'horloge. Rendre en **temps réel** avec
     la carte graphique et **filmer l'écran** (OBS, ou `ffmpeg -f x11grab` / `gdigrab` sous
     Windows) d'une fenêtre Chrome en plein écran, ou utiliser l'enregistrement vidéo de
     Playwright si la qualité suffit. La rotation du site est alors à sa vitesse normale.
     L'aperçu couleur (`.viewer-3d-preview`) tourne à `0.8 * 0.35` rad/s, soit un tour en
     22 s environ : c'est la vitesse lente souhaitée.
   - Vérifier la vitesse obtenue avant de tout produire, sur 2 ou 3 secondes de test.
2. **Plus de vases différents** : aujourd'hui, 4 vases dans la séquence de génération et un seul
   pendant les couleurs. Proposition : un vase différent à chaque couleur (7 de plus), tout en
   gardant une rotation lente. Tenir compte du compromis entre le nombre de vases et le temps
   pour apprécier chacun. Avec la musique, environ 1 s par vase pendant les couleurs et 1,5 à 2 s
   avant le temps fort.
3. **Texte** : « Votre vase n'existe qu'une fois » remplacé par « Générez un vase unique »
   (**déjà fait** dans `cards.mjs`, carton t3).
4. **La plaque « Visualisez sa taille » tremblait** : c'était le zoom `zoompan` de ffmpeg sur
   l'image de taille, arrondi au pixel entier. **Déjà corrigé** dans `compose.sh` : agrandissement
   en 7680 px avant `zoompan`, puis retour en 1920. Vérifier à l'œil sur le rendu final.
5. **Sous-titre de la plaque « Visualisez sa taille »** : « À côté d'une bouteille et d'un
   verre, avant de commander » ne convient pas, il est trop précis. Il faut une formule plus
   générale, par exemple « Par rapport à des objets du quotidien ». Le propriétaire a proposé
   « Visualiser la taille par rapport à des objets du quotidien ».
   (**Déjà fait** dans `cards.mjs`, plaque de la scène de taille.)

## Comment fonctionne la capture actuelle (si vous la réutilisez)

- Le site tourne en **serveur de développement** (`npx vite --port 5199 --strictPort`) : `capture.mjs`
  importe `/vaso-shop/src/store/vase-store.ts` dans la page pour appeler
  `useVaseStore.getState().randomize()`. Cela change de vase **sans recharger la page**.
- Le parcours : « Commencer », puis « Commander ce modèle », puis la réponse « non » à la question
  soliflore si elle est posée, puis « Je valide ce modèle », puis le clic sur un coloris
  (bouton portant le nom de la couleur, ex. « Terracotta »).
- L'aperçu couleur `.viewer-3d-preview` est mis en plein cadre 1080 x 1080 par CSS injecté.
  Son canvas a un **fond transparent** (`preserveDrawingBuffer: true`) : on le récupère avec
  `toDataURL` puis on le compose sur le médaillon (`compose.sh` : réduit à 886 px, posé en
  x=997, y=112).
- La vue principale `.viewer-3d:not(.viewer-3d-preview)` est masquée (`HIDE_MAIN=1`) : elle
  utilise SSAO et ombres, très coûteux, et inutiles ici.
- La scène de taille (`size.mjs`) : son canvas `.shop-size-compare-canvas` est mis en plein
  cadre 1920 x 1080, puis capturé en image fixe.
- Les clics Playwright normaux bloquent quand l'horloge est figée : utiliser `clickText` de
  `lib.mjs` (clic par le DOM). Les captures d'écran Playwright bloquent aussi : utiliser
  `page.snap` (CDP) ou `grabCanvas`.
- Sur l'ancien portable, la carte Intel faisait perdre le contexte WebGL (`reading 'alpha'`)
  en mode GPU : d'où le rendu logiciel SwiftShader. Sur le MSI, essayer `GPU=1`.

## Commandes

```bash
npm ci && npx playwright install chromium      # si besoin
npx vite --port 5199 --strictPort               # terminal 1, à la racine du dépôt
cd teaser
node cards.mjs work/cards                        # cartons
HIDE_MAIN=1 node capture.mjs work/cap            # A = génération, B = couleurs, S = taille
node size.mjs work/cap                           # image de la scène de taille (plus fiable)
./compose.sh ~/Bureau/vaso-shop-teaser.mp4       # montage final
```

`PW_CHROME=/chemin/vers/chrome` force un navigateur précis si la version Playwright attendue
n'est pas installée.

## Contraintes du propriétaire (à respecter)

- Échanges **en français**, tutoiement avec lui ; **vouvoiement** dans tous les textes destinés
  au public (vidéo comprise).
- **Ne jamais faire `git add`, `commit`, `push` ni de déploiement** sans son accord explicite :
  fournir les commandes, c'est lui qui les lance.
- Comptes Netlify gratuits, déploiements limités : un commit qui ne touche pas
  `netlify/functions` doit contenir `[skip netlify]` dans son message.
- Ne pas modifier le site (`src/`) pour les besoins de la vidéo, sauf demande explicite.
- Garder les mentions vérifiées : PLA produit en France (Loire-Atlantique, près de Nantes),
  issu de l'amidon de maïs ; atelier en Bretagne (Ille-et-Vilaine). Crédit musique :
  « Musique : Klm – Calma ».
- Le dépôt est **public** : n'y ajouter aucune donnée personnelle, et ne versionner ni les
  images de travail ni la vidéo finale (`teaser/work/` est ignoré).
