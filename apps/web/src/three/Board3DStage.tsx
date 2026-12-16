import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  Plane,
  PlaneGeometry,
  PointLight,
  Raycaster,
  RingGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import {
  getDiscLabelTexture,
  getGoldTrimTexture,
  getWoodBoardTexture,
} from './ProceduralTextures';
import { ThreeStageManager } from './ThreeStageManager';
import { useEffectiveGraphicsProfile } from './quality';

export interface Board3DCell {
  row: number;
  col: number;
}

export interface Board3DPiece {
  id: string;
  row: number;
  col: number;
  kind: string;
  side: 'a' | 'b';
  label?: string;
}

export interface Board3DStageProps {
  rows: number;
  cols: number;
  lightColor?: string;
  darkColor?: string;
  sideAColor?: string;
  sideBColor?: string;
  pieces: Board3DPiece[];
  selectedCell?: Board3DCell | null;
  validTargets?: Board3DCell[];
  lastMove?: { from: Board3DCell; to: Board3DCell } | null;
  onCellClick: (row: number, col: number) => void;
  className?: string;
}

type NormalizedPieceKind =
  | 'pawn'
  | 'rook'
  | 'knight'
  | 'bishop'
  | 'queen'
  | 'king'
  | 'king_disc'
  | 'disc';

function normalizePieceKind(raw: string): NormalizedPieceKind {
  const k = raw.trim().toLowerCase();
  if (k === 'pawn' || k === 'p') return 'pawn';
  if (k === 'rook' || k === 'r') return 'rook';
  if (k === 'knight' || k === 'n') return 'knight';
  if (k === 'bishop' || k === 'b') return 'bishop';
  if (k === 'queen' || k === 'q') return 'queen';
  if (k === 'king' || k === 'k') return 'king';
  if (k === 'king_disc' || k === 'checker_king' || k === 'crowned_disc') return 'king_disc';
  return 'disc';
}

type DetailTier = 'lite' | 'full';

interface CachedPieceGeometries {
  pawnBody: LatheGeometry;
  pawnHead: SphereGeometry;
  rookBody: LatheGeometry;
  rookMerlon: BoxGeometry;
  knightBase: LatheGeometry;
  knightHead: ExtrudeGeometry;
  bishopBody: LatheGeometry;
  bishopCollar: TorusGeometry;
  bishopTip: SphereGeometry;
  queenBody: LatheGeometry;
  queenCrown: TorusGeometry;
  queenOrb: SphereGeometry;
  kingBody: LatheGeometry;
  kingCollar: TorusGeometry;
  kingCrossV: BoxGeometry;
  kingCrossH: BoxGeometry;
  kingDiscBottom: CylinderGeometry;
  kingDiscTop: CylinderGeometry;
  kingDiscCrown: TorusGeometry;
  discBody: CylinderGeometry;
  discRim: TorusGeometry;
  discTopCap: CircleGeometry;
}

const SHARED_PIECE_GEOM_CACHE: Partial<Record<DetailTier, CachedPieceGeometries>> = {};

function markShared<T extends BufferGeometry>(geom: T): T {
  geom.userData.sharedCache = true;
  return geom;
}

