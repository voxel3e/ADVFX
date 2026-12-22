"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { Canvas, useFrame } from "@react-three/fiber";
import { AdaptiveDpr, Environment, Html, Lightformer, useGLTF } from "@react-three/drei";
import * as THREE from "three";

import { HERO_MODEL_ROTATION_MS } from "@/config/hero-motion";
import type { HeroProduct } from "@/config/hero-products";
import { prepareHeroModel } from "@/lib/sculpt-preview";
import { useModelUrl } from "@/lib/useModelUrl";
import "@/lib/gltf-decoders";


function lowMemoryDevice() {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return memory !== undefined && memory <= 4;
}

const ENTER_DURATION = 0.85;
const EXIT_DURATION = 0.7;
const TOTAL_CYCLE = HERO_MODEL_ROTATION_MS / 1000;
const ROTATION_DURATION = Math.max(TOTAL_CYCLE - ENTER_DURATION, 4);

const MODEL_SIZE = 3.15;
const ENTER_START_X = 3.8;
const EXIT_END_X = -3.8;
const ROTATION_RADIANS = Math.PI * 2;
const DRAG_ROTATION_SPEED = 0.009;
const DRAG_TILT_SPEED = 0.006;
const AUTO_ROTATION_SPEED = ROTATION_RADIANS / ROTATION_DURATION;
const MAX_TILT = THREE.MathUtils.degToRad(78);

type ModelMode = "enter" | "exit";

interface InteractionState {
  active: boolean;
  lastX: number;
  lastY: number;
  rotationY: number;
  rotationX: number;
}

interface HeroModelProps {
  path: string;
  mode: ModelMode;
  interactionRef: React.MutableRefObject<InteractionState>;
  isInteractionPaused?: boolean;
  onLoaded?: (studio: boolean) => void;
}

function LoadedHeroModel({
  path,
  mode,
  interactionRef,
  isInteractionPaused = false,
  onLoaded,
}: HeroModelProps) {
  const { scene } = useGLTF(path, true, true);
  const groupRef = useRef<THREE.Group>(null);
  const rotationRef = useRef<THREE.Group>(null);
  const elapsedRef = useRef(0);

  const preparedModel = useMemo(() => {
    const model = scene.clone(true);
    const box = new THREE.Box3().setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDimension = Math.max(size.x, size.y, size.z) || 1;

    // Keep the model's bounds centered, then scale the parent pivot. Scaling
    // the translated model itself moves its center by (scale - 1) * center.
    model.position.sub(center);
    const pivot = new THREE.Group();
    pivot.add(model);
    pivot.scale.setScalar(MODEL_SIZE / maxDimension);

    return { model: pivot, ...prepareHeroModel(model, lowMemoryDevice()) };
  }, [scene]);

  useEffect(() => () => preparedModel.dispose(), [preparedModel]);

  useEffect(() => {
    elapsedRef.current = 0;

    if (groupRef.current) {
      groupRef.current.position.set(
        mode === "enter" ? ENTER_START_X : 0,
        0,
        0,
      );
      groupRef.current.scale.setScalar(mode === "enter" ? 0.92 : 1);
    }

    if (rotationRef.current) {
      rotationRef.current.rotation.set(
        interactionRef.current.rotationX,
        interactionRef.current.rotationY,
        0,
      );
    }

    preparedModel.materials.forEach((material) => {
      material.opacity = mode === "enter" ? 0 : 1;
    });

    if (mode === "enter") {
      const frame = window.requestAnimationFrame(() => {
        onLoaded?.(preparedModel.useStudio);
      });

      return () => window.cancelAnimationFrame(frame);
    }
  }, [mode, onLoaded, preparedModel, interactionRef]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    const rotation = rotationRef.current;

    if (!group || !rotation) return;

    if (mode === "enter") {
      if (!isInteractionPaused) elapsedRef.current += delta;

      const elapsed = elapsedRef.current;
      const enterProgress = Math.min(elapsed / ENTER_DURATION, 1);
      const eased = THREE.MathUtils.smootherstep(enterProgress, 0, 1);

      group.position.x = THREE.MathUtils.lerp(ENTER_START_X, 0, eased);
      group.scale.setScalar(THREE.MathUtils.lerp(0.92, 1, eased));

      preparedModel.materials.forEach((material) => {
        material.opacity = eased;
      });

      if (elapsed > ENTER_DURATION) {
        if (interactionRef.current.active || isInteractionPaused) {
          rotation.rotation.y = interactionRef.current.rotationY;
          rotation.rotation.x = interactionRef.current.rotationX;
        } else {
          rotation.rotation.y += AUTO_ROTATION_SPEED * delta;
          rotation.rotation.x = THREE.MathUtils.damp(
            rotation.rotation.x,
            0,
            5,
            delta,
          );

          interactionRef.current.rotationY = rotation.rotation.y;
          interactionRef.current.rotationX = rotation.rotation.x;
        }
      }

      return;
    }

    // Exit animation is independent from the interaction pause.
    // The outgoing model always moves left and fades out.
    elapsedRef.current += delta;

    const elapsed = elapsedRef.current;
    const exitProgress = Math.min(elapsed / EXIT_DURATION, 1);
    const exitEase = THREE.MathUtils.smootherstep(exitProgress, 0, 1);

    group.position.x = THREE.MathUtils.lerp(0, EXIT_END_X, exitEase);
    group.scale.setScalar(THREE.MathUtils.lerp(1, 0.86, exitEase));

    const opacity = THREE.MathUtils.lerp(1, 0, exitEase);

    preparedModel.materials.forEach((material) => {
      material.opacity = opacity;
    });
  });

  return (
    <group ref={groupRef}>
      <group ref={rotationRef}>
        <primitive object={preparedModel.model} />
      </group>
    </group>
  );
}

