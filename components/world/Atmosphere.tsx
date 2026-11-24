"use client";

/*
 * Lightweight ambient layers for the live village. Everything here is procedural,
 * shader-driven, non-raycasted, properly disposed on unmount, and allocation-free
 * per frame so it stays fast on both desktop and mobile GPUs:
 *  - SelectionBeacon: architectural footprint border & pulse for selected / hovered building
 *  - FountainSpray:   GPU particle arcs on the central alun-alun fountain
 *  - CanalGlints:     twinkling sun glints along the irrigation canal
 *  - CloudShadows:    soft drifting tropical cloud shade over the diorama turf
 *  - Birds:           a small flock of kuntul (egrets) circling high over the village
 *  - LampGlow:        warm amber halos on the 12 street lamps during "senja" (dusk)
 */
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh,
  MeshLambertMaterial, NormalBlending, PlaneGeometry, Points, ShaderMaterial, Vector2,
  type OrthographicCamera,
} from "three";
import type { BuildingId } from "@/data/catalog";
import { locations } from "./locations";

type Clock = RefObject<number>;
const noopRaycast = () => {};

/** Footprint of each service building in world units (x = east, z = south). */
const footprints: Record<BuildingId, { w: number; d: number; r: number; dz: number }> = {
  perizinan: { w: 7.3, d: 5.0, r: .7, dz: .2 },
  umkm: { w: 7.3, d: 4.9, r: .7, dz: .25 },
  pangan: { w: 6.9, d: 4.9, r: .7, dz: .2 },
  halal: { w: 5.5, d: 5.5, r: 2.75, dz: .05 },
  informasi: { w: 7.6, d: 5.4, r: .8, dz: .15 },
};

const beaconVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const beaconFragment = /* glsl */ `
  uniform vec3 uColor; uniform vec3 uGlow; uniform float uTime; uniform float uOpacity;
  uniform vec2 uSize; uniform float uRadius; uniform float uPulse;
  varying vec2 vUv;
  float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main() {
    vec2 p = (vUv - 0.5) * (uSize + 3.2);
    float d = box(p, uSize * 0.5, uRadius);
    float line = smoothstep(0.085, 0.0, abs(d));
    float angle = atan(p.y, p.x);
    float dashPhase = fract(angle * 7.0 / 3.14159 + uTime * 0.16);
    float dash = smoothstep(0.42, 0.5, dashPhase) * smoothstep(0.98, 0.9, dashPhase);
    float outer = smoothstep(0.055, 0.0, abs(d - 0.48)) * dash;
    float wave = fract(uTime * 0.38);
    float pulse = smoothstep(0.26, 0.0, abs(d - wave * 1.4)) * (1.0 - wave) * uPulse;
    float halo = smoothstep(0.95, 0.0, d) * smoothstep(-0.85, 0.0, d) * 0.24;
    float alpha = (line * 0.92 + outer * 0.6 + pulse * 0.72 + halo) * uOpacity;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(mix(uColor, uGlow, pulse * 0.58 + halo * 1.2), alpha);
  }
`;

function beaconMaterial(pulse: number) {
  return new ShaderMaterial({
    vertexShader: beaconVertex, fragmentShader: beaconFragment, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: {
      uColor: { value: new Color() }, uGlow: { value: new Color("#fff4cc") }, uTime: { value: 0 },
      uOpacity: { value: 0 }, uSize: { value: new Vector2(7, 5) }, uRadius: { value: .6 }, uPulse: { value: pulse },
    },
  });
}