function getSharedPieceGeometries(tier: DetailTier): CachedPieceGeometries {
  const cached = SHARED_PIECE_GEOM_CACHE[tier];
  if (cached) return cached;

  const seg = tier === 'lite' ? 14 : 24;
  const discSeg = tier === 'lite' ? 16 : 28;
  const sphereSeg = tier === 'lite' ? 10 : 16;

  const knightShape = new Shape();
  knightShape.moveTo(-0.14, 0);
  knightShape.lineTo(0.16, 0);
  knightShape.bezierCurveTo(0.22, 0.2, 0.18, 0.45, 0.04, 0.6);
  knightShape.lineTo(0.08, 0.72);
  knightShape.lineTo(-0.04, 0.64);
  knightShape.lineTo(-0.24, 0.44);
  knightShape.lineTo(-0.18, 0.34);
  knightShape.lineTo(-0.04, 0.4);
  knightShape.bezierCurveTo(-0.14, 0.28, -0.18, 0.12, -0.14, 0);

  const knightHead = markShared(
    new ExtrudeGeometry(knightShape, {
      depth: 0.18,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.035,
      bevelSegments: tier === 'lite' ? 1 : 2,
    }),
  );
  knightHead.center();

  const built: CachedPieceGeometries = {
    pawnBody: markShared(
      new LatheGeometry(
        [
          new Vector2(0, 0),
          new Vector2(0.32, 0),
          new Vector2(0.31, 0.08),
          new Vector2(0.24, 0.14),
          new Vector2(0.16, 0.42),
          new Vector2(0.21, 0.47),
          new Vector2(0.12, 0.52),
          new Vector2(0.0, 0.54),
        ],
        seg,
      ),
    ),
    pawnHead: markShared(new SphereGeometry(0.175, sphereSeg, sphereSeg - 2)),
    rookBody: markShared(
      new LatheGeometry(
        [
          new Vector2(0, 0),
          new Vector2(0.35, 0),
          new Vector2(0.34, 0.09),
          new Vector2(0.26, 0.16),
          new Vector2(0.22, 0.62),
          new Vector2(0.29, 0.72),
          new Vector2(0.29, 0.84),
          new Vector2(0.18, 0.84),
          new Vector2(0.18, 0.76),
          new Vector2(0, 0.76),
        ],
        seg,
      ),
    ),
    rookMerlon: markShared(new BoxGeometry(0.12, 0.13, 0.12)),
    knightBase: markShared(
      new LatheGeometry(
        [
          new Vector2(0, 0),
          new Vector2(0.35, 0),
          new Vector2(0.33, 0.1),
          new Vector2(0.24, 0.2),
          new Vector2(0.2, 0.3),
          new Vector2(0, 0.3),
        ],
        seg,
      ),
    ),
    knightHead,
    bishopBody: markShared(
      new LatheGeometry(
        [
          new Vector2(0, 0),
          new Vector2(0.34, 0),
          new Vector2(0.33, 0.09),
          new Vector2(0.24, 0.18),
          new Vector2(0.17, 0.56),
          new Vector2(0.25, 0.72),
          new Vector2(0.16, 0.94),
          new Vector2(0.05, 1.04),
          new Vector2(0, 1.06),
        ],
        seg,
      ),
    ),
    bishopCollar: markShared(new TorusGeometry(0.19, 0.035, 8, seg)),
    bishopTip: markShared(new SphereGeometry(0.075, sphereSeg, sphereSeg)),
    queenBody: markShared(
      new LatheGeometry(
        [
          new Vector2(0, 0),
          new Vector2(0.37, 0),
          new Vector2(0.36, 0.1),
          new Vector2(0.26, 0.2),
          new Vector2(0.19, 0.72),
          new Vector2(0.28, 0.92),
          new Vector2(0.22, 1.08),
          new Vector2(0.3, 1.18),
          new Vector2(0.12, 1.12),
          new Vector2(0, 1.15),
        ],
        seg,
      ),
    ),
    queenCrown: markShared(new TorusGeometry(0.24, 0.04, 8, seg)),
    queenOrb: markShared(new SphereGeometry(0.095, sphereSeg, sphereSeg)),
    kingBody: markShared(
      new LatheGeometry(
        [
          new Vector2(0, 0),
          new Vector2(0.38, 0),
          new Vector2(0.37, 0.1),
          new Vector2(0.28, 0.22),
          new Vector2(0.2, 0.78),
          new Vector2(0.3, 1.02),
          new Vector2(0.25, 1.18),
          new Vector2(0, 1.2),
        ],
        seg,
      ),
    ),
    kingCollar: markShared(new TorusGeometry(0.25, 0.04, 8, seg)),
    kingCrossV: markShared(new BoxGeometry(0.08, 0.3, 0.08)),
    kingCrossH: markShared(new BoxGeometry(0.22, 0.08, 0.08)),
    kingDiscBottom: markShared(new CylinderGeometry(0.39, 0.42, 0.19, discSeg)),
    kingDiscTop: markShared(new CylinderGeometry(0.36, 0.38, 0.16, discSeg)),
    kingDiscCrown: markShared(new TorusGeometry(0.23, 0.045, 8, seg)),
    discBody: markShared(new CylinderGeometry(0.39, 0.42, 0.22, discSeg)),
    discRim: markShared(new TorusGeometry(0.36, 0.03, 8, discSeg)),
    discTopCap: markShared(new CircleGeometry(0.34, discSeg)),
  };

  SHARED_PIECE_GEOM_CACHE[tier] = built;
  return built;
}

