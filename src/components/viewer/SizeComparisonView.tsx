import { Suspense, useEffect, useMemo } from "react";
import { Canvas, useLoader, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { MeshData, VaseParameters } from "../../engine/types";
import { useVaseMesh } from "../../hooks/useVaseMesh";
import {
  SIZE_REFERENCE_BOTTLE,
  SIZE_REFERENCE_GLASS,
  type ProfilePoint,
} from "../../shop/size-reference";
import brickWallUrl from "../../assets/shop/brique-blanche.jpg";
import woodTextureUrl from "../../assets/shop/texture-bois.jpg";

const LATHE_SEGMENTS = 64;
const OBJECT_GAP_MM = 45;
const CAMERA_FOV = 30;
const TABLE_THICKNESS_MM = 28;
const TABLE_DEPTH_MM = 460;
/** Largeur réelle couverte par la photo de bambou (lattes d’environ 2 cm). */
const WOOD_TILE_MM = 900;
/** Largeur réelle couverte par la photo de briques (environ 17 rangs de 65 mm). */
const BRICK_TILE_MM = 1100;
/** Le mur est placé à environ 3,5 m derrière la table pour donner de la profondeur. */
const WALL_DISTANCE_MM = 3500;
const WALL_WIDTH_MM = 11000;
const FLOOR_LEVEL_MM = -750;
const WALL_TOP_MM = 2600;

export interface SizeComparisonViewProps {
  params: VaseParameters;
  seed: number;
  forceTestTubeSupport: boolean;
  suppressTestTubeSupport: boolean;
  vaseMaxDiameterMm: number;
  color: string;
  opacity?: number;
}

function toVectors(points: readonly ProfilePoint[]) {
  return points.map(([radius, height]) => new THREE.Vector2(Math.max(0, radius), height));
}

function getMaxRadius(points: readonly ProfilePoint[]) {
  return points.reduce((max, [radius]) => Math.max(max, radius), 0);
}

/** Rayon du profil à une hauteur donnée (interpolation linéaire). */
function radiusAt(points: readonly ProfilePoint[], height: number) {
  for (let index = 1; index < points.length; index += 1) {
    const [r0, h0] = points[index - 1];
    const [r1, h1] = points[index];
    if (height >= Math.min(h0, h1) && height <= Math.max(h0, h1) && h1 !== h0) {
      return r0 + ((height - h0) / (h1 - h0)) * (r1 - r0);
    }
  }
  return 0;
}

function useDisposable<T extends { dispose: () => void }>(factory: () => T, deps: unknown[]) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const value = useMemo(factory, deps);
  useEffect(() => () => value.dispose(), [value]);
  return value;
}

/** Teinte commune du verre de la bouteille et du verre à boire. */
const REFERENCE_GLASS_TINT = "#a9bdb2";
const WATER_STEP_MM = 0.5;

/**
 * Profil de l'eau dans la bouteille : fond posé sur la piqûre, paroi intérieure,
 * puis surface à la hauteur qui remplit la part de volume voulue.
 */
function buildWaterProfile(): ProfilePoint[] {
  const { outerProfile, wallThicknessMm, puntPointCount, neckTopMm, waterFillRatio } =
    SIZE_REFERENCE_BOTTLE;
  const punt = outerProfile
    .slice(0, puntPointCount)
    .map(([r, h]): ProfilePoint => [r, h + wallThicknessMm]);
  const side = outerProfile.filter(
    ([r, h], index) => index >= puntPointCount && h <= neckTopMm && r > 0,
  );
  const innerRadiusAt = (h: number) =>
    Math.max(0, radiusAt(side, Math.max(h, side[0][1])) - wallThicknessMm);
  const bottomMm = punt[punt.length - 1][1];
  const puntTopMm = punt[0][1];
  // Volume d'eau sous une hauteur donnée : section intérieure moins la bosse de la piqûre.
  const sectionAt = (h: number) => {
    const inner = innerRadiusAt(h);
    const bump = h < puntTopMm ? Math.min(inner, radiusAt(punt, h)) : 0;
    return Math.PI * (inner * inner - bump * bump);
  };
  let total = 0;
  for (let h = bottomMm; h < neckTopMm; h += WATER_STEP_MM) total += sectionAt(h) * WATER_STEP_MM;
  let filled = 0;
  let levelMm = bottomMm;
  while (levelMm < neckTopMm && filled < total * waterFillRatio) {
    filled += sectionAt(levelMm) * WATER_STEP_MM;
    levelMm += WATER_STEP_MM;
  }
  const wall = side
    .filter(([, h]) => h > bottomMm && h < levelMm)
    .map(([r, h]): ProfilePoint => [r - wallThicknessMm, h]);
  return [
    ...punt,
    [innerRadiusAt(bottomMm), bottomMm],
    ...wall,
    [innerRadiusAt(levelMm), levelMm],
    [0, levelMm],
  ];
}