function Beacon({ wantedRef, clock, reduced, pulse, strength }: {
  wantedRef: RefObject<BuildingId | undefined>;
  clock: Clock;
  reduced: RefObject<boolean>;
  pulse: number;
  strength: number;
}) {
  const invalidate = useThree(state => state.invalidate);
  const mesh = useRef<Mesh>(null);
  const material = useMemo(() => beaconMaterial(pulse), [pulse]);
  const geometry = useMemo(() => new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), []);
  const shown = useRef<BuildingId | undefined>(undefined);

  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);

  useFrame((_, delta) => {
    const node = mesh.current;
    if (!node) return;
    const mat = node.material as ShaderMaterial;
    const wanted = wantedRef.current;
    const u = mat.uniforms;
    u.uTime.value = clock.current;
    const snap = reduced.current;
    const fade = snap ? 1 : Math.min(1, delta * 9);
    if (wanted !== shown.current) {
      u.uOpacity.value += (0 - u.uOpacity.value) * (snap ? 1 : Math.min(1, fade * 1.6));
      if (u.uOpacity.value < .03 || !shown.current || snap) {
        shown.current = wanted;
        if (wanted) {
          const site = locations[wanted], print = footprints[wanted];
          node.position.set(site.x, .295, site.z + print.dz);
          node.scale.set(print.w + 3.2, 1, print.d + 3.2);
          (u.uSize.value as Vector2).set(print.w, print.d);
          u.uRadius.value = print.r;
          (u.uColor.value as Color).set(site.ink).lerp(new Color("#faf2dc"), .16);
          if (snap) u.uOpacity.value = strength;
        } else if (snap) {
          u.uOpacity.value = 0;
        }
      }
      if (!snap) invalidate();
    } else {
      const goal = wanted ? strength : 0;
      const diff = goal - u.uOpacity.value;
      if (Math.abs(diff) > .004) {
        u.uOpacity.value += diff * fade;
        if (!snap) invalidate();
      } else {
        u.uOpacity.value = goal;
      }
    }
    node.visible = u.uOpacity.value > .01;
  });

  return <mesh ref={mesh} geometry={geometry} material={material} raycast={noopRaycast} renderOrder={3} visible={false} />;
}

export function SelectionBeacon({ selected, authorized, hovered, clock, reduced }: {
  selected: BuildingId | undefined;
  authorized?: BuildingId | undefined;
  hovered: RefObject<BuildingId | undefined>;
  clock: Clock;
  reduced: RefObject<boolean>;
}) {
  const selectedRef = useRef<BuildingId | undefined>(selected);
  const authorizedRef = useRef<BuildingId | undefined>(authorized);
  const authorityTargetRef = useRef<BuildingId | undefined>(undefined);
  const hoverTargetRef = useRef<BuildingId | undefined>(undefined);

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  useEffect(() => {
    authorizedRef.current = authorized;
  }, [authorized]);

  useFrame(() => {
    authorityTargetRef.current =
      authorizedRef.current && authorizedRef.current !== selectedRef.current
        ? authorizedRef.current
        : undefined;
    hoverTargetRef.current =
      hovered.current !== selectedRef.current && hovered.current !== authorityTargetRef.current
        ? hovered.current
        : undefined;
  });

  return <>
    <Beacon wantedRef={selectedRef} clock={clock} reduced={reduced} pulse={1} strength={.95} />
    <Beacon wantedRef={authorityTargetRef} clock={clock} reduced={reduced} pulse={1} strength={.78} />
    <Beacon wantedRef={hoverTargetRef} clock={clock} reduced={reduced} pulse={0} strength={.52} />
  </>;
}

/** Pixels per world unit for point sprites under the orthographic camera. */
function usePointScale() {
  const size = useThree(state => state.size);
  const dpr = useThree(state => state.viewport.dpr);
  return (camera: OrthographicCamera) => size.height * dpr * camera.zoom / Math.max(.001, camera.top - camera.bottom);
}

const sprayVertex = /* glsl */ `
  attribute vec3 aData; uniform float uTime; uniform float uScale; varying float vAlpha;
  void main() {
    float seed = aData.x; float angle = aData.y;
    float t = fract(uTime * (0.42 + seed * 0.22) + seed * 13.7);
    vec3 p;
    if (aData.z < 0.5) {
      float dist = 0.40 + t * 0.62;
      p = vec3(cos(angle) * dist, 0.53 + 0.36 * sin(3.14159 * t), sin(angle) * dist);
    } else {
      float dist = 0.05 + t * (0.72 + seed * 0.2);
      p = vec3(cos(angle) * dist, 2.12 + 0.32 * t - 1.9 * t * t, sin(angle) * dist);
    }
    p.z -= 0.08;
    vAlpha = smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.72, t);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = uScale * (0.036 + seed * 0.03);
  }
`;
const sprayFragment = /* glsl */ `
  uniform vec3 uColor; varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.15, d) * vAlpha * 0.85;
    if (a < 0.01) discard;
    gl_FragColor = vec4(uColor, a);
  }
`;

const daySprayColor = new Color("#ecfcf8");
const duskSprayColor = new Color("#ffe3be");

