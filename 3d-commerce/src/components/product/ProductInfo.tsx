"use client";

import { Badge } from "@/components/ui/Badge";
import { Rating } from "@/components/ui/Rating";
import { WishlistButton } from "@/components/ui/WishlistButton";

import type { StorefrontProduct } from "@/lib/catalog-api";

import { describeForSize } from "@/lib/size-description";

import { ProductActions } from "./ProductActions";
import { useSelectedVariant } from "./SelectedVariantContext";

import { useState } from "react";

interface ProductInfoProps {
  product: StorefrontProduct;
}

export function ProductInfo({
  product,
}: ProductInfoProps) {
  const { selectedVariantId, selectedVariant, setSelectedVariantId } = useSelectedVariant();
  const [quantity, setQuantity] = useState(1);
  const selectedPrice = selectedVariant?.price ?? product.price;
  return (
    <div
      className="
        rounded-[22px]
        border
        border-border
        bg-surface
        p-4
        shadow-[0_20px_80px_rgba(0,0,0,0.22)]
        sm:p-7
        lg:p-5 desk:p-8
      "
    >
      {/* ==================================================
          CATEGORY
      ================================================== */}

      <div className="flex flex-wrap items-center gap-2">
        {product.badge && (
          <Badge variant="primary">
            {product.badge}
          </Badge>
        )}

        <Badge>
          {product.category}
        </Badge>
      </div>

      {/* ==================================================
          TITLE
      ================================================== */}

      <h1
        className="
          mt-3
          max-w-xl
          font-serif
          text-[2rem]
          leading-[0.96]
          tracking-[-0.045em]
          text-foreground
          sm:mt-5
          sm:text-5xl
          lg:text-[2.35rem] wide:text-[3.4rem]
        "
      >
        {product.name}
      </h1>

      {/* ==================================================
          RATING
      ================================================== */}

      <div
        className="
          mt-3
          flex
          flex-wrap
          items-center
          gap-3
        "
      >
        <Rating
          value={product.rating}
          reviewCount={product.reviewCount}
          size={13}
        />

        <span
          className="
            h-1
            w-1
            rounded-full
            bg-muted/40
          "
        />

        <span
          className="
            text-xs
            text-muted
          "
        >
          {product.reviewCount > 0 ? "Customer reviews" : "No reviews yet"}
        </span>
      </div>

      {/* ==================================================
          PRICE
      ================================================== */}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div aria-live="polite" className="text-2xl font-bold tracking-tight text-foreground">
            {selectedPrice > 0 ? (
              <>
                ₹{(selectedPrice * quantity).toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                {quantity > 1 && <span className="ml-2 text-sm font-normal text-muted">for {quantity} items</span>}
              </>
            ) : "Price on request"}
          </div>

          {product.discount && (
            <Badge variant="primary" className="rounded-md px-2 py-1 font-semibold">
              {product.discount}
            </Badge>
          )}
        </div>

        <WishlistButton
          product={product}
          className="h-10 w-10 sm:h-11 sm:w-11"
        />
      </div>

      {selectedPrice > 0 && <p className="mt-1 text-xs text-muted">GST and delivery charges are calculated at checkout.</p>}

      {/* ==================================================
          DESCRIPTION
      ================================================== */}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {product.ordersEnabled
          ? <Badge variant="success">Made to order</Badge>
          : <Badge className="border-red-700/30 bg-red-50 text-red-800 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-200">Not accepting orders</Badge>}
      </div>

      <p
        className="
          mt-3
          max-w-xl
          text-xs
          leading-5
          text-muted
        "
      >
        {describeForSize(product.description, selectedVariant)}
      </p>

      {/* ==================================================
          PURCHASE ACTIONS
      ================================================== */}

      <ProductActions product={product} selectedVariantId={selectedVariantId} quantity={quantity} onVariantChange={setSelectedVariantId} onQuantityChange={setQuantity} />
    </div>
  );
}
