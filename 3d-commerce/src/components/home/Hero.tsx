"use client";

import {
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import Image from "next/image";
import { manualMediaOnly } from "@/lib/media-budget";
import { cardImageUrl, resolveMediaUrl } from "@/lib/media-url";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";
import { HOME_H1 } from "@/lib/site";
import { HOME_OPENING_ANSWER } from "@/lib/aeo-content.mjs";
import { assetUrl } from "@/lib/catalog-api";
import { loadModelBuffer } from "@/lib/model-loader";
import { HERO_MODEL_ROTATION_MS } from "@/config/hero-motion";
import type { HeroProduct } from "@/config/hero-products";

import { HeroContent } from "./HeroContent";
import { useIntroDone } from "@/lib/introGate";
import { HeroPagination } from "./HeroPagination";
import { HeroProductStage } from "./HeroProductStage";

export function Hero() {
  const [heroProducts, setHeroProducts] = useState<HeroProduct[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [manual, setManual] = useState(false);
  const [canLoadHeroModel, setCanLoadHeroModel] = useState(false);
  const [activeModelReady, setActiveModelReady] = useState(false);
  const [initialRotationStart] = useState(() => Date.now());
  const isModelHeldRef = useRef(false);
  const rotationStartedAtRef = useRef(initialRotationStart);
  const remainingTimeRef = useRef(HERO_MODEL_ROTATION_MS);
  const timeoutRef = useRef<number | null>(null);
  const readyModelsRef = useRef(new Set<string>());
  const preloadPromisesRef = useRef(new Map<string, Promise<void>>());
  const preloadAbortRef = useRef(new Map<string, AbortController>());

  // Defer the heavy R3F/Three.js viewer and its GLB download until the browser
  // has had a chance to paint the page. This keeps the hero's text and controls
  // responsive on low-end phones while preserving the same 3D experience.
  // Optional logo replay and hero model downloads never compete for the first paint.
  const introDone = useIntroDone();
  useEffect(() => {
    if (!introDone) return;
    if (manualMediaOnly()) {
      setManual(true);
      return;
    }
    let idleId: number | undefined;
    const enableModel = () => {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      setCanLoadHeroModel(true);
    };

    const timeoutId = window.setTimeout(enableModel, 2200);
    if ("requestIdleCallback" in window) {
      idleId = window.requestIdleCallback(enableModel, { timeout: 2200 });
    }

    return () => {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      if (idleId !== undefined && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId);
      }
    };
  }, [introDone]);

  useEffect(() => {
    let cancelled = false;

    const loadHeroProducts = async () => {
      try {
        setIsLoading(true);
        setHasError(false);

        const response = await fetch("/api/products/hero");

        if (!response.ok) {
          throw new Error(`Hero request failed with ${response.status}`);
        }

        const data = (await response.json()) as HeroProduct[];

        if (!cancelled) {
          const products = Array.isArray(data)
            ? data.map((product) => ({
                ...product,
                model: assetUrl(product.model),
              }))
            : [];

          setHeroProducts(products);
          setActiveIndex(0);
          setIsLoading(false);
        }
      } catch {
        if (!cancelled) {
          setHeroProducts([]);
          setHasError(true);
          setIsLoading(false);
        }
      }
    };

    void loadHeroProducts();

    return () => {
      cancelled = true;
    };
  }, []);

  const preloadModel = useCallback((index: number) => {
    const url = heroProducts[index]?.model?.trim();
    if (!url) return Promise.resolve();

    if (readyModelsRef.current.has(url)) return Promise.resolve();

    const running = preloadPromisesRef.current.get(url);
    if (running) return running;

    const controller = new AbortController();
    preloadAbortRef.current.set(url, controller);

    const promise = loadModelBuffer(url, undefined, controller.signal)
      .then(() => {
        readyModelsRef.current.add(url);
      })
      .finally(() => {
        if (preloadPromisesRef.current.get(url) === promise) {
          preloadPromisesRef.current.delete(url);
        }
        if (preloadAbortRef.current.get(url) === controller) {
          preloadAbortRef.current.delete(url);
        }
      });

    preloadPromisesRef.current.set(url, promise);
    return promise;
  }, [heroProducts]);

  // Only fetch the visible model after first paint. The rotation scheduler
  // fetches the next candidate on demand; never saturate the initial connection.
  useEffect(() => {
    if (!canLoadHeroModel || !heroProducts.length) return;
    let cancelled = false;
    const currentIndex = activeIndex;
    void preloadModel(currentIndex).then(() => {
      if (!cancelled) setActiveModelReady(true);
    }).catch(() => {
      if (!cancelled) setActiveModelReady(false);
    });
    return () => { cancelled = true; };
  }, [canLoadHeroModel, activeIndex, heroProducts, preloadModel]);

  useEffect(() => {
    const controllers = preloadAbortRef.current;
    return () => controllers.forEach((controller) => controller.abort());
  }, []);

  const clearRotationTimer = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const scheduleNextProduct = useCallback(
    (delay: number = HERO_MODEL_ROTATION_MS) => {
      if (manual || isModelHeldRef.current || heroProducts.length <= 1) return;

      clearRotationTimer();
      rotationStartedAtRef.current = Date.now();

      timeoutRef.current = window.setTimeout(() => {
        timeoutRef.current = null;

        const expectedIndex = activeIndex;

        // A broken or unavailable featured model must not trap the hero on
        // one product. Walk forward through the featured list until a model
        // successfully preloads, then resume the normal rotation.
        const findNextAvailable = async (): Promise<number | null> => {
          for (let offset = 1; offset < heroProducts.length; offset += 1) {
            const candidateIndex = (expectedIndex + offset) % heroProducts.length;
            try {
              await preloadModel(candidateIndex);
              return candidateIndex;
            } catch {
              // Skip this item for this rotation cycle and try the next one.
            }
          }
          return null;
        };

        void findNextAvailable().then((nextIndex) => {
          if (
            isModelHeldRef.current ||
            activeIndex !== expectedIndex
          ) {
            return;
          }

          if (nextIndex === null) {
            // No other model could be loaded. Retry the list on the next cycle.
            scheduleNextProduct(HERO_MODEL_ROTATION_MS);
            return;
          }

          remainingTimeRef.current = HERO_MODEL_ROTATION_MS;
          startTransition(() => {
            setActiveIndex(nextIndex);
          });
        });
      }, Math.max(0, delay));
    },
    [activeIndex, clearRotationTimer, heroProducts, manual, preloadModel],
  );

  useEffect(() => {
    if (heroProducts.length <= 1 || !activeModelReady) return;

    scheduleNextProduct(remainingTimeRef.current);

    return clearRotationTimer;
  }, [activeModelReady, clearRotationTimer, scheduleNextProduct, heroProducts.length]);

  const handleModelHoldChange = useCallback(
    (held: boolean) => {
      isModelHeldRef.current = held;

      if (held) {
        const elapsed = Date.now() - rotationStartedAtRef.current;
        remainingTimeRef.current = Math.max(
          HERO_MODEL_ROTATION_MS - elapsed,
          0,
        );
        clearRotationTimer();
        return;
      }

      scheduleNextProduct(remainingTimeRef.current);
    },
    [clearRotationTimer, scheduleNextProduct],
  );

  const handleProductChange = useCallback(
    (index: number) => {
      if (index === activeIndex) return;

      if (manual) {
        setCanLoadHeroModel(false);
        setActiveModelReady(false);
        setActiveIndex(index);
        return;
      }

      const previousIndex = activeIndex;

      void preloadModel(index)
        .then(() => {
          if (isModelHeldRef.current || activeIndex !== previousIndex) return;

          remainingTimeRef.current = HERO_MODEL_ROTATION_MS;
          startTransition(() => {
            setActiveIndex(index);
          });

          if (!isModelHeldRef.current) {
            scheduleNextProduct();
          }
        })
        .catch(() => undefined);
    },
    [activeIndex, manual, preloadModel, scheduleNextProduct],
  );

  if (isLoading || hasError || !heroProducts.length) {
    return (
      <section className="relative isolate min-h-[720px] overflow-hidden">
        <Container className="relative flex min-h-[720px] items-center justify-center">
          <div className="max-w-2xl py-10 text-center lg:text-left">
            <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-primary sm:text-xs">
              Voxel3D · Made to order
            </p>
            <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-[-0.045em] text-foreground sm:text-5xl">
              {HOME_H1}
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-muted sm:text-base sm:leading-7 lg:mx-0">
              {HOME_OPENING_ANSWER}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3 lg:justify-start"><Button href="/shop">Shop models</Button><Button href="/custom" variant="outline">Build a custom model</Button></div>
          </div>
        </Container>
      </section>
    );
  }

  const activeProduct = heroProducts[activeIndex] ?? heroProducts[0];

  return (
    <section className="relative isolate min-h-[580px] overflow-hidden pb-6 sm:min-h-[720px] lg:min-h-[calc(90svh-5rem)] lg:pb-0">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_55%_25%,rgba(139,92,246,0.13),transparent_35%),linear-gradient(180deg,rgba(255,255,255,0.025),transparent_48%)] lg:bg-[radial-gradient(circle_at_60%_40%,rgba(139,92,246,0.14),transparent_40%),linear-gradient(180deg,rgba(255,255,255,0.025),transparent_48%)]"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -z-10 left-1/2 top-[5rem] h-[300px] w-[300px] -translate-x-1/2 rounded-full bg-primary/[0.075] blur-[100px] lg:right-[-12%] lg:left-auto lg:top-[18%] lg:h-[70%] lg:w-[58%] lg:translate-x-0 lg:bg-primary/[0.035] lg:blur-[120px]"
      />

      <Container className="relative min-h-[580px] py-0 sm:min-h-[720px] lg:min-h-[calc(90svh-5rem)] lg:py-8 xl:py-10">
        <div         className="absolute left-1/2 top-[3.25rem] z-10 h-[340px] w-[calc(100vw-0.5rem)] max-w-[500px] -translate-x-1/2 sm:top-[3.5rem] sm:h-[430px] sm:w-[min(96vw,600px)] lg:right-[-8%] lg:left-auto lg:top-[calc(50%-3rem)] lg:h-[min(82vw,780px)] lg:w-[min(72vw,820px)] lg:-translate-x-6 lg:-translate-y-1/2 xl:right-[-5%] xl:h-[min(88vh,820px)] xl:w-[min(64vw,900px)]">
          {manual && !canLoadHeroModel && (
            <button
              type="button"
              className="relative mx-auto flex h-full w-full max-w-md items-end justify-center overflow-hidden rounded-3xl bg-surface/50 pb-5"
              onClick={() => setCanLoadHeroModel(true)}
            >
              <Image
                src={cardImageUrl(resolveMediaUrl(activeProduct.image) ?? "/placeholder-product.webp")}
                alt=""
                fill
                unoptimized
                className="object-contain"
              />
              <span className="relative rounded-full bg-black/85 px-5 py-3 text-sm font-semibold text-white">View in 3D</span>
            </button>
          )}
          {canLoadHeroModel && (
            <HeroProductStage
              products={heroProducts}
              activeIndex={activeIndex}
              onHoldChange={handleModelHoldChange}
            />
          )}
        </div>

        <div         className="pointer-events-none relative z-30 flex min-h-[520px] items-start pt-[380px] sm:min-h-[720px] sm:pt-[485px] lg:min-h-[calc(90svh-5rem)] lg:w-[52%] lg:items-center lg:pt-20">
          <div className="pointer-events-auto"><HeroContent product={activeProduct} /></div>
        </div>

        <div className={manual ? "relative mt-4 h-16" : "hidden sm:block"}>
          <HeroPagination
            count={heroProducts.length}
            activeIndex={activeIndex}
            onChange={handleProductChange}
          />
        </div>
      </Container>
    </section>
  );
}