function buildPieceMeshGroup(
  kind: NormalizedPieceKind,
  side: 'a' | 'b',
  material: Material,
  accentMat: Material,
  geoms: CachedPieceGeometries,
  useLiteMaterials: boolean,
  label?: string,
): Group {
  const group = new Group();

  if (kind === 'pawn') {
    const body = new Mesh(geoms.pawnBody, material);
    const head = new Mesh(geoms.pawnHead, material);
    head.position.y = 0.64;
    group.add(body, head);
  } else if (kind === 'rook') {
    const body = new Mesh(geoms.rookBody, material);
    group.add(body);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const merlon = new Mesh(geoms.rookMerlon, material);
      merlon.position.set(Math.cos(a) * 0.21, 0.89, Math.sin(a) * 0.21);
      group.add(merlon);
    }
  } else if (kind === 'knight') {
    const base = new Mesh(geoms.knightBase, material);
    const head = new Mesh(geoms.knightHead, material);
    head.position.set(0, 0.62, 0);
    head.rotation.y = side === 'a' ? Math.PI * 0.5 : -Math.PI * 0.5;
    group.add(base, head);
  } else if (kind === 'bishop') {
    const body = new Mesh(geoms.bishopBody, material);
    const collar = new Mesh(geoms.bishopCollar, accentMat);
    collar.rotation.x = Math.PI * 0.5;
    collar.position.y = 0.56;
    const tip = new Mesh(geoms.bishopTip, accentMat);
    tip.position.y = 1.1;
    group.add(body, collar, tip);
  } else if (kind === 'queen') {
    const body = new Mesh(geoms.queenBody, material);
    const crownRing = new Mesh(geoms.queenCrown, accentMat);
    crownRing.rotation.x = Math.PI * 0.5;
    crownRing.position.y = 1.14;
    const orb = new Mesh(geoms.queenOrb, accentMat);
    orb.position.y = 1.26;
    group.add(body, crownRing, orb);
  } else if (kind === 'king') {
    const body = new Mesh(geoms.kingBody, material);
    const collar = new Mesh(geoms.kingCollar, accentMat);
    collar.rotation.x = Math.PI * 0.5;
    collar.position.y = 0.98;
    const crossV = new Mesh(geoms.kingCrossV, accentMat);
    crossV.position.y = 1.36;
    const crossH = new Mesh(geoms.kingCrossH, accentMat);
    crossH.position.y = 1.4;
    group.add(body, collar, crossV, crossH);
  } else if (kind === 'king_disc') {
    const bottomDisc = new Mesh(geoms.kingDiscBottom, material);
    bottomDisc.position.y = 0.1;
    const topDisc = new Mesh(geoms.kingDiscTop, material);
    topDisc.position.y = 0.27;
    const crown = new Mesh(geoms.kingDiscCrown, accentMat);
    crown.rotation.x = Math.PI * 0.5;
    crown.position.y = 0.38;
    group.add(bottomDisc, topDisc, crown);
  } else {
    const disc = new Mesh(geoms.discBody, material);
    disc.position.y = 0.11;
    const rim = new Mesh(geoms.discRim, accentMat);
    rim.rotation.x = Math.PI * 0.5;
    rim.position.y = 0.22;
    group.add(disc, rim);

    if (label) {
      const topTex = getDiscLabelTexture(
        label,
        side === 'a' ? '#FFF8EB' : '#1E2433',
        side === 'a' ? '#DC2626' : '#E2E8F0',
        side === 'a' ? '#D97706' : '#38BDF8',
      );
      const topCap = new Mesh(
        geoms.discTopCap,
        useLiteMaterials
          ? new MeshLambertMaterial({ map: topTex })
          : new MeshStandardMaterial({ map: topTex, roughness: 0.35 }),
      );
      topCap.rotation.x = -Math.PI * 0.5;
      topCap.position.y = 0.225;
      group.add(topCap);
    }
  }

  return group;
}

const CHESS_GLYPH_2D: Record<NormalizedPieceKind, { a: string; b: string }> = {
  king: { a: '♔', b: '♚' },
  queen: { a: '♕', b: '♛' },
  rook: { a: '♖', b: '♜' },
  bishop: { a: '♗', b: '♝' },
  knight: { a: '♘', b: '♞' },
  pawn: { a: '♙', b: '♟' },
  king_disc: { a: '👑', b: '👑' },
  disc: { a: '●', b: '●' },
};

interface TrackedPieceNode {
  group: Group;
  kind: NormalizedPieceKind;
  side: 'a' | 'b';
  label?: string;
  row: number;
  col: number;
  startX: number;
  startZ: number;
  targetX: number;
  targetZ: number;
  moveT: number;
  dropT: number;
  flipT: number;
}

