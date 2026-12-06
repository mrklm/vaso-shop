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

/**
 * Bouteille de vin bourguignonne 75 cl, format standard français :
 * 300 mm de haut, corps de 70 mm de diamètre, fond à piqûre.
 */
export const SIZE_REFERENCE_BOTTLE: SizeReferenceObject = {
  label: "Bouteille de vin 75 cl",
  heightMm: 300,
  outerProfile: [
    // Piqûre (fond creux), du centre vers le bord d'appui.
    [0, 28],
    [10.2, 25],
    [20.5, 14],
    [27.3, 4],
    [30.7, 0],
    [33.7, 0],
    [35, 4],
    // Corps droit puis épaule longue et goulot.
    [35, 140],
    [34.6, 155],
    [32.9, 172],
    [29, 192],
    [23.5, 210],
    [18.4, 225],
    [14.9, 240],
    [13.7, 255],
    [13.2, 286],
    // Bague (col) puis ouverture.
    [14.1, 288],
    [14.1, 298],
    [13.2, 300],
    [8.5, 300],
    [8.5, 290],
    [0, 290],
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
