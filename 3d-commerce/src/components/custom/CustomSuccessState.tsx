"use client";

import Link from "next/link";
import { IconCheck } from "@tabler/icons-react";

type CustomSubmission = {
  requestId: string;
  price: number;
  categoryLabel: string;
  bodyLabel: string;
  sizeLabel: string;
  frameLabel: string;
};

export function CustomSuccessState({ requestId, price, categoryLabel, bodyLabel, sizeLabel, frameLabel }: CustomSubmission) {
  return (
    <section className="mx-auto flex min-h-[calc(100svh-5rem)] max-w-4xl items-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full rounded-[32px] border border-border bg-surface/60 p-6 text-center shadow-[0_30px_100px_rgba(0,0,0,0.28)] backdrop-blur-xl sm:p-10 lg:p-12">
        <div className="mx-auto flex h-18 w-18 items-center justify-center rounded-[24px] border border-primary/30 bg-primary/10 text-primary sm:h-20 sm:w-20 sm:rounded-[26px]">
          <IconCheck size={34} />
        </div>

        <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          Request received
        </p>
        <h1 className="mt-3 break-words text-3xl font-semibold tracking-[-0.045em] sm:text-5xl">
          Your custom request is with our team.
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-muted">
          Your reference photos and requirements have been securely submitted. We&apos;ll review them and contact you on WhatsApp to confirm feasibility, the final price, shipping and payment.
        </p>

        <div className="mx-auto mt-8 grid max-w-3xl grid-cols-1 gap-3 sm:grid-cols-2 desk:grid-cols-4">
          {[
            ["Category", categoryLabel],
            ["Style", bodyLabel === "Not applicable" ? frameLabel : bodyLabel],
            ["Size", sizeLabel],
            ["Estimate", `₹${price.toLocaleString("en-IN")}`],
          ].map(([label, value]) => (
            <div key={label} className="min-w-0 rounded-2xl border border-border bg-background/45 p-4 text-left">
              <p className="text-xs uppercase tracking-[0.16em] text-muted">{label}</p>
              <p className="mt-2 break-words text-base font-medium">{value}</p>
            </div>
          ))}
        </div>

        <p className="mt-3 text-sm text-muted">
          Request ID: <span className="break-all font-mono text-foreground">{requestId}</span>
        </p>
        <p className="mt-1 text-sm text-muted">Frame: {frameLabel}</p>

        <div className="mx-auto mt-8 max-w-4xl rounded-2xl border border-border bg-background/40 p-5 text-left">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">What happens next</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <Step title="Team review" text="We review your references and requirements." />
            <Step title="WhatsApp confirmation" text="We confirm the final price, delivery plan and payment details with you." />
            <Step title="Payment & shipment" text="After payment is agreed, we arrange shipment and tracking appears in your account." />
          </div>
        </div>

        <Link href="/" className="mt-8 inline-flex min-h-11 items-center gap-2 rounded-xl bg-foreground px-5 py-3 text-sm font-semibold text-background! transition hover:opacity-90">
          Back to home
        </Link>
      </div>
    </section>
  );
}

function Step({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface/50 p-4">
      <p className="text-base font-medium text-foreground">{title}</p>
      <p className="mt-1 text-sm leading-6 text-muted">{text}</p>
    </div>
  );
}
