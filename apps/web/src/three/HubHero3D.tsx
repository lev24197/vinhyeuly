import { useEffect, useRef, useState } from 'react';
import {
  AdditiveBlending,
  AmbientLight,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PointLight,
  Points,
  PointsMaterial,
  Shape,
  SphereGeometry,
  Vector2,
} from 'three';
import type { CoupleThemeId } from '../utils/themes';
import {
  getDicePipFaceTextures,
  getGoldTrimTexture,
  getMiniCardTexture,
  getSoftParticleTexture,
} from './ProceduralTextures';
import { ThreeStageManager } from './ThreeStageManager';
import { useGraphicsQuality } from './quality';

export interface HubHero3DProps {
  themeId?: CoupleThemeId;
  className?: string;
}

interface HeroPalette {
  heart: number;
  emissive: number;
  keyLight: number;
  rimLight: number;
  particle: number;
  cssFallback: string;
}

const THEME_HERO_PALETTES: Record<CoupleThemeId, HeroPalette> = {
  peach: {
    heart: 0xff5e84,
    emissive: 0x9f1239,
    keyLight: 0xffe4e6,
    rimLight: 0xfdba74,
    particle: 0xfda4af,
    cssFallback:
      'radial-gradient(circle at 20% 25%, rgba(255, 107, 139, 0.22), transparent 45%), radial-gradient(circle at 80% 30%, rgba(255, 154, 118, 0.24), transparent 45%), radial-gradient(circle at 50% 80%, rgba(253, 224, 71, 0.14), transparent 50%)',
  },
  midnight: {
    heart: 0xd946ef,
    emissive: 0x581c87,
    keyLight: 0xe9d5ff,
    rimLight: 0x38bdf8,
    particle: 0xc084fc,
    cssFallback:
      'radial-gradient(circle at 22% 24%, rgba(192, 132, 252, 0.28), transparent 46%), radial-gradient(circle at 78% 28%, rgba(244, 114, 182, 0.24), transparent 46%), radial-gradient(circle at 50% 82%, rgba(99, 102, 241, 0.22), transparent 52%)',
  },
  ocean: {
    heart: 0x0ea5e9,
    emissive: 0x075985,
    keyLight: 0xe0f2fe,
    rimLight: 0x2dd4bf,
    particle: 0x7dd3fc,
    cssFallback:
      'radial-gradient(circle at 20% 25%, rgba(14, 165, 233, 0.22), transparent 46%), radial-gradient(circle at 82% 28%, rgba(20, 184, 166, 0.24), transparent 46%), radial-gradient(circle at 50% 85%, rgba(186, 230, 253, 0.3), transparent 50%)',
  },
  matcha: {
    heart: 0x10b981,
    emissive: 0x065f46,
    keyLight: 0xd1fae5,
    rimLight: 0xa3e635,
    particle: 0x6ee7b7,
    cssFallback:
      'radial-gradient(circle at 20% 25%, rgba(16, 185, 129, 0.22), transparent 46%), radial-gradient(circle at 82% 28%, rgba(132, 204, 22, 0.2), transparent 46%), radial-gradient(circle at 50% 85%, rgba(187, 247, 208, 0.28), transparent 50%)',
  },
};

function createHeartGeometry(): ExtrudeGeometry {
  const shape = new Shape();
  shape.moveTo(0, -0.58);
  shape.bezierCurveTo(0.18, -0.35, 0.86, -0.02, 0.86, 0.44);
  shape.bezierCurveTo(0.86, 0.84, 0.44, 1.02, 0, 0.62);
  shape.bezierCurveTo(-0.44, 1.02, -0.86, 0.84, -0.86, 0.44);
  shape.bezierCurveTo(-0.86, -0.02, -0.18, -0.35, 0, -0.58);

  const geom = new ExtrudeGeometry(shape, {
    depth: 0.26,
    bevelEnabled: true,
    bevelSegments: 5,
    steps: 1,
    bevelSize: 0.14,
    bevelThickness: 0.14,
  });
  geom.center();
  return geom;
}