export function FountainSpray({ clock, dusk }: { clock: Clock; dusk: RefObject<number> }) {
  const scale = usePointScale();
  const points = useRef<Points>(null);
  const { geometry, material } = useMemo(() => {
    const jets = 4 * 34, crown = 90, data = new Float32Array((jets + crown) * 3);
    let seed = 7;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < jets + crown; i++) {
      const jet = i < jets;
      data[i * 3] = random();
      data[i * 3 + 1] = jet ? (Math.floor(i / 34) + .5) * Math.PI / 2 + (random() - .5) * .09 : random() * Math.PI * 2;
      data[i * 3 + 2] = jet ? 0 : 1;
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(new Float32Array((jets + crown) * 3), 3));
    geo.setAttribute("aData", new BufferAttribute(data, 3));
    const mat = new ShaderMaterial({
      vertexShader: sprayVertex, fragmentShader: sprayFragment, transparent: true, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uScale: { value: 40 }, uColor: { value: daySprayColor.clone() } },
    });
    return { geometry: geo, material: mat };
  }, []);

  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);

  useFrame(({ camera }) => {
    const node = points.current;
    if (!node) return;
    const mat = node.material as ShaderMaterial;
    mat.uniforms.uTime.value = clock.current;
    mat.uniforms.uScale.value = scale(camera as OrthographicCamera);
    (mat.uniforms.uColor.value as Color).copy(daySprayColor).lerp(duskSprayColor, dusk.current);
  });
  return <points ref={points} geometry={geometry} material={material} raycast={noopRaycast} frustumCulled={false} renderOrder={4} />;
}

/** Canal centreline copied from the Blender landscape (east, south). */
const canal = [[-16.75,6.45],[-15.62,7.37],[-13.87,7.89],[-11.43,8.0],[-9.12,7.99],[-6.37,8.01],[-3.70,8.14],[-1,8.20],[1.55,8.08],[3.94,7.96],[6.23,8.04],[8.5,8.24],[10.8,8.40],[13.23,8.09],[15.28,7.24],[16.35,5.41],[16.27,3.77],[16.13,1.62],[16.49,-.15],[16.88,-2.05]];

const glintVertex = /* glsl */ `
  attribute float aSeed; uniform float uTime; uniform float uScale; varying float vAlpha;
  void main() {
    float s = sin(uTime * (1.1 + aSeed * 1.7) + aSeed * 40.0);
    vAlpha = pow(max(s, 0.0), 10.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = uScale * (0.095 + aSeed * 0.07) * (0.6 + vAlpha * 0.6);
  }
`;
const glintFragment = /* glsl */ `
  uniform vec3 uColor; varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float star = max(smoothstep(0.08, 0.0, abs(c.x)) * smoothstep(0.5, 0.0, abs(c.y)), smoothstep(0.08, 0.0, abs(c.y)) * smoothstep(0.5, 0.0, abs(c.x)));
    float core = smoothstep(0.22, 0.0, length(c));
    float a = (star * 0.8 + core) * vAlpha;
    if (a < 0.01) discard;
    gl_FragColor = vec4(uColor, a);
  }
`;

const dayGlintColor = new Color("#fffbe6");
const duskGlintColor = new Color("#ffc978");

export function CanalGlints({ clock, dusk }: { clock: Clock; dusk: RefObject<number> }) {
  const scale = usePointScale();
  const points = useRef<Points>(null);
  const { geometry, material } = useMemo(() => {
    const count = 64, positions = new Float32Array(count * 3), seeds = new Float32Array(count);
    let seed = 91;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < count; i++) {
      const segment = Math.floor(random() * (canal.length - 1));
      const [x0, z0] = canal[segment], [x1, z1] = canal[segment + 1];
      const t = random(), len = Math.hypot(x1 - x0, z1 - z0), side = (random() - .5) * 1.0;
      positions[i * 3] = x0 + (x1 - x0) * t - (z1 - z0) / len * side;
      positions[i * 3 + 1] = .242;
      positions[i * 3 + 2] = z0 + (z1 - z0) * t + (x1 - x0) / len * side;
      seeds[i] = random();
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(positions, 3));
    geo.setAttribute("aSeed", new BufferAttribute(seeds, 1));
    const mat = new ShaderMaterial({
      vertexShader: glintVertex, fragmentShader: glintFragment, transparent: true, depthWrite: false,
      blending: AdditiveBlending, uniforms: { uTime: { value: 0 }, uScale: { value: 40 }, uColor: { value: dayGlintColor.clone() } },
    });
    return { geometry: geo, material: mat };
  }, []);

  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);

  useFrame(({ camera }) => {
    const node = points.current;
    if (!node) return;
    const mat = node.material as ShaderMaterial;
    mat.uniforms.uTime.value = clock.current;
    mat.uniforms.uScale.value = scale(camera as OrthographicCamera);
    (mat.uniforms.uColor.value as Color).copy(dayGlintColor).lerp(duskGlintColor, dusk.current);
  });
  return <points ref={points} geometry={geometry} material={material} raycast={noopRaycast} renderOrder={4} />;
}

