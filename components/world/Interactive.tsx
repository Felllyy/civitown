"use client";

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import {
  ACESFilmicToneMapping, BackSide, Color, DirectionalLight, DoubleSide, Group,
  HemisphereLight, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  OrthographicCamera, PCFShadowMap, PMREMGenerator, Scene as ThreeScene,
  ShadowMaterial, SphereGeometry, Vector3, type BufferGeometry, type Material,
  type Object3D, type WebGLRenderer,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { locationIds, locations, type Pins, type VillageProps } from "./locations";
import { animateVillage } from "./movement";
import { Birds, CanalGlints, CloudShadows, FountainSpray, LampGlow, SelectionBeacon } from "./Atmosphere";
import type { BuildingId } from "@/data/catalog";

interface Props extends VillageProps {
  pins: RefObject<Pins>;
  onPaint: () => void;
  onFailure: () => void;
}

const focusPoint = new Vector3(0, 1.22, -.28);
const anchors = locationIds.map(id => new Vector3(locations[id].x, locations[id].height, locations[id].z));

const daySunPos = new Vector3(-14, 26, -10);
const duskSunPos = new Vector3(-24, 13.5, -13);
const daySunColor = new Color("#ffefd0");
const duskSunColor = new Color("#ffaa55");
const dayHemiSky = new Color("#fff6e0");
const duskHemiSky = new Color("#ffcca0");
const dayHemiGround = new Color("#8fa892");
const duskHemiGround = new Color("#445862");
const dayRimColor = new Color("#cfe6dc");
const duskRimColor = new Color("#8caad0");
const dayShadowColor = new Color("#445744");
const duskShadowColor = new Color("#273044");
const hoverEmissive = new Color("#cfa055");
const duskEmissive = new Color("#ffba66");
const authorizedEmissive = new Color("#4da377");
const fullBuildingTint = new Color("#ffffff");
const lockedBuildingTint = new Color("#9ba59f");

function objectSite(object: Object3D): BuildingId | undefined {
  let ancestor: Object3D | null = object;
  while (ancestor) {
    if (Object.hasOwn(locations, ancestor.name)) return ancestor.name as BuildingId;
    ancestor = ancestor.parent;
  }
}

function disposeScene(scene: Group) {
  const materials = new Set<Material>(), geometries = new Set<BufferGeometry>();
  scene.traverse(node => {
    if (!(node instanceof Mesh)) return;
    geometries.add(node.geometry);
    for (const mat of [node.material].flat()) materials.add(mat);
  });
  for (const geo of geometries) geo.dispose();
  for (const mat of materials) mat.dispose();
}

/** Lightweight procedural sky/warm-bounce PMREM environment for soft diorama GI. */
function buildStudioEnvironment(gl: WebGLRenderer) {
  const pmrem = new PMREMGenerator(gl);
  pmrem.compileEquirectangularShader();
  const envScene = new ThreeScene();
  const domeGeo = new SphereGeometry(12, 16, 12);
  const domeMat = new MeshBasicMaterial({ color: "#eaf1e4", side: BackSide });
  const sunGeo = new SphereGeometry(2.4, 12, 8);
  const sunMat = new MeshBasicMaterial({ color: "#fff2d0" });
  const groundGeo = new SphereGeometry(11.6, 12, 8, 0, Math.PI * 2, Math.PI * .52, Math.PI * .48);
  const groundMat = new MeshBasicMaterial({ color: "#a5b596", side: BackSide });
  const dome = new Mesh(domeGeo, domeMat);
  const sun = new Mesh(sunGeo, sunMat);
  sun.position.set(-5, 7, -4);
  const ground = new Mesh(groundGeo, groundMat);
  envScene.add(dome, sun, ground);
  const target = pmrem.fromScene(envScene, .04);
  domeGeo.dispose(); domeMat.dispose();
  sunGeo.dispose(); sunMat.dispose();
  groundGeo.dispose(); groundMat.dispose();
  pmrem.dispose();
  return target;
}

function Scene({
  selected,
  onSelect,
  command,
  atmosphere = "siang",
  authorizedBuildingId,
  isAdminScoped = false,
  pins,
  onPaint,
  onFailure,
}: Props) {
  const getRenderer = useThree(state => state.get);
  const size = useThree(state => state.size);
  const invalidate = useThree(state => state.invalidate);
  const [scene, setScene] = useState<Group | null>(null);
  const controls = useRef<OrbitControls | null>(null);
  const target = useRef(new Vector3());
  const destination = useRef(new Vector3());
  const destinationZoom = useRef(1);
  const inFlight = useRef(false), painted = useRef(false), reduced = useRef(false);
  const priority = useRef<BuildingId | undefined>(undefined);
  const animated = useRef<Object3D[]>([]);
  const time = useRef(0);
  const duskMix = useRef(atmosphere === "senja" ? 1 : 0);
  const desiredDusk = useRef(atmosphere === "senja" ? 1 : 0);
  const hoverColors = useRef<Partial<Record<BuildingId, MeshStandardMaterial>>>({});
  const pointerOn = useRef<BuildingId | undefined>(undefined);
  const projected = useMemo(() => new Vector3(), []);
  const projectionDirty = useRef(true);
  const compassHost = useRef<HTMLElement | null>(null);
  const hemiLight = useRef<HemisphereLight>(null);
  const sunLight = useRef<DirectionalLight>(null);
  const rimLight = useRef<DirectionalLight>(null);
  const shadowMat = useRef<ShadowMaterial>(null);

  const compact = size.width / size.height <= 1.5;
  const viewVector = useMemo(() => compact ? new Vector3(24, 26, 23) : new Vector3(12, 23, 31), [compact]);
  const overviewWidth = Math.max(compact ? 42.0 : 43.4, (compact ? 35.2 : 22.55) * size.width / size.height);
  const selectedId = selected && Object.hasOwn(locations, selected) ? selected as BuildingId : undefined;

  useEffect(() => {
    desiredDusk.current = atmosphere === "senja" ? 1 : 0;
    invalidate();
  }, [atmosphere, invalidate]);

  useEffect(() => {
    const { gl, scene: rootScene } = getRenderer();
    const envRT = buildStudioEnvironment(gl);
    rootScene.environment = envRT.texture;
    invalidate();
    return () => {
      rootScene.environment = null;
      envRT.dispose();
    };
  }, [getRenderer, invalidate]);

  useEffect(() => {
    const controller = new AbortController();
    let loaded: Group | undefined;
    async function load() {
      const response = await fetch("/world/village.glb", { signal: controller.signal });
      if (!response.ok) throw new Error("Model desa tidak tersedia");
      const asset = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await response.arrayBuffer(), "/world/");
      const model = asset.scene;
      if (controller.signal.aborted) { disposeScene(model); return; }
      const moving: Object3D[] = [];
      const colors: Partial<Record<BuildingId, MeshStandardMaterial>> = {};
      const sharedTuned = new Set<Material>();
      model.traverse(node => {
        if (/^(Vehicle|Citizen|Reeds)\d\d$/.test(node.name)) moving.push(node);
        if (!(node instanceof Mesh)) return;
        const id = objectSite(node);
        node.castShadow = !/^(Vehicle|Citizen|Reeds)/.test(node.parent?.name || node.name);
        node.receiveShadow = true;
        if (!id) {
          node.raycast = () => {};
          const mat = node.material;
          if (mat instanceof MeshStandardMaterial && !sharedTuned.has(mat)) {
            mat.roughness = .87;
            mat.envMapIntensity = .12;
            sharedTuned.add(mat);
          }
          return;
        }
        if (!colors[id]) {
          const material = (node.material as MeshStandardMaterial).clone();
          material.roughness = .85;
          material.envMapIntensity = .15;
          material.emissive.copy(hoverEmissive);
          material.emissiveIntensity = 0;
          colors[id] = material;
        }
        node.material = colors[id];
      });
      hoverColors.current = colors;
      animated.current = moving;
      getRenderer().gl.shadowMap.needsUpdate = true;
      loaded = model; setScene(model); invalidate();
    }
    load().catch(() => { if (!controller.signal.aborted) onFailure(); });
    return () => { controller.abort(); if (loaded) disposeScene(loaded); };
  }, [getRenderer, invalidate, onFailure]);

  useLayoutEffect(() => {
    const { camera, gl } = getRenderer();
    const orbit = new OrbitControls(camera, gl.domElement);
    compassHost.current = gl.domElement.closest(".world-frame");
    orbit.enableDamping = true; orbit.dampingFactor = .11; orbit.rotateSpeed = .5;
    orbit.zoomSpeed = .78; orbit.panSpeed = .71;
    orbit.minPolarAngle = Math.PI * .17; orbit.maxPolarAngle = Math.PI * .39;
    orbit.minZoom = .79; orbit.maxZoom = 2.85;
    orbit.maxTargetRadius = 16; orbit.cursor.copy(focusPoint);
    orbit.screenSpacePanning = false;
    orbit.addEventListener("start", () => { inFlight.current = false; });
    orbit.addEventListener("change", () => { projectionDirty.current = true; invalidate(); });
    controls.current = orbit;
    return () => {
      orbit.dispose();
      controls.current = null;
      compassHost.current?.style.removeProperty("--compass-angle");
      compassHost.current = null;
    };
  }, [getRenderer, invalidate]);

  useLayoutEffect(() => {
    const orbit = controls.current;
    if (!orbit) return;
    const camera = getRenderer().camera as OrthographicCamera;
    projectionDirty.current = true;
    const half = overviewWidth / 2;
    camera.left = -half; camera.right = half;
    camera.top = half * size.height / size.width; camera.bottom = -camera.top;
    camera.near = .1; camera.far = 180; camera.updateProjectionMatrix();
    const focus = selectedId ? locations[selectedId] : null;
    target.current.copy(focus ? new Vector3(focus.x, 1.75, focus.z) : focusPoint);
    destination.current.copy(target.current).add(viewVector);
    destinationZoom.current = focus ? (compact ? 1.96 : 1.72) : 1;
    priority.current = selectedId;
    if (!painted.current || reduced.current) {
      orbit.target.copy(target.current); camera.position.copy(destination.current);
      camera.zoom = destinationZoom.current; camera.updateProjectionMatrix();
      orbit.update();
    }
    inFlight.current = true; invalidate();
  }, [getRenderer, compact, invalidate, overviewWidth, selectedId, size.height, size.width, viewVector]);

  useEffect(() => {
    const orbit = controls.current;
    if (!command || !orbit) return;
    const camera = getRenderer().camera as OrthographicCamera;
    if (command.kind === "reset") {
      target.current.copy(focusPoint); destination.current.copy(focusPoint).add(viewVector);
      destinationZoom.current = 1;
    } else if (command.kind === "north") {
      target.current.copy(orbit.target);
      destination.current.copy(orbit.target).add(viewVector);
      destinationZoom.current = inFlight.current ? destinationZoom.current : camera.zoom;
    } else {
      target.current.copy(orbit.target); destination.current.copy(camera.position);
      const factor = command.kind === "in" ? 1.28 : 1 / 1.28;
      destinationZoom.current = MathUtils.clamp((inFlight.current ? destinationZoom.current : camera.zoom) * factor, orbit.minZoom, orbit.maxZoom);
    }
    inFlight.current = true; invalidate();
  }, [getRenderer, command, invalidate, viewVector]);

  useEffect(() => {
    const el = getRenderer().gl.domElement;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = true, timer: ReturnType<typeof setInterval> | undefined;
    const update = () => {
      reduced.current = media.matches;
      if (timer !== undefined) clearInterval(timer);
      timer = undefined;
      if (visible && !document.hidden && !media.matches) timer = setInterval(invalidate, compact ? 1000 / 24 : 1000 / 30);
      invalidate();
    };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); });
    observer.observe(el); update();
    const lost = (event: Event) => { event.preventDefault(); onFailure(); };
    media.addEventListener("change", update); document.addEventListener("visibilitychange", update);
    el.addEventListener("webglcontextlost", lost);
    return () => {
      observer.disconnect(); clearInterval(timer);
      media.removeEventListener("change", update); document.removeEventListener("visibilitychange", update);
      el.removeEventListener("webglcontextlost", lost); el.style.cursor = "";
    };
  }, [compact, getRenderer, invalidate, onFailure]);

  useFrame(({ camera: frameCamera, gl }, delta) => {
    const camera = frameCamera as OrthographicCamera;
    const orbit = controls.current;
    if (!orbit) return;
    const dt = Math.min(delta, .06);
    if (inFlight.current) {
      projectionDirty.current = true;
      const mix = reduced.current ? 1 : 1 - Math.exp(-6.9 * dt);
      orbit.target.lerp(target.current, mix); camera.position.lerp(destination.current, mix);
      camera.zoom = MathUtils.lerp(camera.zoom, destinationZoom.current, mix); camera.updateProjectionMatrix();
      if (camera.position.distanceToSquared(destination.current) < .00002 && Math.abs(camera.zoom - destinationZoom.current) < .001) {
        inFlight.current = false;
        gl.domElement.dataset.focused = priority.current ?? "desa";
      } else invalidate();
    }

    // Smoothly transition atmosphere lighting between siang (day) and senja (golden hour).
    const duskDelta = desiredDusk.current - duskMix.current;
    if (Math.abs(duskDelta) > .002 || !painted.current) {
      duskMix.current = reduced.current ? desiredDusk.current : MathUtils.lerp(duskMix.current, desiredDusk.current, 1 - Math.exp(-5.2 * dt));
      if (Math.abs(desiredDusk.current - duskMix.current) <= .002) duskMix.current = desiredDusk.current;
      else invalidate();
      const d = duskMix.current;
      if (hemiLight.current) {
        hemiLight.current.color.copy(dayHemiSky).lerp(duskHemiSky, d);
        hemiLight.current.groundColor.copy(dayHemiGround).lerp(duskHemiGround, d);
        hemiLight.current.intensity = MathUtils.lerp(.96, .72, d);
      }
      if (sunLight.current) {
        sunLight.current.position.copy(daySunPos).lerp(duskSunPos, d);
        sunLight.current.color.copy(daySunColor).lerp(duskSunColor, d);
        sunLight.current.intensity = MathUtils.lerp(2.65, 3.0, d);
        gl.shadowMap.needsUpdate = true;
      }
      if (rimLight.current) {
        rimLight.current.color.copy(dayRimColor).lerp(duskRimColor, d);
        rimLight.current.intensity = MathUtils.lerp(.20, .48, d);
      }
      if (shadowMat.current) {
        shadowMat.current.color.copy(dayShadowColor).lerp(duskShadowColor, d);
        shadowMat.current.opacity = MathUtils.lerp(.24, .32, d);
      }
      gl.toneMappingExposure = MathUtils.lerp(1.0, .96, d);
    }

    orbit.update(dt); camera.updateMatrixWorld();
    if (!scene) return;
    if (!reduced.current) time.current += dt;
    if (!reduced.current || !painted.current) animateVillage(animated.current, time.current);

    const hasFocus = Boolean(selectedId);
    for (let index = 0; index < locationIds.length; index++) {
      const id = locationIds[index], pin = pins.current[id];
      if (!pin) continue;
      if (projectionDirty.current) {
        projected.copy(anchors[index]).project(camera);
        const x = (.5 + projected.x * .5) * size.width, y = (.5 - projected.y * .5) * size.height;
        pin.style.setProperty("--live-x", x.toFixed(1) + "px");
        pin.style.setProperty("--live-y", y.toFixed(1) + "px");
        const topEdge = id === selectedId ? 26 : 38;
        const inBounds = x > 16 && x < size.width - 16 && y > topEdge && y < size.height - 10;
        const hitsHud = hasFocus && id !== selectedId && (
          (x < 178 && y < 64) ||
          (x > size.width - 74 && y < 66) ||
          (x > size.width - 216 && y > size.height - 64)
        );
        pin.setAttribute("data-visible", String(inBounds && !hitsHud));
        pin.setAttribute("data-receded", String(hasFocus && id !== selectedId));
      }
      const material = hoverColors.current[id];
      if (material) {
        const isHovered = id === pointerOn.current;
        const isSelected = id === selectedId;
        const isOwnAuthorized = Boolean(isAdminScoped && authorizedBuildingId === id);
        const isLockedBuilding = Boolean(isAdminScoped && authorizedBuildingId && authorizedBuildingId !== id);
        const warmBase = duskMix.current * .045;

        if (isLockedBuilding) {
          material.color.copy(lockedBuildingTint);
          material.roughness = .94;
          material.emissive.copy(hoverEmissive).lerp(duskEmissive, duskMix.current);
          material.emissiveIntensity = isSelected ? .035 : isHovered ? .05 : 0;
        } else if (isOwnAuthorized) {
          material.color.copy(fullBuildingTint);
          material.roughness = .80;
          material.emissive.copy(authorizedEmissive).lerp(hoverEmissive, isHovered ? .6 : .22);
          material.emissiveIntensity = isHovered ? .16 + warmBase : isSelected ? .095 + warmBase : .06 + warmBase;
        } else {
          material.color.copy(fullBuildingTint);
          material.roughness = .85;
          material.emissive.copy(hoverEmissive).lerp(duskEmissive, duskMix.current);
          material.emissiveIntensity = isHovered ? .12 + warmBase : isSelected ? .045 + warmBase : warmBase;
        }
      }
    }
    if (projectionDirty.current) {
      const basis = camera.matrixWorld.elements;
      const bearing = Math.atan2(-basis[2], -basis[6]);
      compassHost.current?.style.setProperty("--compass-angle", bearing.toFixed(4) + "rad");
      projectionDirty.current = false;
    }
    if (!painted.current) { painted.current = true; onPaint(); }
  });

  function pointerMove(event: ThreeEvent<PointerEvent>) {
    const id = objectSite(event.object);
    event.stopPropagation();
    pointerOn.current = id; getRenderer().gl.domElement.style.cursor = id ? "pointer" : "grab";
    invalidate();
  }

  return <>
    <hemisphereLight ref={hemiLight} color="#fff6e0" groundColor="#8fa892" intensity={.96} />
    <directionalLight ref={sunLight} position={[-14, 26, -10]} intensity={2.65} color="#ffefd0" castShadow
      shadow-mapSize-width={compact ? 1024 : 2048} shadow-mapSize-height={compact ? 1024 : 2048}
      shadow-camera-left={-22} shadow-camera-right={22} shadow-camera-top={21} shadow-camera-bottom={-21}
      shadow-intensity={.88} shadow-radius={2.4} shadow-camera-near={.1} shadow-camera-far={72} shadow-bias={-.00018} shadow-normalBias={.022} />
    <directionalLight ref={rimLight} position={[16, 15, 14]} intensity={.20} color="#cfe6dc" />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -.937, 0]} receiveShadow raycast={() => {}}>
      <planeGeometry args={[130, 130]} />
      <shadowMaterial ref={shadowMat} color="#445744" transparent opacity={.24} depthWrite={false} side={DoubleSide} />
    </mesh>
    {scene && <>
      <primitive object={scene} onClick={(event: ThreeEvent<MouseEvent>) => {
        const id = objectSite(event.object);
        if (id && event.delta < 5) { event.stopPropagation(); onSelect(id); }
      }} onPointerMove={pointerMove} onPointerOut={() => { pointerOn.current = undefined; getRenderer().gl.domElement.style.cursor = "grab"; invalidate(); }} />
      <CloudShadows clock={time} dusk={duskMix} />
      <SelectionBeacon
        selected={selectedId}
        authorized={isAdminScoped ? (authorizedBuildingId ?? undefined) : undefined}
        hovered={pointerOn}
        clock={time}
        reduced={reduced}
      />
      <FountainSpray clock={time} dusk={duskMix} />
      <CanalGlints clock={time} dusk={duskMix} />
      <Birds clock={time} dusk={duskMix} />
      <LampGlow intensity={duskMix} clock={time} />
    </>}
  </>;
}

export default function Interactive(props: Props) {
  return <Canvas orthographic frameloop="demand" dpr={[1, 1.65]}
    camera={{ position: [12, 23.9, 31], near: .1, far: 180 }}
    gl={{ alpha: true, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: false }}
    shadows={{ type: PCFShadowMap, autoUpdate: false, needsUpdate: true }}
    onCreated={({ gl }) => {
      gl.setClearColor(new Color("#e6efe3"), 0);
      gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = 1.01;
      gl.domElement.style.cursor = "grab";
      gl.domElement.setAttribute("aria-label", "Desa tiga dimensi, pilih lokasi melalui tombol pada peta");
    }}
  ><Scene {...props} /></Canvas>;
}