function createChessCrownGroup(goldMat: MeshStandardMaterial): Group {
  const group = new Group();
  const baseProfile = [
    new Vector2(0.0, 0.0),
    new Vector2(0.38, 0.0),
    new Vector2(0.34, 0.1),
    new Vector2(0.28, 0.24),
    new Vector2(0.36, 0.42),
    new Vector2(0.31, 0.44),
    new Vector2(0.22, 0.24),
    new Vector2(0.0, 0.22),
  ];
  const band = new Mesh(new LatheGeometry(baseProfile, 16), goldMat);
  group.add(band);

  const spireGeom = new ConeGeometry(0.075, 0.22, 6);
  const pearlGeom = new SphereGeometry(0.048, 10, 10);
  const pearlMat = new MeshStandardMaterial({
    color: 0xfffbeb,
    metalness: 0.35,
    roughness: 0.18,
  });

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const rx = Math.cos(angle) * 0.31;
    const rz = Math.sin(angle) * 0.31;

    const spire = new Mesh(spireGeom, goldMat);
    spire.position.set(rx, 0.5, rz);
    spire.rotation.z = -Math.cos(angle) * 0.18;
    spire.rotation.x = Math.sin(angle) * 0.18;
    group.add(spire);

    const pearl = new Mesh(pearlGeom, pearlMat);
    pearl.position.set(rx * 1.08, 0.62, rz * 1.08);
    group.add(pearl);
  }
  return group;
}

