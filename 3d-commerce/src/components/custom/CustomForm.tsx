"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { IconCheck, IconChevronDown } from "@tabler/icons-react";
import { processSteps } from "./customOptions";
import { CustomUploadZone } from "./CustomUploadZone";
import type { CustomRequestDraft } from "./customRequestDraft";
import { resolveMediaUrl } from "@/lib/media-url";
import { validateCustomContact } from "@/lib/custom-request-validation.mjs";

type ConfigOption = { id:string; section:string; slug:string; name:string; description?:string|null; imageUrl?:string|null; priceMinor:number; multiplier?:number|null; sortOrder:number; isActive:boolean };
type HeightRange = { id:string; minCm:number; maxCm:number; priceMinor:number };
type ConfigCategory = { id:string; slug:CustomCategory; name:string; description?:string|null; imageUrl?:string|null; basePriceMinor:number; options:ConfigOption[]; heightRanges:HeightRange[] };

export type CustomCategory =
  | "person"
  | "pet"
  | "object"
  | "vehicle"
  | "character"
  | "other";

interface CustomFormProps {
  body: string;
  onBodyChange: (value: string) => void;
  initialDraft?: CustomRequestDraft | null;
  onSubmit: (draft: CustomRequestDraft) => void;
}

export function CustomForm({
  body,
  onBodyChange,
  initialDraft,
  onSubmit,
}: CustomFormProps) {
  const [category, setCategory] = useState<CustomCategory>((initialDraft?.category as CustomCategory | undefined) ?? "person");
  const [customHeight, setCustomHeight] = useState(initialDraft ? String(initialDraft.sizeCm) : "");
  const [frame, setFrame] = useState(initialDraft?.frameType ?? "single");
  const [files, setFiles] = useState<File[]>(initialDraft?.files ?? []);
  const [modelFile, setModelFile] = useState<File | null>(initialDraft?.modelFile ?? null);
  const [fileError, setFileError] = useState("");
  const [details, setDetails] = useState(initialDraft?.details ?? "");
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [serverPrice, setServerPrice] = useState<number | null>(null);
  const [pricingError, setPricingError] = useState<string | null>(null);
  const [pricingLoading, setPricingLoading] = useState(false);
  const [config, setConfig] = useState<{categories:ConfigCategory[]}|null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [configAttempt, setConfigAttempt] = useState(0);
  const [contact, setContact] = useState(initialDraft?.contact ?? { fullName: "", phone: "", line1: "", line2: "", city: "", state: "", postalCode: "" });
  const [contactErrors, setContactErrors] = useState<Partial<Record<keyof typeof contact, string>>>({});
  const [addressId, setAddressId] = useState<string | undefined>(initialDraft?.addressId);
  const contactTouched = useRef(Boolean(initialDraft));

  useEffect(() => {
    let cancelled = false;
    // Abort a hung request so visitors get the retry/contact fallback instead
    // of an endless "Loading…" card when the API is slow or blocked.
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    void fetch("/api/custom-requests/config", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const data = await response.json().catch(() => null);
        if (!response.ok || !data?.categories?.length) {
          throw new Error(data?.error ?? data?.message ?? "Custom configuration is unavailable.");
        }
        return data as { categories: ConfigCategory[] };
      })
      .then((data) => {
        if (!cancelled) {
          setConfig(data);
          setConfigError(null);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setConfig(null);
          setConfigError(
            error instanceof Error && error.name !== "AbortError"
              ? error.message
              : "The custom studio is taking too long to load.",
          );
        }
      })
      .finally(() => window.clearTimeout(timeout));
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [configAttempt]);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      fetch("/api/account/me", { cache: "no-store" }).then((response) => response.ok ? response.json() : null),
      fetch("/api/account/addresses", { cache: "no-store" }).then((response) => response.ok ? response.json() : []),
    ]).then(([user, addresses]) => {
      if (cancelled) return;
      const address = Array.isArray(addresses) ? addresses.find((item) => item.isDefault) ?? addresses[0] : null;
      if (!contactTouched.current) {
        setContact({
          fullName: address?.fullName ?? user?.name ?? "",
          phone: address?.phone ?? user?.phone ?? "",
          line1: address?.line1 ?? "",
          line2: address?.line2 ?? "",
          city: address?.city ?? "",
          state: address?.state ?? "",
          postalCode: address?.postalCode ?? "",
        });
      }
      setAddressId(address?.id);
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!config?.categories.length) return;
    const nextCategory = config.categories.find((item) => item.slug === category) ?? config.categories[0];
    if (nextCategory.slug !== category) setCategory(nextCategory.slug);

    const bodyOption = nextCategory.options.find((item) => item.section === "body" && item.slug === body)
      ?? nextCategory.options.find((item) => item.section === "body");
    if (bodyOption && bodyOption.slug !== body) onBodyChange(bodyOption.slug);

    const frameOption = nextCategory.options.find((item) => item.section === "frame" && item.slug === frame)
      ?? nextCategory.options.find((item) => item.section === "frame");
    if (frameOption && frameOption.slug !== frame) setFrame(frameOption.slug);
  }, [config, category, body, frame, onBodyChange]);

  const configuredCategory = config?.categories.find((option) => option.slug === category) ?? config?.categories[0];
  const configured = (section: string, slug?: string) =>
    configuredCategory?.options.find((option) => option.section === section && option.slug === slug);
  const selectedBody = configured("body", body);
  const selectedFrame = configured("frame", frame);
  const isPerson = category === "person";
  const selectedCategory = configuredCategory;
  const heightRanges = configuredCategory?.heightRanges ?? [];
  // Each whole cm covered by an admin price range is a selectable point. The
  // form intentionally has no free-text height field: a customer can only
  // choose a height that has a configured price for this category.
  const heightPoints = [...new Set(
    heightRanges.flatMap((range) => {
      const start = Math.max(5, Math.ceil(range.minCm));
      const end = Math.min(500, Math.floor(range.maxCm));
      return Array.from({ length: Math.max(0, end - start + 1) }, (_, index) => start + index);
    }),
  )].sort((left, right) => left - right);
  const heightCm = Number(customHeight);
  const heightLabel = customHeight.trim() === "" ? "Not entered" : `${heightCm} cm`;
  const customDimensions = `Height ${heightCm} cm`;
  const customSizeValid =
    customHeight.trim() !== "" && heightPoints.includes(heightCm);

  // The quote API returns minor units (paise); show whole rupees like the
  // payment page does. Nothing is priced until a valid height is entered.
  const price = customSizeValid && serverPrice != null ? serverPrice / 100 : 0;
  const priceReady = customSizeValid && serverPrice != null && !pricingLoading && !pricingError;

  useEffect(() => {
    // The price is the admin-configured price for the typed height, so it is
    // only requested once a valid height has been entered.
    if (!customSizeValid) {
      setServerPrice(null);
      setPricingError(null);
      setPricingLoading(false);
      return;
    }

    let cancelled = false;
    setServerPrice(null);
    setPricingError(null);
    setPricingLoading(true);
    const timer = window.setTimeout(() => {
    void fetch("/api/custom-requests/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category,
        bodyType: isPerson && selectedBody ? body : undefined,
        subjectType: isPerson && selectedFrame ? frame : undefined,
        sizeCm: heightCm,
      }),
      cache: "no-store",
    })
      .then(async (response) => {
        const data = await response.json().catch(() => null);
        if (!response.ok) {
          const detail = Array.isArray(data?.message) ? data.message[0] : data?.message;
          throw new Error(detail ?? data?.error ?? "Unable to calculate custom price.");
        }
        return data as { amountMinor: number };
      })
      .then((data) => {
        if (!cancelled) setServerPrice(data.amountMinor);
      })
      .catch((error) => {
        if (!cancelled) {
          setServerPrice(null);
          setPricingError(
            error instanceof Error ? error.message : "Unable to calculate custom price.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setPricingLoading(false);
      });
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [category, body, frame, isPerson, heightCm, customSizeValid, selectedBody, selectedFrame]);

  const displayCategories = config?.categories ?? [];
  const hasReference = files.length > 0;
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [previewLabel, setPreviewLabel] = useState("");
  const displayedPreviewImage = previewImage ?? resolveMediaUrl(selectedBody?.imageUrl ?? selectedCategory?.imageUrl) ?? null;
  const displayedPreviewLabel = previewLabel || selectedBody?.name || selectedCategory?.name || "Custom studio";

  function updateContact(field: keyof typeof contact, value: string) {
    contactTouched.current = true;
    setContact((current) => ({ ...current, [field]: value }));
    setContactErrors((current) => ({ ...current, [field]: undefined }));
  }

  function invalidateQuote() {
    setServerPrice(null);
    setPricingError(null);
    setPricingLoading(true);
  }

  function selectCategory(value: CustomCategory) {
    invalidateQuote();
    setCategory(value);
    const nextCategory = config?.categories.find((item) => item.slug === value);
    const nextHeightPoints = [...new Set((nextCategory?.heightRanges ?? []).flatMap((range) => {
      const start = Math.max(5, Math.ceil(range.minCm));
      const end = Math.min(500, Math.floor(range.maxCm));
      return Array.from({ length: Math.max(0, end - start + 1) }, (_, index) => start + index);
    }))];
    if (!nextHeightPoints.includes(Number(customHeight))) setCustomHeight("");
    setPreviewImage(resolveMediaUrl(nextCategory?.imageUrl) ?? null);
    setPreviewLabel(nextCategory?.name ?? value);
  }

  function handleBodyChange(value: string) {
    invalidateQuote();
    onBodyChange(value);
    if (isPerson) {
      const option = configured("body", value);
      setPreviewImage(resolveMediaUrl(option?.imageUrl) ?? null);
      setPreviewLabel(option?.name ?? value);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttemptedSubmit(true);

    if (!customSizeValid) {
      setFileError("Enter a whole-number height between 5 and 500 cm (minimum 5 cm).");
      document.getElementById("custom-size-fields")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (!hasReference) {
      document.getElementById("custom-references")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const nextContactErrors = validateCustomContact(contact);
    if (Object.keys(nextContactErrors).length > 0) {
      setContactErrors(nextContactErrors);
      document.getElementById("custom-contact")?.scrollIntoView({ behavior: "smooth", block: "center" });
      window.setTimeout(() => document.querySelector<HTMLInputElement>("#custom-contact [aria-invalid='true']")?.focus(), 350);
      return;
    }

    setFileError("");

    if (!selectedCategory) {
      setFileError("Custom configuration is unavailable. Please refresh and try again.");
      return;
    }

    if (!priceReady) {
      setFileError(pricingError ?? "Your estimate is still being calculated.");
      return;
    }

    onSubmit({
      category,
      categoryLabel: selectedCategory.name,
      bodyType: isPerson && selectedBody ? body : undefined,
      bodyLabel: isPerson ? selectedBody?.name ?? "Not selected" : "Not applicable",
      frameType: isPerson && selectedFrame ? frame : undefined,
      frameLabel: isPerson ? selectedFrame?.name ?? "Not selected" : "Not applicable",
      sizeCm: heightCm,
      sizeLabel: customDimensions,
      price,
      details: details.trim(),
      files,
      modelFile,
      contact,
      addressId,
    });
  }


  if (!config) {
    return (
      <section className="mx-auto max-w-3xl rounded-3xl border border-border bg-surface p-6 text-center sm:p-8" aria-live="polite">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">Custom creation studio</p>
        <p className="mt-3 text-sm text-muted">{configError ?? "Loading the custom studio…"}</p>
        {configError ? (
          <div className="mt-5 flex flex-col items-stretch justify-center gap-2 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => {
                setConfigError(null);
                setConfigAttempt((attempt) => attempt + 1);
              }}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              Try again
            </button>
            <a
              href="/contact"
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-border px-5 text-sm font-medium text-foreground transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Contact us instead
            </a>
          </div>
        ) : null}
      </section>
    );
  }

  if (!selectedCategory) {
    return (
      <section className="mx-auto max-w-3xl rounded-3xl border border-border bg-surface p-8 text-center">
        <p className="text-sm text-muted">No active custom configuration is available.</p>
      </section>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-[1380px]" noValidate>
      <div className="mb-4 hidden items-center gap-2 pt-2 text-xs text-muted sm:mb-5 sm:flex">
        <span>Home</span>
        <span>/</span>
        <span className="text-foreground">Custom</span>
      </div>

      <div className="surface grid overflow-hidden rounded-[20px] bg-surface/80 sm:rounded-[24px] wide:grid-cols-[minmax(0,1.08fr)_minmax(440px,0.92fr)] wide:backdrop-blur-xl">
        <div className="relative flex min-h-0 flex-col bg-surface p-3 sm:p-4 wide:h-[calc(100svh-120px)] wide:max-h-[820px]">
          {/* Every child is absolutely positioned, so below the desktop breakpoint
              (where the parent has no fixed height) this box collapsed to 0.
              Give it an explicit height on phones/tablets. */}
          <div className="relative min-h-[260px] flex-1 overflow-hidden rounded-[18px] border border-border bg-surface-elevated sm:min-h-[340px] wide:min-h-0">
            {displayedPreviewImage ? <img src={displayedPreviewImage} alt={displayedPreviewLabel} className="absolute inset-0 h-full w-full object-contain transition duration-500" /> : <div className="absolute inset-0 flex items-center justify-center text-sm uppercase tracking-[0.12em] text-muted">{selectedCategory?.name ?? "Custom studio"}</div>}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-foreground/35 via-transparent to-foreground/5" />
            <div className="absolute left-4 top-4 rounded-full border border-white/15 bg-foreground/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-foreground/80 backdrop-blur-md">
              Custom 3D Studio
            </div>
            <div className="absolute bottom-3 left-3 right-3 sm:bottom-5 sm:left-5 sm:right-5">
              <p className="text-[11px] uppercase tracking-[0.16em] text-white/80 [text-shadow:0_1px_6px_rgba(0,0,0,0.6)]">
                Example product
              </p>
              <h2 className="mt-1 text-xl font-semibold text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.6)] sm:text-2xl">
                {displayedPreviewLabel}
              </h2>
            </div>
          </div>


        </div>

        <div className="flex flex-col bg-surface/80 p-4 sm:p-7 wide:max-h-[calc(100svh-120px)] wide:overflow-y-auto wide:p-9">
          <div className="border-b border-border pb-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">
              Custom creation studio
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-[-0.045em] sm:text-4xl">
              Your idea. Our craft.
            </h2>
            <p className="mt-3 text-base leading-7 text-muted sm:mt-4">
              Upload your reference photos, choose a configured height point, and tell us what you need. We review it, prepare the model, make the physical piece, and arrange delivery.
            </p>
          </div>

          <div className="mt-6 space-y-6">
            <CompactSection label="What would you like to create?" hint={selectedCategory.name}>
              <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:grid-cols-3">
                {displayCategories.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => selectCategory(option.slug)}
                    aria-pressed={category === option.slug}
                    className={`group min-w-0 overflow-hidden rounded-2xl border text-left transition ${category === option.slug ? "border-primary/70 bg-primary/[0.07]" : "border-border bg-surface hover:border-primary/35 hover:bg-surface-hover"}`}
                  >
                    <div className="relative aspect-[4/3] overflow-hidden bg-surface-elevated">
                      {resolveMediaUrl(option.imageUrl) ? <img src={resolveMediaUrl(option.imageUrl)!} alt="" className="h-full w-full object-cover opacity-80 transition duration-500 group-hover:scale-105" /> : <div className="flex h-full items-center justify-center text-[9px] uppercase tracking-[0.12em] text-muted">No image</div>}
                      {category === option.slug && (
                        <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-white">
                          <IconCheck size={11} />
                        </span>
                      )}
                    </div>
                    <div className="p-3">
                      <p className="text-sm font-semibold">{option.name}</p>
                      <p className="mt-1 break-words text-xs leading-5 text-muted">{option.description ?? ""}</p>
                    </div>
                  </button>
                ))}
              </div>
              <div id="custom-size-fields" className="mt-3 rounded-2xl border border-border bg-background/35 p-3.5 sm:flex sm:items-end sm:justify-between sm:gap-4">
                <label className="block min-w-0 flex-1 text-sm font-medium text-foreground">
                  Height point
                  <span className="relative mt-1.5 block">
                    <select
                      required
                      value={customHeight}
                      onChange={(event) => {
                        invalidateQuote();
                        setCustomHeight(event.target.value);
                        setFileError("");
                      }}
                      aria-describedby="custom-height-note"
                      className="field h-11 w-full appearance-none rounded-xl bg-surface px-3 pr-10 text-sm outline-none focus:border-primary/60 focus-visible:ring-2 focus-visible:ring-primary/15"
                    >
                      <option value="">Choose height</option>
                      {heightPoints.map((point) => <option key={point} value={point}>{point} cm</option>)}
                    </select>
                    <IconChevronDown aria-hidden="true" size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
                  </span>
                </label>
                <div className="mt-3 shrink-0 sm:mt-0 sm:text-right">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">Estimated build price</p>
                  <p className="mt-1 text-2xl font-semibold tracking-[-0.04em]">{pricingLoading ? "Calculating…" : `₹${price.toLocaleString("en-IN")}`}</p>
                </div>
              </div>
              <p id="custom-height-note" className="mt-2 text-sm leading-6 text-muted">Choose one of the available whole-centimetre points. Heights below 5 cm or outside the configured points are not available.</p>
              {heightPoints.length === 0 && <p className="mt-2 text-sm text-error">No height points are configured for this category yet.</p>}
              {pricingError && customSizeValid && <p className="mt-2 text-sm text-error" role="alert">{pricingError}</p>}
            </CompactSection>

            {isPerson ? (
              <>
                <CompactSection label="Type">
                  <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
                    {configuredCategory?.options.filter((option) => option.section === "body").map((option) => (
                      <SelectionButton
                        key={option.id}
                        label={option.name}
                        price={option.priceMinor === 0 ? "Included" : `Extra ₹${(option.priceMinor / 100).toLocaleString("en-IN")}`}
                        description={option.description ?? ""}
                        selected={body === option.slug}
                        onClick={() => handleBodyChange(option.slug)}
                      />
                    ))}
                  </div>
                  <p className="mt-2 text-sm leading-6 text-muted">An “Extra” charge is added to the base price for your selected height.</p>
                </CompactSection>
                {(configuredCategory?.options.some((option) => option.section === "frame")) ? (
                  <CompactSection label="Who is in the model?">
                    <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
                      {configuredCategory.options.filter((option) => option.section === "frame").map((option) => (
                        <SelectionButton
                          key={option.id}
                          label={option.name}
                          price={option.priceMinor === 0 ? "Included" : `Extra ₹${(option.priceMinor / 100).toLocaleString("en-IN")}`}
                          description={option.description ?? ""}
                          selected={frame === option.slug}
                          onClick={() => {
                            invalidateQuote();
                            setFrame(option.slug);
                          }}
                        />
                      ))}
                    </div>
                  </CompactSection>
                ) : null}
              </>
            ) : (
              <div className="rounded-2xl border border-border bg-surface/45 p-4">
                <p className="text-sm font-semibold">
                  Built for {selectedCategory?.name.toLowerCase()}
                </p>
                <p className="mt-1 text-sm leading-6 text-muted">
                  Upload your references below and choose the height point you need.
                </p>
              </div>
            )}

          </div>

          <div className="mt-auto hidden pt-7 wide:block">
            <div className="flex items-end justify-between gap-4 border-t border-border pt-5">
              <div>
                <p className="text-[10px] uppercase tracking-[0.16em] text-muted">
                  Estimated build price configuration
                </p>
                <p className="mt-1 text-3xl font-semibold tracking-[-0.04em]">
                  ₹{price.toLocaleString("en-IN")}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-[0.16em] text-muted">
                  Height
                </p>
                <p className="mt-1 text-sm font-medium">{heightLabel}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:mt-5 sm:gap-5 wide:grid-cols-[minmax(0,1fr)_minmax(300px,0.42fr)]">
        <div id="custom-references" className="surface scroll-mt-24 rounded-[20px] bg-surface/80 p-4 sm:rounded-[24px] sm:p-7">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">
              Your references
            </p>
            <h3 className="mt-1 text-lg font-semibold">Upload reference photos</h3>
            <p className="mt-1 text-sm leading-6 text-muted">
              Add up to 5 JPG/PNG reference images (50 MB total). You can also provide one 3D reference file up to 100 MB.
            </p>
          </div>

          <div className="mt-5">
            <CustomUploadZone
              files={files}
              onFilesChange={setFiles}
              modelFile={modelFile}
              onModelFileChange={setModelFile}
              error={fileError}
              onErrorChange={setFileError}
            />
          </div>

          {attemptedSubmit && !hasReference && (
            <p className="mt-3 text-sm text-error" role="alert">
              Please upload at least one JPG/PNG reference before requesting your build.
            </p>
          )}

          <div className="mt-5">
            <label className="text-sm font-medium">
              Anything else? <span className="font-normal text-muted">Optional</span>
            </label>
            <textarea
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              maxLength={1000}
              rows={4}
              placeholder="Tell us anything important about the pose, clothing, expression, dimensions or scene."
              className="field mt-2 w-full resize-none rounded-xl bg-background/45 p-3.5 text-base leading-6 outline-none placeholder:text-muted focus:border-primary/60"
            />
            <div className="mt-1 text-right text-[10px] text-muted">{details.length}/1000</div>
          </div>

          <section id="custom-contact" className="mt-6 scroll-mt-24 border-t border-border pt-6">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Contact & delivery</p>
            <h3 className="mt-1 text-lg font-semibold">Where should we reach you?</h3>
            <p className="mt-1 text-sm leading-6 text-muted">We&apos;ll contact you on WhatsApp after reviewing your request. These details are saved with the request for contact and delivery planning.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <ContactField name="fullName" label="Full name" value={contact.fullName} onChange={(value) => updateContact("fullName", value)} error={contactErrors.fullName} autoComplete="name" maxLength={120} required />
              <ContactField name="phone" label="WhatsApp mobile number" value={contact.phone} onChange={(value) => updateContact("phone", value)} error={contactErrors.phone} autoComplete="tel" inputMode="tel" maxLength={30} required />
              <ContactField name="line1" label="Address line 1" value={contact.line1} onChange={(value) => updateContact("line1", value)} error={contactErrors.line1} autoComplete="address-line1" maxLength={200} required wide />
              <ContactField name="line2" label="Address line 2" value={contact.line2} onChange={(value) => updateContact("line2", value)} autoComplete="address-line2" maxLength={200} wide />
              <ContactField name="city" label="City" value={contact.city} onChange={(value) => updateContact("city", value)} error={contactErrors.city} autoComplete="address-level2" maxLength={100} required />
              <ContactField name="state" label="State" value={contact.state} onChange={(value) => updateContact("state", value)} error={contactErrors.state} autoComplete="address-level1" maxLength={100} required />
              <ContactField name="postalCode" label="PIN code" value={contact.postalCode} onChange={(value) => updateContact("postalCode", value)} error={contactErrors.postalCode} autoComplete="postal-code" inputMode="numeric" maxLength={6} required />
            </div>
          </section>

          <button
            type="submit"
            disabled={!priceReady}
            className="mt-6 flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {!customSizeValid ? "Choose a size" : pricingLoading ? "Calculating price…" : hasReference ? "Submit request" : "Add a photo to continue"}
          </button>
        </div>

        <aside className="surface h-fit rounded-[24px] bg-surface/80 p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">
            Your request
          </p>
          <h3 className="mt-1 text-lg font-semibold">Ready to submit</h3>
          <div className="mt-5 space-y-2.5">
            <SummaryRow label="Category" value={selectedCategory.name} />
            <SummaryRow label="Height" value={heightLabel} />
            <SummaryRow
              label={pricingLoading ? "Calculating price" : "Estimated build price"}
              value={`₹${price.toLocaleString("en-IN")}`}
            />
            <p className="pt-2 text-sm leading-6 text-muted">
              This is an estimate, not a final quote. It may change after review. No payment is collected here; first, you&apos;ll review everything once more.
            </p>
          </div>

          <button
            type="submit"
            disabled={!priceReady}
            className="mt-6 hidden min-h-12 w-full items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 wide:flex"
          >
            {pricingLoading ? "Calculating price…" : hasReference ? "Review request" : "Add a photo to continue"}
          </button>
        </aside>
      </div>

      <div className="sticky bottom-0 z-30 -mx-4 mt-4 border-t border-border bg-surface/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl sm:-mx-6 sm:px-6 wide:hidden">
        <div className="mx-auto grid max-w-xl grid-cols-1 gap-2 pr-16 min-[480px]:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] min-[480px]:items-center min-[480px]:gap-3 sm:pr-0">
          <div className="min-w-0"><p className="text-[11px] uppercase tracking-[0.14em] text-muted">{pricingLoading ? "Calculating…" : "Estimated build price"}</p><p className="text-xl font-semibold tracking-[-0.03em]">₹{price.toLocaleString("en-IN")}</p></div>
          <button type="submit" disabled={!priceReady} className="flex min-h-12 min-w-0 items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold leading-5 text-white transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45">{!customSizeValid ? "Choose a size" : pricingLoading ? "Calculating price…" : hasReference ? "Review request" : "Add a photo to continue"}</button>
        </div>
      </div>

      <div className="mt-5 hidden gap-3 sm:grid sm:grid-cols-3">
        {processSteps.map((step) => (
          <div key={step.title} className="surface rounded-2xl bg-surface/70 p-4">
            <h3 className="text-sm font-semibold text-primary">{step.title}</h3>
            <p className="mt-2 text-sm leading-6 text-muted">{step.description}</p>
          </div>
        ))}
      </div>
    </form>
  );
}

