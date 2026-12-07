# Teaser vidéo Vaso Shop

Vidéo de 30 s (1920 x 1080) pour la présentation en boutique.
Musique : « Klm – Calma » (`assets/klm-calma-extrait.mp3`, première minute du morceau).

Mode d'emploi complet, état des retours et pistes techniques : voir
[`NOTE-AGENT-MSI.md`](NOTE-AGENT-MSI.md).

Remonter la vidéo après une modification de texte (sans recalcul 3D) :

```bash
cd teaser
node cards.mjs work/cards
./compose.sh ~/Bureau/vaso-shop-teaser.mp4
```

Les images de travail (`work/`) ne sont pas versionnées.