function HeroModel({
  path,
  mode,
  interactionRef,
  isInteractionPaused = false,
  onLoaded,
}: HeroModelProps) {
  const { blobUrl, progress, error, retry } = useModelUrl(path);

  if (error) {
    return (
      <Html center>
        <button
          type="button"
          onClick={retry}
          className="rounded-full border border-white/15 bg-black/70 px-4 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-white backdrop-blur-md"
        >
          Retry 3D · {Math.max(0, progress)}%
        </button>
      </Html>
    );
  }

  if (!blobUrl) return null;

  return (
    <LoadedHeroModel
      path={blobUrl}
      mode={mode}
      interactionRef={interactionRef}
      isInteractionPaused={isInteractionPaused}
      onLoaded={onLoaded}
    />
  );
}

function HeroLights({ studio }: { studio: boolean }) {
  const fill = useRef<THREE.AmbientLight>(null);
  const key = useRef<THREE.DirectionalLight>(null);
  const rim = useRef<THREE.DirectionalLight>(null);
  const accent = useRef<THREE.PointLight>(null);
  const blend = useRef(0);

  // Both slides share one canvas, so ease the lighting through the crossfade.
  useFrame(({ gl, scene }, delta) => {
    const t = THREE.MathUtils.damp(blend.current, studio ? 1 : 0, 8, delta);
    blend.current = t;
    gl.toneMappingExposure = THREE.MathUtils.lerp(1.05, 0.86, t);
    scene.environmentIntensity = THREE.MathUtils.lerp(0.45, 0.18, t);
    if (fill.current) fill.current.intensity = THREE.MathUtils.lerp(1.75, 0.35, t);
    if (key.current) key.current.intensity = THREE.MathUtils.lerp(2.1, 2.5, t);
    if (rim.current) rim.current.intensity = THREE.MathUtils.lerp(0.55, 1.15, t);
    if (accent.current) accent.current.intensity = 0.8 * (1 - t);
  });

  return (
    <>
      <ambientLight ref={fill} intensity={1.75} />
      <directionalLight ref={key} position={[5, 7, 5]} intensity={2.1} />
      <directionalLight ref={rim} position={[-3, 2, -2]} intensity={0.55} />
      <pointLight ref={accent} position={[-2, 1, 3]} intensity={0.8} distance={8} color="#8b5cf6" />
    </>
  );
}

function LoadingState() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 z-20 flex items-center justify-center"
    >
      <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-primary/70" />
    </div>
  );
}

interface ProductViewerProps {
  products: HeroProduct[];
  activeIndex: number;
  onHoldChange?: (held: boolean) => void;
}

