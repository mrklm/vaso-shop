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
 * Verre Duralex Gigogne 16 cl, le verre de cantine français :
 * 69 mm de haut, 71 mm de diamètre au bord.
 */
export const SIZE_REFERENCE_GLASS: GlassReference = {
  label: "Verre Duralex Gigogne 16 cl",
  heightMm: 69,
  wallThicknessMm: 2.5,
  bottomThicknessMm: 8,
  outerProfile: [
    [0, 0],
    [24, 0],
    [25.7, 1.7],
    [28, 6.9],
    [31.1, 17.2],
    [33.3, 27.6],
    // Bague caractéristique du Gigogne.
    [34.3, 34.5],
    [35, 35.4],
    [35, 37.1],
    [35.1, 44.9],
    [35.5, 56.9],
    [35.5, 65.5],
    [35.1, 69],
  ],
};