function CompactSection({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-semibold text-foreground">{label}</p>
        {hint && <span className="truncate text-xs text-muted">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

function SelectionButton({
  label,
  price,
  description,
  image,
  selected,
  onClick,
}: {
  label: string;
  image?: string;
  price: string;
  description: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`min-h-11 min-w-0 rounded-xl border p-3 text-left transition ${selected ? "border-primary/60 bg-primary/[0.07]" : "border-border bg-surface hover:border-primary/35 hover:bg-surface-hover"}`}
    >
      {image && <div className="mb-2 aspect-[4/3] overflow-hidden rounded-lg bg-surface-elevated"><img src={image} alt="" className="h-full w-full object-cover" /></div>}
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-2 gap-y-1">
        <p className="min-w-0 break-words text-sm font-semibold">{label}</p>
        <span className="shrink-0 text-xs font-medium text-primary">{price}</span>
      </div>
      <p className="mt-1 text-xs leading-5 text-muted">{description}</p>
    </button>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 text-sm">
      <span className="text-muted">{label}</span>
      <span className="font-medium text-foreground">{value}</span>
    </div>
  );
}

function ContactField({
  name,
  label,
  value,
  onChange,
  autoComplete,
  inputMode,
  error,
  maxLength,
  required,
  wide,
}: {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  inputMode?: "numeric" | "tel";
  error?: string;
  maxLength: number;
  required?: boolean;
  wide?: boolean;
}) {
  const errorId = `${name}-error`;
  return (
    <label className={`block text-sm font-medium text-foreground ${wide ? "sm:col-span-2" : ""}`}>
      {label}{required ? <span className="ml-1 text-primary">*</span> : null}
      <input
        name={name}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        inputMode={inputMode}
        required={required}
        maxLength={maxLength}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className="field mt-1.5 h-11 w-full rounded-xl bg-background/45 px-3 text-base outline-none placeholder:text-muted focus:border-primary/60 focus-visible:ring-2 focus-visible:ring-primary/15"
      />
      {error ? <span id={errorId} role="alert" className="mt-1.5 block text-sm font-normal text-error">{error}</span> : null}
    </label>
  );
}