export function HubHero3D({ themeId = 'peach', className = '' }: HubHero3DProps) {
  const [quality] = useGraphicsQuality();
  const containerRef = useRef<HTMLDivElement>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  const themePaletteRef = useRef<HeroPalette>(THEME_HERO_PALETTES[themeId] ?? THEME_HERO_PALETTES.peach);
  const dynamicRefs = useRef<{
    heartMat: MeshPhysicalMaterial | null;
    keyLight: DirectionalLight | null;
    rimLight: PointLight | null;
    particleMat: PointsMaterial | null;
  }>({
    heartMat: null,
    keyLight: null,
    rimLight: null,
    particleMat: null,
  });

  useEffect(() => {
    const next = THEME_HERO_PALETTES[themeId] ?? THEME_HERO_PALETTES.peach;
    themePaletteRef.current = next;
    const { heartMat, keyLight, rimLight, particleMat } = dynamicRefs.current;
    if (heartMat) {
      heartMat.color.setHex(next.heart);
      heartMat.emissive.setHex(next.emissive);
    }
    if (keyLight) keyLight.color.setHex(next.keyLight);
    if (rimLight) rimLight.color.setHex(next.rimLight);
    if (particleMat) particleMat.color.setHex(next.particle);
  }, [themeId]);

  useEffect(() => {
    if (quality === 'off') {
      setFallbackMode(true);
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    const stage = ThreeStageManager.create(container, {
      quality,
      fov: 40,
      alpha: true,
      toneMappingExposure: 1.12,
      onContextLost: () => setFallbackMode(true),
    });

    if (!stage) {
      setFallbackMode(true);
      return;
    }
    setFallbackMode(false);

    const palette = themePaletteRef.current;
    stage.camera.position.set(0, 0.35, 7.6);
    stage.camera.lookAt(0, 0, 0);

    // Lighting
    const ambient = new AmbientLight(0xffffff, 0.85);
    const keyLight = new DirectionalLight(palette.keyLight, 1.55);
    keyLight.position.set(4.5, 6.2, 5.5);

    const rimLight = new PointLight(palette.rimLight, 2.8, 18);
    rimLight.position.set(-4.2, -1.8, 3.4);

    const warmSpot = new PointLight(0xfde68a, 1.8, 16);
    warmSpot.position.set(3.8, 2.2, 2.5);

    stage.scene.add(ambient, keyLight, rimLight, warmSpot);

    const rootGroup = new Group();
    stage.scene.add(rootGroup);

    // 1. Iridescent floating 3D Heart crystal centerpiece
    const heartMat = new MeshPhysicalMaterial({
      color: new Color(palette.heart),
      emissive: new Color(palette.emissive),
      emissiveIntensity: 0.32,
      metalness: 0.22,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      iridescence: quality === 'high' ? 0.65 : 0.0,
    });
    const heartMesh = new Mesh(createHeartGeometry(), heartMat);
    heartMesh.scale.setScalar(1.08);
    rootGroup.add(heartMesh);

    // 2. Orbiting 3D Playing Cards
    const cardSpecs: Array<{ rank: string; suit: '♠' | '♥' | '♦' | '♣'; radius: number; y: number; phase: number }> = [
      { rank: 'A', suit: '♥', radius: 3.1, y: 0.65, phase: 0.2 },
      { rank: 'K', suit: '♠', radius: 3.35, y: -0.55, phase: 1.85 },
      { rank: 'Q', suit: '♦', radius: 2.95, y: 0.35, phase: 3.5 },
      { rank: 'A', suit: '♣', radius: 3.25, y: -0.3, phase: 5.0 },
    ];
    const cardGeom = new BoxGeometry(0.76, 1.06, 0.032);
    const cardEdgeMat = new MeshStandardMaterial({ color: 0xfde68a, metalness: 0.65, roughness: 0.28 });
    const cardBackMat = new MeshStandardMaterial({
      map: getMiniCardTexture('A', '♥', true),
      roughness: 0.36,
      metalness: 0.1,
    });

    const cardMeshes = cardSpecs.map((spec) => {
      const frontMat = new MeshStandardMaterial({
        map: getMiniCardTexture(spec.rank, spec.suit, false),
        roughness: 0.32,
        metalness: 0.06,
      });
      const mesh = new Mesh(cardGeom, [
        cardEdgeMat,
        cardEdgeMat,
        cardEdgeMat,
        cardEdgeMat,
        frontMat,
        cardBackMat,
      ]);
      rootGroup.add(mesh);
      return { mesh, spec };
    });

    // 3. Tumbling 3D Dice
    const pipTextures = getDicePipFaceTextures();
    const diceMats = [
      pipTextures[2],
      pipTextures[3],
      pipTextures[1],
      pipTextures[4],
      pipTextures[0],
      pipTextures[5],
    ].map(
      (tex) =>
        new MeshStandardMaterial({
          map: tex,
          roughness: 0.24,
          metalness: 0.08,
        }),
    );
    const diceGeom = new BoxGeometry(0.56, 0.56, 0.56);
    const dieLeft = new Mesh(diceGeom, diceMats);
    dieLeft.position.set(-2.35, 1.35, 0.4);
    const dieRight = new Mesh(diceGeom, diceMats);
    dieRight.position.set(2.45, -1.15, 0.55);
    rootGroup.add(dieLeft, dieRight);

    // 4. Golden Poker Chips
    const goldMat = new MeshStandardMaterial({
      map: getGoldTrimTexture(),
      color: 0xfbbf24,
      metalness: 0.78,
      roughness: 0.22,
    });
    const chipGeom = new CylinderGeometry(0.36, 0.36, 0.09, 24);
    const chipColors = [0xe11d48, 0x0ea5e9, 0x10b981];
    const chipMeshes = chipColors.map((hex, i) => {
      const faceMat = new MeshStandardMaterial({ color: hex, roughness: 0.35, metalness: 0.25 });
      const chip = new Mesh(chipGeom, [goldMat, faceMat, faceMat]);
      chip.position.set(-2.8 + i * 0.48, -1.25 + i * 0.22, -0.35 + i * 0.2);
      chip.rotation.x = 0.65 + i * 0.2;
      chip.rotation.z = -0.3 + i * 0.25;
      rootGroup.add(chip);
      return chip;
    });

    // 5. Low-Poly Chess Crown
    const crownGroup = createChessCrownGroup(goldMat);
    crownGroup.position.set(2.25, 1.32, -0.1);
    crownGroup.scale.setScalar(0.92);
    rootGroup.add(crownGroup);

    // 6. Floating sparkle bokeh particles
    const particleCount = quality === 'high' ? 68 : 28;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 11;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 6.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 4.5 - 0.8;
    }
    const pGeom = new BufferGeometry();
    pGeom.setAttribute('position', new BufferAttribute(positions, 3));
    const particleMat = new PointsMaterial({
      color: new Color(palette.particle),
      map: getSoftParticleTexture(),
      size: quality === 'high' ? 0.22 : 0.18,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    const particles = new Points(pGeom, particleMat);
    stage.scene.add(particles);

    dynamicRefs.current = { heartMat, keyLight, rimLight, particleMat };

    // Subtle pointer parallax
    const pointer = { targetX: 0, targetY: 0, x: 0, y: 0 };
    const handlePointerMove = (e: PointerEvent) => {
      if (typeof window === 'undefined' || window.innerWidth === 0 || window.innerHeight === 0) return;
      pointer.targetX = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.targetY = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    stage.startLoop((dt, elapsed) => {
      pointer.x += (pointer.targetX - pointer.x) * Math.min(1, dt * 4.2);
      pointer.y += (pointer.targetY - pointer.y) * Math.min(1, dt * 4.2);

      rootGroup.rotation.y = pointer.x * 0.22;
      rootGroup.rotation.x = pointer.y * 0.12;

      // Heart float & gentle pulse
      heartMesh.position.y = Math.sin(elapsed * 1.45) * 0.18;
      heartMesh.rotation.y = Math.sin(elapsed * 0.65) * 0.42;
      heartMesh.rotation.z = Math.cos(elapsed * 0.5) * 0.08;

      // Orbiting cards
      for (const { mesh, spec } of cardMeshes) {
        const angle = elapsed * 0.34 + spec.phase;
        mesh.position.set(
          Math.cos(angle) * spec.radius,
          spec.y + Math.sin(elapsed * 1.1 + spec.phase) * 0.24,
          Math.sin(angle) * 1.55 - 0.5,
        );
        mesh.rotation.y = -angle + Math.PI * 0.5 + Math.sin(elapsed * 0.9 + spec.phase) * 0.35;
        mesh.rotation.z = Math.sin(elapsed * 0.7 + spec.phase) * 0.16;
      }

      // Tumbling dice
      dieLeft.rotation.x = elapsed * 0.65;
      dieLeft.rotation.y = elapsed * 0.82;
      dieLeft.position.y = 1.32 + Math.sin(elapsed * 1.3) * 0.16;

      dieRight.rotation.x = -elapsed * 0.58;
      dieRight.rotation.y = elapsed * 0.74;
      dieRight.position.y = -1.15 + Math.cos(elapsed * 1.25) * 0.16;

      // Poker chips bob
      chipMeshes.forEach((chip, i) => {
        chip.rotation.y = elapsed * (0.7 + i * 0.15);
        chip.position.y = -1.25 + i * 0.22 + Math.sin(elapsed * 1.5 + i) * 0.1;
      });

      // Chess crown royal float
      crownGroup.rotation.y = elapsed * 0.6;
      crownGroup.rotation.z = Math.sin(elapsed * 0.9) * 0.14;
      crownGroup.position.y = 1.3 + Math.sin(elapsed * 1.35 + 1.2) * 0.14;

      // Particles gentle drift
      particles.rotation.y = elapsed * 0.04;
      particles.position.y = Math.sin(elapsed * 0.4) * 0.18;
    });

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      dynamicRefs.current = { heartMat: null, keyLight: null, rimLight: null, particleMat: null };
      stage.dispose();
    };
  }, [quality]);

  const activePalette = THEME_HERO_PALETTES[themeId] ?? THEME_HERO_PALETTES.peach;
  const showFallback = fallbackMode || quality === 'off';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      {/* Keep WebGL mount node always attached so 2D -> 3D toggling cleanly recreates the canvas */}
      <div
        ref={containerRef}
        className={`h-full w-full opacity-90 ${showFallback ? 'invisible absolute inset-0' : ''}`}
      />
      {showFallback && (
        <div
          className="h-full w-full transition-all duration-500"
          style={{ background: activePalette.cssFallback }}
        />
      )}
    </div>
  );
}
