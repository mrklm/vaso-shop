/**
 * Objets de référence affichés à côté du vase pour en apprécier la taille.
 *
 * Les profils sont décrits de bas en haut par des couples [rayon, hauteur] en millimètres,
 * puis tournés autour de l'axe vertical.
 */

export type ProfilePoint = readonly [radiusMm: number, heightMm: number];

export interface SizeReferenceObject {
  /** Nom affiché dans la légende. */
  label: string;
  /** Hauteur totale, en millimètres. */
  heightMm: number;
  /** Profil extérieur, de bas en haut. */
  outerProfile: readonly ProfilePoint[];
}

export interface GlassReference extends SizeReferenceObject {
  /** Épaisseur de la paroi. */
  wallThicknessMm: number;
  /** Épaisseur du fond. */
  bottomThicknessMm: number;
  /** Hauteurs des traits visibles (épaulement, fond épais, bord), soulignés à l'affichage. */
  lineHeightsMm: readonly number[];
  /** Cannelures verticales de la partie basse, s'effilant vers le haut. */
  flutes?: {
    count: number;
    fromMm: number;
    toMm: number;
    /** Largeur d'une cannelure à sa base. */
    baseWidthMm: number;
  };
}

export interface BottleReference extends SizeReferenceObject {
  /** Épaisseur du verre de la bouteille. */
  wallThicknessMm: number;
  /** Nombre de points du profil formant la piqûre (fond creux), au début du profil. */
  puntPointCount: number;
  /** Hauteur sous laquelle le profil n'est plus que la bague et l'ouverture. */
  neckTopMm: number;
  /** Part du volume intérieur remplie d'eau (0 à 1). */
  waterFillRatio: number;
}

/**
 * Bouteille bourguignonne 75 cl (type « Bourgogne »), d'après la fiche Saverglass
 * « Bourgogne Tradition 75 cl » (réf. 1824) : 296 mm de haut, corps de 82,2 mm,
 * bague de 27,5 mm maxi, débouchage de 18,5 mm, col de 63 mm, piqûre de 29 mm,
 * niveau 75 cl à 45 mm du haut.
 * Non cotés par la fiche : hauteur de l'épaule et épaisseur du verre. Ils sont choisis pour que
 * le volume intérieur jusqu'au niveau de remplissage fasse bien 75 cl.
 */
export const SIZE_REFERENCE_BOTTLE: BottleReference = {
  label: "Bouteille bourguignonne 75 cl",
  heightMm: 296,
  wallThicknessMm: 3,
  puntPointCount: 5,
  neckTopMm: 284,
  waterFillRatio: 0.75,
  outerProfile: [
    // Piqûre (fond creux) de 29 mm, du centre vers le bord d'appui.
    [0, 29],
    [12, 26],
    [24, 14.5],
    [32, 4],
    [36, 0],
    [39.6, 0],
    [41.1, 4],
    // Corps droit de 82,2 mm, puis épaule longue et tombante.
    [41.1, 128],
    [40.4, 138.5],
    [38.5, 149],
    [35.4, 159.5],
    [31.6, 170],
    [27.3, 180.5],
    [23, 191],
    [19.2, 201.5],
    [16.1, 212],
    [14.2, 222.5],
    // Col de 63 mm.
    [13.5, 233],
    [13.5, 284],
    // Bague de 27,5 mm puis ouverture de 18,5 mm.
    [13.75, 286],
    [13.75, 295],
    [13.2, 296],
    [9.25, 296],
    [9.25, 286],
    [0, 286],
  ],
};

/**
 * Verre Duralex Empilable 20 cl, le verre de cantine français :
 * 86 mm de haut, 71 mm de diamètre au bord (cotes Duralex).
 * Profil relevé sur la cote du fabricant : partie basse cannelée presque droite,
 * épaulement d'empilement vers 40 mm, partie haute légèrement évasée.
 */
export const SIZE_REFERENCE_GLASS: GlassReference = {
  label: "Verre Duralex Empilable 20 cl",
  heightMm: 86,
  wallThicknessMm: 2.2,
  bottomThicknessMm: 7,
  outerProfile: [
    [0, 0],
    [26.5, 0],
    [27.8, 0.8],
    [28.6, 2.2],
    [29.2, 5],
    // Partie basse cannelée.
    [29.6, 15],
    [30.2, 30],
    [30.9, 37.4],
    // Épaulement d'empilement.
    [32, 40],
    [33.4, 42.6],
    [33.7, 44],
    // Partie haute légèrement évasée, bord arrondi.
    [34.4, 60],
    [35, 75],
    [35.5, 85.2],
    [35.3, 86],
    [34.8, 86],
  ],
  lineHeightsMm: [5.5, 37.4, 43.8, 85.2],
  flutes: { count: 24, fromMm: 5.5, toMm: 36, baseWidthMm: 3 },
};