const cloudVertex = /* glsl */ `
  varying vec2 vPos;
  void main() { vec4 world = modelMatrix * vec4(position, 1.0); vPos = world.xz; gl_Position = projectionMatrix * viewMatrix * world; }
`;
const cloudFragment = /* glsl */ `
  uniform float uTime; uniform float uStrength; uniform vec3 uTint; varying vec2 vPos;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main() {
    vec2 p = vPos * 0.085 + vec2(uTime * 0.022, uTime * 0.008);
    float n = noise(p) * 0.55 + noise(p * 2.1 + 3.7) * 0.3 + noise(p * 4.3 - 1.3) * 0.15;
    float shade = smoothstep(0.54, 0.76, n);
    float mask = smoothstep(0.0, -1.2, box(vPos, vec2(17.3, 9.2), 1.3));
    float a = shade * mask * uStrength;
    if (a < 0.004) discard;
    gl_FragColor = vec4(uTint, a);
  }
`;

export function CloudShadows({ clock, dusk }: { clock: Clock; dusk: RefObject<number> }) {
  const mesh = useRef<Mesh>(null);
  const material = useMemo(() => new ShaderMaterial({
    vertexShader: cloudVertex, fragmentShader: cloudFragment, transparent: true, depthWrite: false,
    blending: NormalBlending, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    uniforms: { uTime: { value: 0 }, uStrength: { value: .085 }, uTint: { value: new Color("#1d3427") } },
  }), []);
  const geometry = useMemo(() => new PlaneGeometry(36, 20).rotateX(-Math.PI / 2), []);

  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);

  useFrame(() => {
    const node = mesh.current;
    if (!node) return;
    const mat = node.material as ShaderMaterial;
    mat.uniforms.uTime.value = clock.current;
    mat.uniforms.uStrength.value = .085 * (1 - dusk.current * .65);
  });
  return <mesh ref={mesh} geometry={geometry} material={material} raycast={noopRaycast} position={[0, .287, 0]} renderOrder={2} />;
}

function wingGeometry(side: 1 | -1) {
  const geo = new BufferGeometry();
  const v = side === 1
    ? [0, 0, .07, .34, .02, -.02, 0, 0, -.09, .34, .02, -.02, .46, .03, -.11, 0, 0, -.09]
    : [0, 0, .07, 0, 0, -.09, -.34, .02, -.02, 0, 0, -.09, -.46, .03, -.11, -.34, .02, -.02];
  geo.setAttribute("position", new BufferAttribute(new Float32Array(v), 3));
  geo.computeVertexNormals();
  return geo;
}

const dayBirdColor = new Color("#f7f4e8");
const duskBirdColor = new Color("#ffe3c0");