function Bottle({ x }: { x: number }) {
  const geometry = useDisposable(
    () => new THREE.LatheGeometry(toVectors(SIZE_REFERENCE_BOTTLE.outerProfile), LATHE_SEGMENTS),
    [],
  );
  const waterProfile = useMemo(buildWaterProfile, []);
  const waterGeometry = useDisposable(
    () => new THREE.LatheGeometry(toVectors(waterProfile), LATHE_SEGMENTS),
    [waterProfile],
  );
  // Surface de l'eau : avant-dernier point du profil (bord contre la paroi).
  const [surfaceRadiusMm, surfaceMm] = waterProfile[waterProfile.length - 2];

  return (
    <group position={[x, 0, 0]}>
      <mesh geometry={waterGeometry} renderOrder={1}>
        <meshPhysicalMaterial
          color="#8fc1d6"
          transparent
          opacity={0.55}
          roughness={0.02}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {/* Reflet clair de la surface de l'eau. */}
      <mesh position={[0, surfaceMm, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={3}>
        <torusGeometry args={[surfaceRadiusMm, 0.6, 6, LATHE_SEGMENTS]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.7} depthWrite={false} />
      </mesh>
      <mesh geometry={geometry} renderOrder={2} castShadow>
        <meshPhysicalMaterial
          color={REFERENCE_GLASS_TINT}
          transparent
          opacity={0.42}
          roughness={0.04}
          clearcoat={1}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

function Glass({ x }: { x: number }) {
  const { outerProfile, wallThicknessMm, bottomThicknessMm, lineHeightsMm, flutes } =
    SIZE_REFERENCE_GLASS;
  const geometry = useDisposable(() => {
    const innerProfile: ProfilePoint[] = outerProfile
      .filter(([, h]) => h > bottomThicknessMm)
      .map(([r, h]) => [r - wallThicknessMm, h]);
    const points: ProfilePoint[] = [
      ...outerProfile,
      ...innerProfile.reverse(),
      [radiusAt(outerProfile, bottomThicknessMm) - wallThicknessMm, bottomThicknessMm],
      [0, bottomThicknessMm],
    ];
    return new THREE.LatheGeometry(toVectors(points), LATHE_SEGMENTS);
  }, []);
  // Cannelures : triangles effilés posés juste au-dessus de la paroi.
  const fluteGeometry = useDisposable(() => {
    const nextGeometry = new THREE.BufferGeometry();
    if (!flutes) return nextGeometry;
    const positions: number[] = [];
    const bottomRadius = radiusAt(outerProfile, flutes.fromMm) + 0.15;
    const topRadius = radiusAt(outerProfile, flutes.toMm) + 0.15;
    const halfAngle = flutes.baseWidthMm / 2 / bottomRadius;
    for (let index = 0; index < flutes.count; index += 1) {
      const angle = (index / flutes.count) * Math.PI * 2;
      positions.push(
        Math.sin(angle - halfAngle) * bottomRadius,
        flutes.fromMm,
        Math.cos(angle - halfAngle) * bottomRadius,
        Math.sin(angle + halfAngle) * bottomRadius,
        flutes.fromMm,
        Math.cos(angle + halfAngle) * bottomRadius,
        Math.sin(angle) * topRadius,
        flutes.toMm,
        Math.cos(angle) * topRadius,
      );
    }
    nextGeometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    return nextGeometry;
  }, []);

  return (
    <group position={[x, 0, 0]}>
      {flutes && (
        <mesh geometry={fluteGeometry} renderOrder={3}>
          <meshBasicMaterial
            color="#ffffff"
            transparent
            opacity={0.35}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      )}
      <mesh geometry={geometry} renderOrder={2} castShadow>
        <meshPhysicalMaterial
          color={REFERENCE_GLASS_TINT}
          transparent
          opacity={0.36}
          roughness={0.04}
          clearcoat={1}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {/* Traits caractéristiques du verre : reflets de la bague, du fond épais et du bord. */}
      {lineHeightsMm.map((height) => (
        <mesh key={height} position={[0, height, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={3}>
          <torusGeometry args={[radiusAt(outerProfile, height) + 0.05, 0.28, 6, LATHE_SEGMENTS]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.6} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function Vase({
  meshData,
  color,
  opacity,
}: {
  meshData: MeshData;
  color: string;
  opacity: number;
}) {
  const geometry = useDisposable(() => {
    const nextGeometry = new THREE.BufferGeometry();
    nextGeometry.setAttribute("position", new THREE.Float32BufferAttribute(meshData.vertices, 3));
    nextGeometry.setIndex(new THREE.Uint32BufferAttribute(meshData.indices, 1));
    // Le maillage est modélisé avec Z vers le haut : on le redresse et on le pose sur la table.
    nextGeometry.rotateX(-Math.PI / 2);
    nextGeometry.computeBoundingBox();
    const box = nextGeometry.boundingBox;
    if (box) {
      const center = new THREE.Vector3();
      box.getCenter(center);
      nextGeometry.translate(-center.x, -box.min.y, -center.z);
    }
    nextGeometry.computeVertexNormals();
    return nextGeometry;
  }, [meshData]);

  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial
        color={color}
        roughness={0.62}
        metalness={0.05}
        transparent={opacity < 0.999}
        opacity={opacity}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

/** Mur de briques blanches derrière la table. */
function BrickWall() {
  const sourceTexture = useLoader(THREE.TextureLoader, brickWallUrl);
  const wallHeight = WALL_TOP_MM - FLOOR_LEVEL_MM;
  const texture = useDisposable(() => {
    const nextTexture = sourceTexture.clone();
    nextTexture.colorSpace = THREE.SRGBColorSpace;
    // Répétition en miroir : masque les raccords de la photo, qui n'est pas raccordable.
    nextTexture.wrapS = THREE.MirroredRepeatWrapping;
    nextTexture.wrapT = THREE.MirroredRepeatWrapping;
    nextTexture.repeat.set(WALL_WIDTH_MM / BRICK_TILE_MM, wallHeight / BRICK_TILE_MM);
    nextTexture.anisotropy = 4;
    nextTexture.needsUpdate = true;
    return nextTexture;
  }, [sourceTexture]);

  return (
    <>
      <mesh position={[0, FLOOR_LEVEL_MM + wallHeight / 2, -WALL_DISTANCE_MM]}>
        <planeGeometry args={[WALL_WIDTH_MM, wallHeight]} />
        <meshStandardMaterial map={texture} roughness={0.95} />
      </mesh>
      {/* Sol entre la table et le mur. */}
      <mesh
        position={[0, FLOOR_LEVEL_MM, -WALL_DISTANCE_MM / 2 + 1000]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[WALL_WIDTH_MM, WALL_DISTANCE_MM + 2000]} />
        <meshStandardMaterial color="#cbbba6" roughness={0.9} />
      </mesh>
    </>
  );
}

/** Plateau de table en bois, fil du bois dans la longueur. */
function Table({ x, widthMm }: { x: number; widthMm: number }) {
  const sourceTexture = useLoader(THREE.TextureLoader, woodTextureUrl);
  const texture = useDisposable(() => {
    const nextTexture = sourceTexture.clone();
    nextTexture.colorSpace = THREE.SRGBColorSpace;
    nextTexture.wrapS = THREE.MirroredRepeatWrapping;
    nextTexture.wrapT = THREE.MirroredRepeatWrapping;
    const image = sourceTexture.image as { width: number; height: number } | undefined;
    const tileDepthMm = image ? (WOOD_TILE_MM * image.height) / image.width : WOOD_TILE_MM / 2;
    nextTexture.repeat.set(widthMm / WOOD_TILE_MM, TABLE_DEPTH_MM / tileDepthMm);
    nextTexture.anisotropy = 8;
    nextTexture.needsUpdate = true;
    return nextTexture;
  }, [sourceTexture, widthMm]);

  return (
    <mesh position={[x, -TABLE_THICKNESS_MM / 2, 0]} receiveShadow>
      <boxGeometry args={[widthMm, TABLE_THICKNESS_MM, TABLE_DEPTH_MM]} />
      <meshStandardMaterial map={texture} roughness={0.7} />
    </mesh>
  );
}

function FitCamera({ widthMm, heightMm }: { widthMm: number; heightMm: number }) {
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera;
  // Seules les dimensions comptent : l'objet `size` change aussi lors des défilements
  // ou décalages de mise en page, ce qui recentrait la vue pendant que l'on orbitait.
  const width = useThree((state) => state.size.width);
  const height = useThree((state) => state.size.height);

  useEffect(() => {
    const aspect = width / Math.max(1, height);
    const tan = Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2));
    const distanceForHeight = (heightMm * 1.25) / (2 * tan);
    const distanceForWidth = (widthMm * 1.2) / (2 * tan * aspect);
    const distance = Math.max(distanceForHeight, distanceForWidth);
    const elevation = THREE.MathUtils.degToRad(12);
    camera.position.set(
      0,
      heightMm / 2 + Math.sin(elevation) * distance,
      Math.cos(elevation) * distance,
    );
    camera.lookAt(0, heightMm / 2, 0);
    camera.updateProjectionMatrix();
  }, [camera, width, height, widthMm, heightMm]);

  return null;
}

export function SizeComparisonView({
  params,
  seed,
  forceTestTubeSupport,
  suppressTestTubeSupport,
  vaseMaxDiameterMm,
  color,
  opacity = 1,
}: SizeComparisonViewProps) {
  const meshData = useVaseMesh(params, seed, forceTestTubeSupport, suppressTestTubeSupport);
  const vaseRadius = vaseMaxDiameterMm / 2;
  const bottleRadius = getMaxRadius(SIZE_REFERENCE_BOTTLE.outerProfile);
  const glassRadius = getMaxRadius(SIZE_REFERENCE_GLASS.outerProfile);
  const bottleX = -(vaseRadius + OBJECT_GAP_MM + bottleRadius);
  const glassX = vaseRadius + OBJECT_GAP_MM + glassRadius;
  const sceneWidth = glassX + glassRadius - (bottleX - bottleRadius);
  const sceneHeight = Math.max(params.heightMm, SIZE_REFERENCE_BOTTLE.heightMm);
  const sceneCenterX = (bottleX - bottleRadius + glassX + glassRadius) / 2;
  const tableWidth = Math.max(900, sceneWidth + 260);

  return (
    <div className="shop-size-compare-canvas">
      {!meshData && (
        <div className="shop-mesh-loading" role="status">
          Calcul du modèle 3D…
        </div>
      )}
      <Canvas
        dpr={[1, 2]}
        shadows
        camera={{ fov: CAMERA_FOV, near: 1, far: 20000, position: [0, 200, 900] }}
        style={{ background: "#f3ece2" }}
      >
        <FitCamera widthMm={sceneWidth} heightMm={sceneHeight} />
        {/* Léger voile atmosphérique : le mur lointain paraît plus doux que les objets. */}
        <fog attach="fog" args={["#f3ece2", 1800, 7500]} />
        <ambientLight intensity={0.45} />
        <hemisphereLight args={["#fff8ee", "#d8c2a6", 0.5]} />
        <directionalLight
          position={[-260, 520, 420]}
          intensity={1.5}
          castShadow
          shadow-bias={-0.0004}
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-near={10}
          shadow-camera-far={1500}
          shadow-camera-left={-600}
          shadow-camera-right={600}
          shadow-camera-top={600}
          shadow-camera-bottom={-600}
        />
        <directionalLight position={[300, 200, -200]} intensity={0.35} />

        <Suspense fallback={null}>
          <BrickWall />
        </Suspense>

        <group position={[-sceneCenterX, 0, 0]}>
          <Suspense
            fallback={
              <mesh position={[sceneCenterX, -TABLE_THICKNESS_MM / 2, 0]} receiveShadow>
                <boxGeometry args={[tableWidth, TABLE_THICKNESS_MM, TABLE_DEPTH_MM]} />
                <meshStandardMaterial color="#b88a5f" roughness={0.75} />
              </mesh>
            }
          >
            <Table x={sceneCenterX} widthMm={tableWidth} />
          </Suspense>
          <Bottle x={bottleX} />
          {meshData && <Vase meshData={meshData} color={color} opacity={opacity} />}
          <Glass x={glassX} />
        </group>

        <OrbitControls
          target={[0, sceneHeight / 2, 0]}
          enablePan={false}
          enableDamping
          dampingFactor={0.1}
          minDistance={250}
          maxDistance={1300}
          minAzimuthAngle={THREE.MathUtils.degToRad(-60)}
          maxAzimuthAngle={THREE.MathUtils.degToRad(60)}
          minPolarAngle={THREE.MathUtils.degToRad(35)}
          maxPolarAngle={THREE.MathUtils.degToRad(88)}
        />
      </Canvas>
    </div>
  );
}

export default SizeComparisonView;