export function ProductViewer({
  products,
  activeIndex,
  onHoldChange,
}: ProductViewerProps) {
  const currentIndexRef = useRef(activeIndex);

  const interactionRef = useRef<InteractionState>({
    active: false,
    lastX: 0,
    lastY: 0,
    rotationY: 0,
    rotationX: 0,
  });

  const [previousIndex, setPreviousIndex] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isInteracting, setIsInteracting] = useState(false);

  // Stop rendering while the hero is scrolled out of view or the tab is hidden,
  // so the GPU/main thread are free for scrolling and the rest of the page.
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [isOnScreen, setIsOnScreen] = useState(true);
  const [isTabVisible, setIsTabVisible] = useState(true);

  useEffect(() => {
    const node = wrapperRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => setIsOnScreen(entry.isIntersecting),
      { threshold: 0 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const update = () => setIsTabVisible(document.visibilityState !== "hidden");
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  const setInteraction = useCallback(
    (held: boolean) => {
      interactionRef.current.active = held;
      setIsInteracting(held);
      onHoldChange?.(held);
    },
    [onHoldChange],
  );

  useEffect(() => {
    if (activeIndex === currentIndexRef.current) return;

    const oldIndex = currentIndexRef.current;

    currentIndexRef.current = activeIndex;
    interactionRef.current.rotationX = 0;
    interactionRef.current.rotationY = 0;

    setPreviousIndex(oldIndex);
    setIsLoading(true);
    setInteraction(false);

    const timeout = window.setTimeout(() => {
      setPreviousIndex(null);
    }, EXIT_DURATION * 1000);

    return () => window.clearTimeout(timeout);
  }, [activeIndex, setInteraction]);

  const [studio, setStudio] = useState(false);
  const handleLoaded = useCallback((useStudio: boolean) => {
    setStudio(useStudio);
    setIsLoading(false);
  }, []);

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      // Ignore non-primary mouse buttons, but allow touch and pen input.
      if (event.pointerType === "mouse" && event.button !== 0) return;
      event.preventDefault();
      interactionRef.current.active = true;
      interactionRef.current.lastX = event.clientX;
      interactionRef.current.lastY = event.clientY;

      setIsInteracting(true);
      onHoldChange?.(true);

      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Some browsers can reject capture if the pointer has already ended.
      }
    },
    [onHoldChange],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!interactionRef.current.active) return;

      const deltaX = event.clientX - interactionRef.current.lastX;
      const deltaY = event.clientY - interactionRef.current.lastY;

      interactionRef.current.lastX = event.clientX;
      interactionRef.current.lastY = event.clientY;

      interactionRef.current.rotationY += deltaX * DRAG_ROTATION_SPEED;

      interactionRef.current.rotationX = THREE.MathUtils.clamp(
        interactionRef.current.rotationX - deltaY * DRAG_TILT_SPEED,
        -MAX_TILT,
        MAX_TILT,
      );
    },
    [],
  );

  const handlePointerUp = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      setInteraction(false);

      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    },
    [setInteraction],
  );

  const handlePointerCancel = useCallback(() => {
    setInteraction(false);
  }, [setInteraction]);

  if (!products.length) return null;

  const activeProduct = products[activeIndex] ?? products[0];
  const previousProduct =
    previousIndex !== null ? products[previousIndex] ?? null : null;

  if (!activeProduct) return null;

  return (
    <div
      ref={wrapperRef}
      className={`relative h-full w-full ${
        isInteracting ? "cursor-grabbing" : "cursor-grab"
      }`}
      // pan-y keeps vertical page scrolling working when a finger starts on the
      // model (touch-action: none trapped scrolling on phones); horizontal
      // drags still rotate the model.
      style={{ touchAction: "pan-y" }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onLostPointerCapture={handlePointerCancel}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-[58%] top-1/2 z-0 h-[72%] w-[72%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(139,92,246,0.28)_0%,rgba(109,40,217,0.14)_34%,rgba(109,40,217,0.05)_58%,transparent_74%)] blur-[46px]"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-[60%] top-[58%] z-0 h-[34%] w-[34%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-[70px]"
      />

      {isLoading && <LoadingState />}

      <Canvas
        className="relative z-10"
        frameloop={isOnScreen && isTabVisible ? "always" : "never"}
        camera={{ position: [0, 0.05, 9.8], fov: 34 }}
        dpr={[1, 1.5]}
        gl={{
          alpha: true,
          antialias: !lowMemoryDevice(),
          powerPreference: "high-performance",
        }}
        onCreated={({ gl }) => {
          gl.outputColorSpace = THREE.SRGBColorSpace;
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
        }}
      >
        <AdaptiveDpr pixelated={false} />
        <HeroLights studio={studio} />

        {/* Build the reflection environment locally; preset="studio" fetches an external HDR
            that production CSP intentionally blocks. Keep resolution modest for mobile. */}
        <Environment resolution={64} environmentIntensity={0.45}>
          <Lightformer
            form="rect"
            intensity={2}
            position={[0, 4, -4]}
            scale={[8, 4, 1]}
          />
          <Lightformer
            form="rect"
            intensity={1.5}
            position={[-4, 1, 2]}
            scale={[4, 5, 1]}
          />
          <Lightformer
            form="rect"
            intensity={1.5}
            position={[4, 1, 2]}
            scale={[4, 5, 1]}
          />
        </Environment>

        {previousProduct && (
          <Suspense fallback={null}>
            <HeroModel
              key={`previous-${previousProduct.id}`}
              path={previousProduct.model}
              mode="exit"
              interactionRef={interactionRef}
            />
          </Suspense>
        )}

        <Suspense fallback={null}>
          <HeroModel
            key={`active-${activeProduct.id}`}
            path={activeProduct.model}
            mode="enter"
            interactionRef={interactionRef}
            isInteractionPaused={isInteracting}
            onLoaded={handleLoaded}
          />
        </Suspense>
      </Canvas>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-4 left-1/2 z-20 hidden -translate-x-1/2 rounded-full border border-foreground/10 bg-background/55 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.16em] text-muted backdrop-blur-md transition-opacity sm:block"
        style={{ opacity: isInteracting ? 0 : 0.72 }}
      >
        Hold & drag to explore
      </div>
    </div>
  );
}