export function Board3DStage({
  rows,
  cols,
  lightColor = '#F3DFC1',
  darkColor = '#8B5A3C',
  sideAColor = '#FFF8EB',
  sideBColor = '#1E2433',
  pieces,
  selectedCell = null,
  validTargets = [],
  lastMove = null,
  onCellClick,
  className = '',
}: Board3DStageProps) {
  const profile = useEffectiveGraphicsProfile();
  const containerRef = useRef<HTMLDivElement>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  const onCellClickRef = useRef(onCellClick);
  useEffect(() => {
    onCellClickRef.current = onCellClick;
  }, [onCellClick]);

  const propsRef = useRef({
    pieces,
    selectedCell,
    validTargets,
    lastMove,
  });
  useEffect(() => {
    propsRef.current = { pieces, selectedCell, validTargets, lastMove };
    syncSceneRef.current?.();
  }, [pieces, selectedCell, validTargets, lastMove]);

  const syncSceneRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!profile.enableInteractive3D) {
      setFallbackMode(true);
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    const stage = ThreeStageManager.create(container, {
      quality: profile.quality,
      fov: 38,
      alpha: true,
      pauseWhenOffscreen: true,
      toneMappingExposure: 1.08,
      onContextLost: () => setFallbackMode(true),
    });

    if (!stage) {
      setFallbackMode(true);
      return;
    }
    setFallbackMode(false);

    const tileSize = 1;
    const boardW = cols * tileSize;
    const boardH = rows * tileSize;

    const cellToWorld = (row: number, col: number): [number, number] => [
      (col - (cols - 1) / 2) * tileSize,
      (row - (rows - 1) / 2) * tileSize,
    ];

    const fitCamera = (width: number, height: number) => {
      const aspect = Math.max(0.45, width / Math.max(1, height));
      const vFovRad = (stage.camera.fov * Math.PI) / 180;
      const paddedH = boardH + 1.45;
      const paddedW = boardW + 1.45;
      const distV = (paddedH * 0.56) / Math.tan(vFovRad / 2);
      const distH = (paddedW * 0.56) / (Math.tan(vFovRad / 2) * aspect);
      const dist = Math.max(distV, distH, 7.2);

      // Clean ergonomic 3D tabletop angle (works effortlessly inside 844x390 landscape!)
      stage.camera.position.set(0, dist * 0.86, dist * 0.54);
      stage.camera.lookAt(0, 0, 0.25);
    };

    const initialSize = stage.getSize();
    fitCamera(initialSize.width, initialSize.height);

    // Balanced studio lighting for clear light/dark piece separation
    const ambient = new AmbientLight(0xffffff, 0.92);
    const keyLight = new DirectionalLight(0xfffbeb, 1.45);
    keyLight.position.set(5, 13, 7);
    const fillLight = new DirectionalLight(0xdbeafe, 0.65);
    fillLight.position.set(-6, 8, -5);
    const rimPoint = new PointLight(0xfde68a, 1.1, 24);
    rimPoint.position.set(0, 5, 6);
    stage.scene.add(ambient, keyLight, fillLight, rimPoint);

    const useLite = profile.useLiteMaterials;
    const sharedGeoms = getSharedPieceGeometries(useLite ? 'lite' : 'full');

    // Beveled wooden board frame
    const wood = getWoodBoardTexture('mahogany');
    const frameMat: Material = useLite
      ? new MeshLambertMaterial({ map: wood.map })
      : new MeshStandardMaterial({
          map: wood.map,
          bumpMap: wood.bumpMap,
          bumpScale: 0.03,
          roughness: 0.48,
          metalness: 0.12,
        });
    const frameMesh = new Mesh(new BoxGeometry(boardW + 0.72, 0.36, boardH + 0.72), frameMat);
    frameMesh.position.y = -0.22;
    stage.scene.add(frameMesh);

    // Gold inlay trim around the inner board edge
    const goldMat: Material = useLite
      ? new MeshLambertMaterial({
          map: getGoldTrimTexture(),
          color: 0xfbbf24,
        })
      : new MeshStandardMaterial({
          map: getGoldTrimTexture(),
          color: 0xfbbf24,
          metalness: 0.74,
          roughness: 0.24,
        });
    const borderW = new Mesh(new BoxGeometry(boardW + 0.12, 0.06, boardH + 0.12), goldMat);
    borderW.position.y = -0.05;
    stage.scene.add(borderW);

    // Individual board tiles
    const lightMat: Material = useLite
      ? new MeshLambertMaterial({ color: new Color(lightColor) })
      : new MeshStandardMaterial({
          color: new Color(lightColor),
          roughness: 0.56,
          metalness: 0.05,
        });
    const darkMat: Material = useLite
      ? new MeshLambertMaterial({ color: new Color(darkColor) })
      : new MeshStandardMaterial({
          color: new Color(darkColor),
          roughness: 0.58,
          metalness: 0.06,
        });
    const tileGeom = new BoxGeometry(tileSize * 0.985, 0.08, tileSize * 0.985);
    const tileMeshes: Mesh[] = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const isDark = (r + c) % 2 === 1;
        const tile = new Mesh(tileGeom, isDark ? darkMat : lightMat);
        const [wx, wz] = cellToWorld(r, c);
        tile.position.set(wx, -0.04, wz);
        tile.userData.cell = { row: r, col: c };
        stage.scene.add(tile);
        tileMeshes.push(tile);
      }
    }

    // Highlight overlays group (valid targets, selected cell, last move)
    const overlaysGroup = new Group();
    stage.scene.add(overlaysGroup);

    const ringSegs = useLite ? 18 : 32;
    const validRingGeom = new RingGeometry(0.24, 0.39, ringSegs);
    const validRingMat = new MeshBasicMaterial({
      color: 0x10b981,
      side: DoubleSide,
      transparent: true,
      opacity: 0.92,
    });
    const validCoreGeom = new CircleGeometry(0.14, 16);
    const validCoreMat = new MeshBasicMaterial({
      color: 0x34d399,
      side: DoubleSide,
      transparent: true,
      opacity: 0.55,
    });

    const selectedRingGeom = new RingGeometry(0.36, 0.47, ringSegs);
    const selectedRingMat = new MeshBasicMaterial({
      color: 0xfacc15,
      side: DoubleSide,
      transparent: true,
      opacity: 0.95,
    });

    const lastMoveGeom = new PlaneGeometry(tileSize * 0.94, tileSize * 0.94);
    const originPadMat = new MeshBasicMaterial({
      color: 0xf59e0b,
      side: DoubleSide,
      transparent: true,
      opacity: 0.24,
    });
    const destPadMat = new MeshBasicMaterial({
      color: 0xfacc15,
      side: DoubleSide,
      transparent: true,
      opacity: 0.36,
    });
    const originRingGeom = new RingGeometry(0.32, 0.44, ringSegs);
    const originRingMat = new MeshBasicMaterial({
      color: 0xf59e0b,
      side: DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const destRingGeom = new RingGeometry(0.35, 0.47, ringSegs);
    const destRingMat = new MeshBasicMaterial({
      color: 0xfde047,
      side: DoubleSide,
      transparent: true,
      opacity: 0.96,
    });
    const destPulseRingGeom = new RingGeometry(0.41, 0.48, ringSegs);
    const destPulseRingMat = new MeshBasicMaterial({
      color: 0xfbbf24,
      side: DoubleSide,
      transparent: true,
      opacity: 0.82,
    });

    // Piece materials (cached shared materials on lite & full)
    const parsedSideA = new Color(sideAColor);
    const parsedSideB = new Color(sideBColor);
    const sideAMat: Material = useLite
      ? new MeshLambertMaterial({
          color: parsedSideA,
          emissive: parsedSideA.clone().multiplyScalar(0.14),
        })
      : new MeshStandardMaterial({
          color: parsedSideA,
          emissive: parsedSideA.clone().multiplyScalar(0.14),
          emissiveIntensity: 1,
          roughness: 0.24,
          metalness: 0.14,
        });
    const sideBMat: Material = useLite
      ? new MeshLambertMaterial({
          color: parsedSideB,
          emissive: parsedSideB.clone().multiplyScalar(0.14),
        })
      : new MeshStandardMaterial({
          color: parsedSideB,
          emissive: parsedSideB.clone().multiplyScalar(0.14),
          emissiveIntensity: 1,
          roughness: 0.28,
          metalness: 0.28,
        });
    const sideAAccent = goldMat;
    const sideBAccent: Material = useLite
      ? new MeshLambertMaterial({ color: 0x94a3b8 })
      : new MeshStandardMaterial({
          color: 0x94a3b8,
          metalness: 0.72,
          roughness: 0.25,
        });

    const reusableMaterials = new Set<Material>([
      sideAMat,
      sideBMat,
      sideAAccent,
      sideBAccent,
      validRingMat,
      validCoreMat,
      selectedRingMat,
      originPadMat,
      destPadMat,
      originRingMat,
      destRingMat,
      destPulseRingMat,
    ]);
    const reusableGeoms = [
      validRingGeom,
      validCoreGeom,
      selectedRingGeom,
      lastMoveGeom,
      originRingGeom,
      destRingGeom,
      destPulseRingGeom,
    ];
    const disposeRemovedPieceGroup = (group: Group) => {
      group.traverse((child) => {
        if (child instanceof Mesh) {
          const mat = child.material;
          if (Array.isArray(mat)) {
            for (const m of mat) {
              if (m && !reusableMaterials.has(m) && !m.userData?.sharedCache) {
                m.dispose();
              }
            }
          } else if (mat && !reusableMaterials.has(mat) && !mat.userData?.sharedCache) {
            mat.dispose();
          }
        }
      });
    };

    const piecesGroup = new Group();
    stage.scene.add(piecesGroup);
    const trackedPieces = new Map<string, TrackedPieceNode>();
    let pulsingRings: Mesh[] = [];
    let destPulseRings: Mesh[] = [];
    let originPulseRings: Mesh[] = [];
    let hasSyncedOnce = false;
    let lastAnimatedMoveKey = '';
    let moveHighlightTimer = 0;
    let selectionPulseTimer = 0;

    const syncScene = () => {
      const {
        pieces: curPieces,
        selectedCell: sel,
        validTargets: targets,
        lastMove: lm,
      } = propsRef.current;

      // 1. Rebuild lightweight highlight overlays (glowing 3D origin amber ring + destination pulsing golden ring)
      overlaysGroup.clear();
      pulsingRings = [];
      destPulseRings = [];
      originPulseRings = [];

      if (lm) {
        const isDistinctOrigin = lm.from.row !== lm.to.row || lm.from.col !== lm.to.col;

        if (isDistinctOrigin) {
          const [fx, fz] = cellToWorld(lm.from.row, lm.from.col);
          const originPad = new Mesh(lastMoveGeom, originPadMat);
          originPad.rotation.x = -Math.PI * 0.5;
          originPad.position.set(fx, 0.008, fz);
          overlaysGroup.add(originPad);

          const originRing = new Mesh(originRingGeom, originRingMat);
          originRing.rotation.x = -Math.PI * 0.5;
          originRing.position.set(fx, 0.014, fz);
          overlaysGroup.add(originRing);
          originPulseRings.push(originRing);
        }

        const [tx, tz] = cellToWorld(lm.to.row, lm.to.col);
        const destPad = new Mesh(lastMoveGeom, destPadMat);
        destPad.rotation.x = -Math.PI * 0.5;
        destPad.position.set(tx, 0.009, tz);
        overlaysGroup.add(destPad);

        const destRing = new Mesh(destRingGeom, destRingMat);
        destRing.rotation.x = -Math.PI * 0.5;
        destRing.position.set(tx, 0.016, tz);
        overlaysGroup.add(destRing);

        const destPulse = new Mesh(destPulseRingGeom, destPulseRingMat);
        destPulse.rotation.x = -Math.PI * 0.5;
        destPulse.position.set(tx, 0.017, tz);
        overlaysGroup.add(destPulse);
        destPulseRings.push(destPulse);
      }

      if (sel) {
        const [wx, wz] = cellToWorld(sel.row, sel.col);
        const halo = new Mesh(selectedRingGeom, selectedRingMat);
        halo.rotation.x = -Math.PI * 0.5;
        halo.position.set(wx, 0.018, wz);
        overlaysGroup.add(halo);
      }

      for (const target of targets) {
        const [wx, wz] = cellToWorld(target.row, target.col);
        const ring = new Mesh(validRingGeom, validRingMat);
        ring.rotation.x = -Math.PI * 0.5;
        ring.position.set(wx, 0.022, wz);
        overlaysGroup.add(ring);
        pulsingRings.push(ring);

        const core = new Mesh(validCoreGeom, validCoreMat);
        core.rotation.x = -Math.PI * 0.5;
        core.position.set(wx, 0.019, wz);
        overlaysGroup.add(core);
      }

      const lmKey = lm ? `${lm.from.row},${lm.from.col}->${lm.to.row},${lm.to.col}` : '';
      const isFreshLastMove = Boolean(hasSyncedOnce && lmKey && lmKey !== lastAnimatedMoveKey);

      // 2. Reconcile 3D piece meshes by ID (preserving dramatic 580ms parabolic hop-slide, drop, & flip animations!)
      const activeIds = new Set<string>();
      for (const p of curPieces) {
        activeIds.add(p.id);
        const normKind = normalizePieceKind(p.kind);
        const [tx, tz] = cellToWorld(p.row, p.col);
        const existing = trackedPieces.get(p.id);

        if (
          existing &&
          existing.kind === normKind &&
          existing.side === p.side &&
          existing.label === p.label
        ) {
          if (existing.row !== p.row || existing.col !== p.col) {
            existing.startX = existing.group.position.x;
            existing.startZ = existing.group.position.z;
            existing.targetX = tx;
            existing.targetZ = tz;
            existing.moveT = 0;
            existing.dropT = 1;
            existing.flipT = 1;
            existing.row = p.row;
            existing.col = p.col;
            existing.group.traverse((child) => {
              child.userData.cell = { row: p.row, col: p.col };
            });
          }
        } else {
          const wasSameCellFlip = Boolean(
            hasSyncedOnce &&
              existing &&
              existing.row === p.row &&
              existing.col === p.col &&
              existing.side !== p.side,
          );
          const wasPromotedOrMoved = Boolean(
            isFreshLastMove &&
              lm &&
              lm.to.row === p.row &&
              lm.to.col === p.col &&
              (lm.from.row !== lm.to.row || lm.from.col !== lm.to.col),
          );
          const wasFreshDrop = Boolean(hasSyncedOnce && !existing && !wasPromotedOrMoved);

          if (existing) {
            piecesGroup.remove(existing.group);
            disposeRemovedPieceGroup(existing.group);
            trackedPieces.delete(p.id);
          }

          const group = buildPieceMeshGroup(
            normKind,
            p.side,
            p.side === 'a' ? sideAMat : sideBMat,
            p.side === 'a' ? sideAAccent : sideBAccent,
            sharedGeoms,
            useLite,
            p.label,
          );

          let startX = tx;
          let startZ = tz;
          let startY = 0.01;
          let moveT = 1;
          let dropT = 1;
          let flipT = 1;

          if (wasPromotedOrMoved && lm) {
            const [fx, fz] = cellToWorld(lm.from.row, lm.from.col);
            startX = fx;
            startZ = fz;
            moveT = 0;
          } else if (wasSameCellFlip) {
            flipT = 0;
          } else if (wasFreshDrop) {
            startY = 0.85;
            dropT = 0;
          }

          group.position.set(startX, startY, startZ);
          group.traverse((child) => {
            child.userData.cell = { row: p.row, col: p.col };
          });
          piecesGroup.add(group);

          trackedPieces.set(p.id, {
            group,
            kind: normKind,
            side: p.side,
            label: p.label,
            row: p.row,
            col: p.col,
            startX,
            startZ,
            targetX: tx,
            targetZ: tz,
            moveT,
            dropT,
            flipT,
          });
        }
      }

      for (const [id, node] of trackedPieces.entries()) {
        if (!activeIds.has(id)) {
          piecesGroup.remove(node.group);
          disposeRemovedPieceGroup(node.group);
          trackedPieces.delete(id);
        }
      }

      if (isFreshLastMove) {
        moveHighlightTimer = 1.4;
      }
      if (sel || targets.length > 0) {
        selectionPulseTimer = 0.9;
      }

      const shouldWake = hasSyncedOnce || isFreshLastMove || Boolean(sel) || targets.length > 0;
      hasSyncedOnce = true;
      lastAnimatedMoveKey = lmKey;

      // Wake on-demand WebGL loop smoothly to animate hops/flips/rings, then sleep at 0fps!
      if (shouldWake) {
        stage.wake(isFreshLastMove ? 750 : 250);
      }
    };

    syncSceneRef.current = syncScene;
    syncScene();

    // Pointer raycasting for crisp clicking on both pieces and tiles
    const raycaster = new Raycaster();
    const pointerNdc = new Vector2();
    const boardPlane = new Plane(new Vector3(0, 1, 0), 0);
    const planeHit = new Vector3();
    let downPos: { x: number; y: number } | null = null;

    const handlePointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!downPos) return;
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      downPos = null;
      if (dist > 14) return;

      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, stage.camera);

      // Prefer clicking piece meshes directly so tall crowns select their own square
      const pieceHits = raycaster.intersectObjects(piecesGroup.children, true);
      if (pieceHits.length > 0) {
        const cell = pieceHits[0].object.userData.cell as Board3DCell | undefined;
        if (cell) {
          onCellClickRef.current(cell.row, cell.col);
          return;
        }
      }

      // Check tiles next
      const tileHits = raycaster.intersectObjects(tileMeshes, false);
      if (tileHits.length > 0) {
        const cell = tileHits[0].object.userData.cell as Board3DCell | undefined;
        if (cell) {
          onCellClickRef.current(cell.row, cell.col);
          return;
        }
      }

      // Geometric plane fallback
      if (raycaster.ray.intersectPlane(boardPlane, planeHit)) {
        const c = Math.round(planeHit.x / tileSize + (cols - 1) / 2);
        const r = Math.round(planeHit.z / tileSize + (rows - 1) / 2);
        if (r >= 0 && r < rows && c >= 0 && c < cols) {
          onCellClickRef.current(r, c);
        }
      }
    };

    container.addEventListener('pointerdown', handlePointerDown);
    container.addEventListener('pointerup', handlePointerUp);

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            const s = stage.getSize();
            fitCamera(s.width, s.height);
            stage.renderNow();
          })
        : null;
    ro?.observe(container);

    // On-demand 60fps loop: runs smoothly during 580ms piece hops / flips / selection pulses, then sleeps at 0fps!
    stage.startDemandLoop((dt, elapsed) => {
      const sel = propsRef.current.selectedCell;
      let stillAnimating = false;

      // Brief tactile selection pulse then rest crisply
      if (selectionPulseTimer > 0) {
        selectionPulseTimer = Math.max(0, selectionPulseTimer - dt);
        const pulse = 1 + Math.sin(elapsed * 5.2) * 0.08 * (selectionPulseTimer / 0.9);
        for (const ring of pulsingRings) {
          ring.scale.setScalar(pulse);
        }
        if (selectionPulseTimer > 0) stillAnimating = true;
      } else {
        for (const ring of pulsingRings) {
          ring.scale.setScalar(1);
        }
      }

      // Crisp 1.4s ripple burst on newly played destination square, then hold steady glowing ring at 0fps
      if (moveHighlightTimer > 0) {
        moveHighlightTimer = Math.max(0, moveHighlightTimer - dt);
        const destWave = (elapsed * 1.45) % 1;
        destPulseRingMat.opacity = (1 - destWave) * 0.85;
        const destScale = 0.92 + destWave * 0.34;
        for (const ring of destPulseRings) {
          ring.scale.setScalar(destScale);
        }
        const originScale = 1 + Math.sin(elapsed * 3.8) * 0.05;
        for (const ring of originPulseRings) {
          ring.scale.setScalar(originScale);
        }
        if (moveHighlightTimer > 0) stillAnimating = true;
      } else {
        destPulseRingMat.opacity = 0.62;
        for (const ring of destPulseRings) {
          ring.scale.setScalar(1.04);
        }
        for (const ring of originPulseRings) {
          ring.scale.setScalar(1);
        }
      }

      // Animate dramatic 580ms parabolic hop-slide (0.85u arc), drop-in, 3D disc flip & selected lift
      for (const node of trackedPieces.values()) {
        if (node.moveT < 1) {
          stillAnimating = true;
          node.moveT = Math.min(1, node.moveT + dt / 0.58);
          const t = node.moveT;
          const ease = 1 - Math.pow(1 - t, 3);
          node.group.position.x = node.startX + (node.targetX - node.startX) * ease;
          node.group.position.z = node.startZ + (node.targetZ - node.startZ) * ease;
          node.group.position.y = 0.01 + Math.sin(t * Math.PI) * 0.85;
          const scalePulse = t > 0.82 ? 1 + Math.sin(((t - 0.82) / 0.18) * Math.PI) * 0.07 : 1;
          node.group.scale.setScalar(scalePulse);
          node.group.rotation.x = 0;
        } else if (node.dropT < 1) {
          stillAnimating = true;
          node.dropT = Math.min(1, node.dropT + dt / 0.44);
          const t = node.dropT;
          const inv = 1 - t;
          const bounce = t > 0.72 ? Math.sin(((t - 0.72) / 0.28) * Math.PI) * 0.14 : 0;
          node.group.position.y = 0.01 + inv * inv * 0.84 + bounce;
          node.group.scale.setScalar(1);
          node.group.rotation.x = 0;
        } else if (node.flipT < 1) {
          stillAnimating = true;
          node.flipT = Math.min(1, node.flipT + dt / 0.52);
          const t = node.flipT;
          node.group.position.y = 0.01 + Math.sin(t * Math.PI) * 0.48;
          node.group.rotation.x = Math.PI * (1 - t);
          node.group.scale.setScalar(1);
        } else {
          const isSelected = sel && sel.row === node.row && sel.col === node.col;
          const targetY = isSelected ? 0.18 : 0.01;
          const dy = targetY - node.group.position.y;
          if (Math.abs(dy) > 0.003) {
            node.group.position.y += dy * Math.min(1, Math.max(dt, 0.016) * 14);
            stillAnimating = true;
          } else {
            node.group.position.y = targetY;
          }
          node.group.rotation.x = 0;
          node.group.scale.setScalar(1);
        }
      }

      return stillAnimating;
    });

    return () => {
      syncSceneRef.current = null;
      ro?.disconnect();
      container.removeEventListener('pointerdown', handlePointerDown);
      container.removeEventListener('pointerup', handlePointerUp);
      stage.dispose();
      // Explicitly dispose reusable overlay & piece GPU resources even if detached on unmount
      for (const g of reusableGeoms) g.dispose();
      for (const m of reusableMaterials) m.dispose();
    };
  }, [rows, cols, lightColor, darkColor, sideAColor, sideBColor, profile.enableInteractive3D, profile.quality, profile.useLiteMaterials]);

  const pieceMap2D = useMemo(() => {
    const map = new Map<string, Board3DPiece>();
    for (const p of pieces) {
      map.set(`${p.row}:${p.col}`, p);
    }
    return map;
  }, [pieces]);

  const validTargetSet2D = useMemo(() => {
    const set = new Set<string>();
    for (const t of validTargets) set.add(`${t.row}:${t.col}`);
    return set;
  }, [validTargets]);

  const show2D = fallbackMode || !profile.enableInteractive3D;

  return (
    <div
      className={`relative w-full h-full min-h-0 flex items-center justify-center select-none ${className}`}
    >
      {/* Keep WebGL mount node always attached so 2D -> 3D toggling cleanly recreates the canvas */}
      <div
        ref={containerRef}
        className={`h-full w-full cursor-pointer touch-manipulation ${
          show2D ? 'invisible pointer-events-none absolute inset-0' : ''
        }`}
        role={show2D ? undefined : 'application'}
        aria-label={show2D ? undefined : `Bàn cờ 3D ${rows}x${cols}`}
      />

      {show2D && (
        <div
          className="relative rounded-xl p-1.5 shadow-2xl border-2 border-amber-500/60 bg-[#4A2511]"
          style={{
            aspectRatio: `${cols} / ${rows}`,
            height: 'min(100%, 100%)',
            maxWidth: '100%',
            maxHeight: '100%',
          }}
        >
          <div
            className="grid w-full h-full rounded-md overflow-hidden"
            style={{
              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: rows * cols }, (_, idx) => {
              const r = Math.floor(idx / cols);
              const c = idx % cols;
              const key = `${r}:${c}`;
              const isDark = (r + c) % 2 === 1;
              const piece = pieceMap2D.get(key);
              const isSelected = selectedCell?.row === r && selectedCell?.col === c;
              const isValid = validTargetSet2D.has(key);
              const isLastFrom = Boolean(
                lastMove &&
                  lastMove.from.row === r &&
                  lastMove.from.col === c &&
                  (lastMove.from.row !== lastMove.to.row || lastMove.from.col !== lastMove.to.col),
              );
              const isLastTo = Boolean(lastMove && lastMove.to.row === r && lastMove.to.col === c);

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onCellClick(r, c)}
                  aria-label={`Ô ${r + 1}-${c + 1}`}
                  className={`relative flex items-center justify-center cursor-pointer focus:outline-none ${
                    isLastFrom ? 'anim-origin-marker' : isLastTo ? 'anim-cell-ripple' : ''
                  }`}
                  style={{
                    backgroundColor: isDark ? darkColor : lightColor,
                    boxShadow: isSelected
                      ? 'inset 0 0 0 3px #FACC15'
                      : isLastTo
                        ? 'inset 0 0 0 99px rgba(250, 204, 21, 0.30)'
                        : undefined,
                  }}
                >
                  {isValid && (
                    <span className="pointer-events-none absolute inset-1.5 rounded-full border-2 border-emerald-400 bg-emerald-400/25" />
                  )}
                  {piece && (() => {
                    const norm = normalizePieceKind(piece.kind);
                    const animPieceClass = isLastTo ? 'anim-piece-drop' : '';
                    if (norm === 'disc' || norm === 'king_disc') {
                      return (
                        <span
                          key={`${piece.id}-${piece.row}-${piece.col}-${piece.side}`}
                          style={{
                            backgroundColor: piece.side === 'a' ? sideAColor : sideBColor,
                          }}
                          className={`relative z-10 w-[76%] h-[76%] rounded-full flex items-center justify-center text-[10px] font-black shadow-md border-2 ${animPieceClass} ${
                            piece.side === 'a'
                              ? 'text-amber-200 border-amber-400'
                              : 'text-amber-700 border-amber-500/80'
                          }`}
                        >
                          {piece.label ?? (norm === 'king_disc' ? '★' : '')}
                        </span>
                      );
                    }
                    const glyph = CHESS_GLYPH_2D[norm][piece.side];
                    return (
                      <span
                        key={`${piece.id}-${piece.row}-${piece.col}-${piece.side}`}
                        className={`relative z-10 leading-none text-base sm:text-xl font-bold drop-shadow ${animPieceClass} ${
                          piece.side === 'a' ? 'text-white [text-shadow:0_1px_2px_#18181B]' : 'text-[#18181B] [text-shadow:0_1px_1px_rgba(255,255,255,0.45)]'
                        }`}
                      >
                        {piece.label ?? glyph}
                      </span>
                    );
                  })()}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