export function Birds({ clock, dusk }: { clock: Clock; dusk: RefObject<number> }) {
  const flock = useRef<Group>(null);
  const parts = useMemo(() => {
    const material = new MeshLambertMaterial({ color: "#f7f4e8", side: DoubleSide });
    const body = new BufferGeometry();
    body.setAttribute("position", new BufferAttribute(new Float32Array([
      0, .03, .22, .05, 0, -.02, -.05, 0, -.02, 0, .03, .22, -.05, 0, -.02, 0, -.03, -.02,
      0, .03, .22, 0, -.03, -.02, .05, 0, -.02, .05, 0, -.02, 0, 0, -.2, -.05, 0, -.02,
    ]), 3));
    body.computeVertexNormals();
    return { material, body, left: wingGeometry(1), right: wingGeometry(-1) };
  }, []);

  useEffect(() => () => {
    parts.material.dispose();
    parts.body.dispose();
    parts.left.dispose();
    parts.right.dispose();
  }, [parts]);

  const birds = useMemo(() => [
    [0, 0, 0], [-.55, .12, -.5], [.55, .08, -.55], [-1.05, .2, -1.05], [1.1, .15, -1.1], [.1, .3, -1.6],
  ], []);

  useFrame(() => {
    const group = flock.current;
    if (!group) return;
    const t = clock.current;
    const angle = t * .085 + .65;
    group.position.set(Math.cos(angle) * 14.5, 7.2 + Math.sin(t * .4) * .32, Math.sin(angle) * 8.6 - 1.2);
    group.rotation.y = -angle + Math.PI;
    group.rotation.z = .08;
    const firstMesh = group.children[0]?.children[0] as Mesh | undefined;
    if (firstMesh) (firstMesh.material as MeshLambertMaterial).color.copy(dayBirdColor).lerp(duskBirdColor, dusk.current);
    group.children.forEach((bird, i) => {
      const flap = Math.sin(t * 7.2 + i * 1.35) * .52;
      bird.children[1].rotation.z = flap;
      bird.children[2].rotation.z = -flap;
      bird.position.y = birds[i][1] + Math.sin(t * 1.3 + i) * .06;
    });
  });

  return <group ref={flock}>
    {birds.map(([x, y, z], i) => <group key={i} position={[x, y, z]} scale={1.2}>
      <mesh geometry={parts.body} material={parts.material} raycast={noopRaycast} />
      <mesh geometry={parts.left} material={parts.material} raycast={noopRaycast} />
      <mesh geometry={parts.right} material={parts.material} raycast={noopRaycast} />
    </group>)}
  </group>;
}

/** Street lamp heads copied from the Blender landscape (east, south, arm direction). */
const lamps: [number, number, number][] = [
  ...[-4.11, 4.05].flatMap(x => [-1.54, 1.63].map(y => [x, y, x < 0 ? 0 : Math.PI] as [number, number, number])),
  ...[-13.46, -7.01, 7.04, 13.37].flatMap(x => [-1.35, 1.42].map(y => [x, y, y < 0 ? Math.PI / 2 : -Math.PI / 2] as [number, number, number])),
];

const haloVertex = /* glsl */ `
  uniform float uScale; uniform float uIntensity; uniform float uTime; attribute float aSeed; varying float vFlicker;
  void main() {
    vFlicker = 0.94 + 0.06 * sin(uTime * 3.2 + aSeed * 19.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = uScale * 1.35 * uIntensity * vFlicker;
  }
`;
const haloFragment = /* glsl */ `
  uniform float uIntensity; varying float vFlicker;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = (smoothstep(0.5, 0.0, d) * 0.52 + smoothstep(0.14, 0.0, d) * 0.65) * uIntensity * vFlicker;
    if (a < 0.01) discard;
    gl_FragColor = vec4(1.0, 0.80, 0.44, a);
  }
`;

export function LampGlow({ intensity, clock }: { intensity: RefObject<number>; clock: Clock }) {
  const scale = usePointScale();
  const points = useRef<Points>(null);
  const { geometry, material } = useMemo(() => {
    const positions = new Float32Array(lamps.length * 3);
    const seeds = new Float32Array(lamps.length);
    lamps.forEach(([x, y, turn], i) => {
      positions.set([x + .29 * Math.cos(turn), 1.67, y + .29 * Math.sin(turn)], i * 3);
      seeds[i] = i / lamps.length;
    });
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(positions, 3));
    geo.setAttribute("aSeed", new BufferAttribute(seeds, 1));
    const mat = new ShaderMaterial({
      vertexShader: haloVertex, fragmentShader: haloFragment, transparent: true, depthWrite: false,
      blending: AdditiveBlending, uniforms: { uScale: { value: 40 }, uIntensity: { value: 0 }, uTime: { value: 0 } },
    });
    return { geometry: geo, material: mat };
  }, []);

  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);

  useFrame(({ camera }) => {
    const node = points.current;
    if (!node) return;
    const mat = node.material as ShaderMaterial;
    mat.uniforms.uScale.value = scale(camera as OrthographicCamera);
    mat.uniforms.uIntensity.value = intensity.current;
    mat.uniforms.uTime.value = clock.current;
    node.visible = intensity.current > .02;
  });
  return <points ref={points} geometry={geometry} material={material} raycast={noopRaycast} renderOrder={5} />;
}
