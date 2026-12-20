"use client";

import Link from "next/link";
import { SOCIAL_LINKS } from "@/lib/site";
import { useWhatsAppConfig } from "@/lib/whatsapp";
import {
  IconArrowUpRight,
  IconMail,
  IconMapPin,
  IconBrandInstagram,
  IconBrandWhatsapp,
  IconBrandYoutube,
} from "@tabler/icons-react";

const collections = [
  { label: "Shop all 3D printed models", href: "/shop" },
  { label: "Bestsellers", href: "/#best-sellers" },
  { label: "New Arrivals", href: "/#new-arrivals" },
  { label: "Categories", href: "/#categories" },
  { label: "Bulk Order", href: "/#bulk-order" },
];

const helpLinks = [
  { label: "About Voxel3D", href: "/about" },
  { label: "FAQ", href: "/faq" },
  { label: "Shipping & Returns", href: "/shipping" },
  { label: "Care Guide", href: "/care" },
  { label: "3D Printing Services", href: "/3d-printing-services" },
  { label: "3D Printing Guides", href: "/blog" },
  { label: "What is a voxel?", href: "/blog/what-is-a-voxel" },
  { label: "Custom Orders", href: "/custom" },
  { label: "Contact", href: "/contact" },
];

const legalLinks = [
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms of Service", href: "/terms" },
  { label: "Refund Policy", href: "/refund" },
];

export function Footer() {
  const whatsapp = useWhatsAppConfig();
  const currentYear = new Date().getFullYear();

  return (
    <footer className="relative mt-6 overflow-hidden border-t border-border bg-surface sm:mt-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-px w-[70%] -translate-x-1/2 bg-gradient-to-r from-transparent via-primary/35 to-transparent sm:w-[55%]"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-48 w-[320px] -translate-x-1/2 rounded-full bg-primary/[0.04] blur-[90px] sm:h-64 sm:w-[500px] sm:blur-[100px]"
      />

      <div className="relative">
        <div className="mx-auto max-w-[1280px] px-5 py-12 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.25fr_0.85fr_0.85fr_1fr] lg:gap-10">
            <div className="max-w-sm sm:col-span-2 lg:col-span-1">
              <Link href="/" className="group inline-flex items-center">
                <span className="font-serif text-2xl font-semibold tracking-[-0.04em] text-foreground transition-colors duration-300 group-hover:text-primary-hover sm:text-3xl">
                  Voxel3D<span className="text-primary">.</span>
                </span>
              </Link>

              <p className="mt-4 max-w-xs text-xs leading-5 text-muted sm:mt-5 sm:text-sm sm:leading-6">
                Voxel3D sells real 3D printed models, collectibles and custom figures, made with close attention to detail.
              </p>

              <Link
                href="/custom"
                className="group mt-6 inline-flex items-center gap-2 border-b border-primary/40 pb-1.5 text-[10px] font-medium uppercase tracking-[0.12em] text-foreground transition-all duration-300 hover:border-primary hover:text-primary-hover sm:mt-7 sm:text-xs"
              >
                Build something custom
                <IconArrowUpRight
                  size={13}
                  stroke={1.7}
                  className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                />
              </Link>

            </div>

            <div className="grid grid-cols-2 gap-5 sm:col-span-2 lg:contents">
              <FooterColumn title="Collections">
                {collections.map((item) => (
                  <FooterLink key={item.href} href={item.href}>
                    {item.label}
                  </FooterLink>
                ))}
              </FooterColumn>

              <FooterColumn title="Help">
                {helpLinks.map((item) => (
                  <FooterLink key={item.href} href={item.href}>
                    {item.label}
                  </FooterLink>
                ))}
              </FooterColumn>

              <div>
                <FooterHeading>Contact</FooterHeading>
                <div className="space-y-3.5">
                  <ContactItem
                    icon={IconMail}
                    href="/contact"
                  >
                    Contact support
                  </ContactItem>
                  {whatsapp.number ? (
                    <ContactItem
                      icon={IconBrandWhatsapp}
                      href={`https://wa.me/${whatsapp.number}`}
                    >
                      WhatsApp: +{whatsapp.number}
                    </ContactItem>
                  ) : null}
                  <ContactItem icon={IconMapPin}>New Delhi, India</ContactItem>
                </div>
                <p className="mt-4 text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
                  Mon–Sat · 10am–7pm IST
                </p>
                <div className="mt-4 flex items-center gap-2">
                  <a
                    href={SOCIAL_LINKS.instagram}
                    target="_blank"
                    rel="noopener noreferrer me"
                    aria-label="Voxel3D on Instagram"
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted transition-colors duration-300 hover:border-primary hover:text-primary"
                  >
                    <IconBrandInstagram size={17} stroke={1.7} />
                    <span className="sr-only">Voxel3D on Instagram</span>
                  </a>
                  <a
                    href={SOCIAL_LINKS.youtube}
                    target="_blank"
                    rel="noopener noreferrer me"
                    aria-label="Voxel3D on YouTube"
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted transition-colors duration-300 hover:border-primary hover:text-primary"
                  >
                    <IconBrandYoutube size={17} stroke={1.7} />
                    <span className="sr-only">Voxel3D on YouTube</span>
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div className="my-9 h-px bg-border sm:my-14" />

          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-[280px] text-[8px] uppercase leading-4 tracking-[0.1em] text-muted-foreground sm:max-w-none sm:text-[9px]">
              © {currentYear} VOXEL 3D. CRAFTED WITH PRECISION.
            </p>

            <div className="flex flex-wrap gap-x-4 gap-y-2 sm:gap-x-5">
              {legalLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="text-[9px] text-muted transition-colors duration-300 hover:text-foreground sm:text-[10px]"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        </div>

        <div aria-hidden="true" className="pointer-events-none select-none overflow-hidden px-5 text-center">
          <span
            data-watermark="Voxel3D"
            className="block translate-y-[18%] whitespace-nowrap font-serif text-[27vw] font-semibold leading-none tracking-[-0.08em] text-foreground/[0.025] after:content-[attr(data-watermark)] sm:text-[18vw]"
          />
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <FooterHeading>{title}</FooterHeading>
      <nav className="flex flex-col items-start gap-2.5 sm:gap-3">{children}</nav>
    </div>
  );
}

function FooterHeading({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-4 text-[9px] font-medium uppercase tracking-[0.2em] text-primary sm:mb-5">
      {children}
    </p>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="text-xs text-muted transition-all duration-300 hover:translate-x-1 hover:text-foreground sm:text-xs"
    >
      {children}
    </Link>
  );
}

function ContactItem({
  icon: Icon,
  href,
  children,
}: {
  icon: React.ComponentType<{ size?: number; stroke?: number; className?: string }>;
  href?: string;
  children: React.ReactNode;
}) {
  const content = (
    <>
      <Icon size={14} stroke={1.5} className="mt-0.5 shrink-0 text-primary/70" />
      <span className="min-w-0">{children}</span>
    </>
  );

  if (href) {
    return (
      <Link href={href} className="flex items-start gap-2.5 text-xs text-muted transition-colors duration-300 hover:text-foreground">
        {content}
      </Link>
    );
  }

  return <div className="flex items-start gap-2.5 text-xs text-muted">{content}</div>;
}
