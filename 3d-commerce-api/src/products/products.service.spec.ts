import { ForbiddenException } from '@nestjs/common';
import { ProductsService } from './products.service';

describe('ProductsService', () => {
  const storage = { saveProductFile: jest.fn(), delete: jest.fn(), getAbsolutePath: jest.fn() } as any;
  const prisma = {
    product: { findFirst: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), count: jest.fn() },
    category: { findMany: jest.fn() },
    siteSetting: { findUnique: jest.fn() },
    productVariant: { findFirst: jest.fn() },
    $transaction: jest.fn(),
    productReview: { findFirst: jest.fn(), findUnique: jest.fn(), create: jest.fn(), findMany: jest.fn(), aggregate: jest.fn(), groupBy: jest.fn() },
    order: { findFirst: jest.fn() },
    productMetrics: { upsert: jest.fn(), findUnique: jest.fn() },
    productViewEvent: { createMany: jest.fn(), deleteMany: jest.fn() },
  } as any;
  let service: ProductsService;

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.productViewEvent.deleteMany.mockResolvedValue({ count: 0 });
    process.env.PRODUCT_VIEW_DEDUPE_ENABLED = 'true';
    service = new ProductsService(prisma, storage);
  });

  it('returns all active sitemap slugs without loading product media', async () => {
    prisma.product.findMany.mockResolvedValue([]);
    await service.sitemapProducts();
    expect(prisma.product.findMany).toHaveBeenCalledWith({
      where: { status: 'ACTIVE' },
      select: { slug: true, status: true, updatedAt: true },
      orderBy: { slug: 'asc' },
    });
  });

  it('starts page one before the count completes and skips the ID query', async () => {
    let finish!: (total: number) => void;
    prisma.product.count.mockReturnValue(new Promise<number>(resolve => { finish = resolve; }));
    prisma.product.findMany.mockResolvedValue([{ id: 'first' }, { id: 'next' }]);
    prisma.productReview.groupBy.mockResolvedValue([]);
    prisma.siteSetting.findUnique.mockResolvedValue(null);
    const result = service.findShopPage({ page: 1, limit: 2, sort: 'featured' });
    expect(prisma.product.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { status: 'ACTIVE', AND: [] }, take: 2, include: expect.any(Object),
    }));
    finish(5);
    const page = await result;
    expect(page.totalPages).toBe(3);
    expect(page.items.map(item => item.id)).toEqual(['first', 'next']);
    expect(prisma.product.findMany).toHaveBeenCalledTimes(1);
  });

  it('keeps all homepage categories but loads details only for the visible cards', async () => {
    const rows = Array.from({ length: 275 }, (_, i) => ({
      id: String(i), category: { name: String(i) }, createdAt: new Date(i),
      metrics: { unitsSold: 275 - i }, status: 'ACTIVE',
    }));
    prisma.product.findMany.mockResolvedValueOnce(rows).mockImplementationOnce(({ where }) =>
      rows.filter(row => where.id.in.includes(row.id)).map(row => ({ ...row, variants: [row.id] })));
    prisma.productReview.groupBy.mockResolvedValue([]);
    prisma.siteSetting.findUnique.mockResolvedValue(null);
    const result = await service.homeCatalog();
    expect(result).toHaveLength(275);
    expect(result.filter(row => 'variants' in row).map(row => row.id))
      .toEqual(['0', '1', '2', '3', '271', '272', '273', '274']);
    expect(result[0]).toMatchObject({ isBestseller: true });
    expect(result[20]).toMatchObject({ category: { name: '20' } });
    expect(prisma.product.findMany.mock.calls[0][0].select.variants).toBeUndefined();
  });

  it('searches all active products without fetching media or prices', async () => {
    await service.searchIndex();
    expect(prisma.product.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { status: 'ACTIVE' },
      select: { id: true, name: true, description: true, category: { select: { name: true } } },
    }));
  });

  it('filters and sorts the shop by active variant prices, not the legacy product price', async () => {
    const variantProduct = (id: string, createdAt: string, amounts: number[]) => ({
      id,
      createdAt: new Date(createdAt),
      prices: [],
      variants: amounts.map((amountMinor) => ({ price: { amountMinor, currency: 'INR', isActive: true } })),
    });
    prisma.siteSetting.findUnique.mockResolvedValue(null);
    prisma.productReview.groupBy.mockResolvedValue([]);
    prisma.product.findMany
      .mockResolvedValueOnce([
        variantProduct('cheap', '2026-01-01', [90000, 120000]),
        variantProduct('mid', '2026-01-02', [250000]),
        variantProduct('pricey', '2026-01-03', [900000]),
        { id: 'unpriced', createdAt: new Date('2026-01-04'), prices: [], variants: [{ price: { amountMinor: 0, currency: 'INR', isActive: false } }] },
      ])
      .mockResolvedValueOnce([]);

    const result = await service.findShopPage({
      page: 1, limit: 12, minPrice: 1000, maxPrice: 5000, sort: 'price-high',
    });

    // 'cheap' falls below the 1,000 minimum (its cheapest size is 900) and
    // unpriced products never match an active price filter.
    expect(result.total).toBe(1);
    const idQuery = prisma.product.findMany.mock.calls[1][0];
    expect(idQuery.where).toEqual({ status: 'ACTIVE', id: { in: ['mid'] } });
    // Variant prices are only loaded for the page that is returned.
    expect(idQuery.include.variants.take).toBeUndefined();
  });

  it('accepts a review only after a captured purchase', async () => {
    prisma.product.findFirst.mockResolvedValue({ id: 'p1' });
    prisma.order.findFirst.mockResolvedValue(null);
    await expect(service.createReview('u1', 'p1', { rating: 5, comment: 'Great' } as any))
      .rejects.toBeInstanceOf(ForbiddenException);
  });

  it('does not show latest reviews of archived or draft products', async () => {
    prisma.productReview.findMany.mockResolvedValue([]);

    await service.getLatestReviews(6);

    expect(prisma.productReview.findMany.mock.calls[0][0].where).toEqual({
      isPublished: true,
      product: { status: 'ACTIVE' },
    });
  });

  it('increments product views only once per visitor and UTC day', async () => {
    prisma.product.findFirst.mockResolvedValue({ id: 'p1' });
    prisma.productViewEvent.createMany.mockResolvedValue({ count: 1 });
    const metrics = { productId: 'p1', viewCount: 1, cartAddCount: 0, purchaseCount: 0, unitsSold: 0 };
    prisma.productMetrics.upsert.mockResolvedValue(metrics);

    await expect(service.recordView('p1', '127.0.0.1|test-agent')).resolves.toBe(metrics);

    expect(prisma.productViewEvent.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({
        productId: 'p1',
        visitorHash: expect.any(String),
        bucketStart: expect.any(Date),
      })],
      skipDuplicates: true,
    });
    expect(prisma.productMetrics.upsert).toHaveBeenCalledWith({
      where: { productId: 'p1' },
      create: { productId: 'p1', viewCount: 1 },
      update: { viewCount: { increment: 1 } },
    });
  });

  it('does not increment metrics for a duplicate product view event', async () => {
    prisma.product.findFirst.mockResolvedValue({ id: 'p1' });
    prisma.productViewEvent.createMany.mockResolvedValue({ count: 0 });
    const metrics = { productId: 'p1', viewCount: 4, cartAddCount: 0, purchaseCount: 0, unitsSold: 0 };
    prisma.productMetrics.findUnique.mockResolvedValue(metrics);

    await expect(service.recordView('p1', '127.0.0.1|test-agent')).resolves.toBe(metrics);

    expect(prisma.productMetrics.upsert).not.toHaveBeenCalled();
    expect(prisma.productMetrics.findUnique).toHaveBeenCalledWith({ where: { productId: 'p1' } });
  });

  describe('per-size price override', () => {
    const baseVariant = { id: 'v1', productId: 'p1', name: 'Medium', size: '25 cm', weightGrams: 100, isActive: true };
    const run = (variant: any, input: any, material: string | null) => {
      prisma.product.findUnique.mockResolvedValue({ id: 'p1' });
      prisma.productVariant.findFirst.mockResolvedValue(variant);
      const tx = {
        productVariant: {
          update: jest.fn().mockImplementation(async ({ data }: any) => ({ ...variant, ...data })),
          findUniqueOrThrow: jest.fn().mockResolvedValue(variant),
        },
        product: { findUnique: jest.fn().mockResolvedValue({ material }) },
        productVariantPrice: { upsert: jest.fn(), update: jest.fn() },
        materialPricingRule: { findFirst: jest.fn().mockResolvedValue({
          currency: 'INR', pricePerKgMinor: 100000, wastageRateBps: 0,
          electricityKwhMilli: 0, machineHoursMilli: 0,
        }) },
        productCostRule: { findUnique: jest.fn().mockResolvedValue(null) },
        manufacturingRate: { findUnique: jest.fn().mockResolvedValue(null) },
        sizeManufacturingRule: { findUnique: jest.fn().mockResolvedValue(null) },
      } as any;
      prisma.$transaction.mockImplementation(async (cb: any) => cb(tx));
      return service.updateVariant('p1', 'v1', input).then(() => tx);
    };

    it.each([null, { isActive: true, amountMinor: 0 }, { isActive: false, amountMinor: 900 }])(
      'repairs an unpriced size on saving unchanged weight with a configured material (%j)',
      async price => {
        const tx = await run({ ...baseVariant, price }, { weightGrams: 100, priceOverride: null }, 'PLA');
        expect(tx.productVariantPrice.upsert).toHaveBeenCalledWith({
          where: { variantId: 'v1' },
          create: expect.objectContaining({ amountMinor: 10000, isActive: true }),
          update: expect.objectContaining({ amountMinor: 10000, isActive: true }),
        });
      },
    );

    it('does not invent a selling price without a material', async () => {
      const tx = await run({ ...baseVariant, price: null }, { weightGrams: 345 }, null);
      expect(tx.productVariantPrice.upsert).not.toHaveBeenCalled();
    });

    it('stores a manual price in minor units and flags it as an override', async () => {
      const tx = await run({ ...baseVariant, price: { priceOverrideMinor: null } }, { priceOverride: 1234.5 }, 'Resin');
      expect(tx.productVariantPrice.upsert).toHaveBeenCalledWith(expect.objectContaining({
        update: expect.objectContaining({ amountMinor: 123450, priceOverrideMinor: 123450, isActive: true }),
      }));
    });

    it('does not recalculate an overridden size when its weight changes', async () => {
      const tx = await run({ ...baseVariant, price: { priceOverrideMinor: 99900 } }, { weightGrams: 250 }, 'Resin');
      expect(tx.productVariantPrice.update).not.toHaveBeenCalled();
      expect(tx.productVariantPrice.upsert).not.toHaveBeenCalled();
    });

    it('clearing an override with no material leaves the size unpriced instead of keeping the manual price', async () => {
      const tx = await run({ ...baseVariant, price: { priceOverrideMinor: 99900 } }, { priceOverride: null }, null);
      expect(tx.productVariantPrice.update).toHaveBeenCalledWith({
        where: { variantId: 'v1' },
        data: { priceOverrideMinor: null, isActive: false },
      });
    });
  });

  describe('home hero', () => {
    const heroRow = (over: Record<string, unknown>) => ({
      id: 'p1', slug: 'dragon', name: 'Dragon', description: '', categoryId: null,
      status: 'ACTIVE', isFeatured: true, ordersEnabled: true, category: null,
      prices: [{ amountMinor: 10000, currency: 'INR' }], variants: [], tags: [],
      media: [], files: [], ...over,
    });

    it('uses a completed GLB product file when there is no MODEL_PREVIEW media row', async () => {
      prisma.siteSetting.findUnique.mockResolvedValue(null);
      prisma.product.findMany.mockResolvedValue([heroRow({ files: [{ storageUrl: 'https://cdn.example/dragon.glb' }] })]);

      const result = await service.findHeroProducts();

      expect(result).toHaveLength(1);
      expect(result[0].model).toBe('https://cdn.example/dragon.glb');
      const query = prisma.product.findMany.mock.calls[0][0];
      expect(query.where.OR).toHaveLength(2);
    });

    it('keeps the primary poster separate from the featured model', async () => {
      prisma.siteSetting.findUnique.mockResolvedValue(null);
      prisma.product.findMany.mockResolvedValue([heroRow({ media: [
        { type: 'IMAGE', url: 'other.webp' },
        { type: 'IMAGE', url: 'poster.webp', isPrimary: true },
        { type: 'MODEL_PREVIEW', url: 'model.glb' },
      ] })]);
      expect(await service.findHeroProducts()).toMatchObject([{ image: 'poster.webp', model: 'model.glb' }]);
    });

    it('drops featured products that have no model at all', async () => {
      prisma.siteSetting.findUnique.mockResolvedValue(null);
      prisma.product.findMany.mockResolvedValue([heroRow({})]);
      await expect(service.findHeroProducts()).resolves.toEqual([]);
    });
  });

  describe('product update validation', () => {
    it('allows toggling the hero flag on an active product that has no material', async () => {
      prisma.product.findUnique.mockResolvedValue({ id: 'p1' });
      const tx = {
        product: {
          findUniqueOrThrow: jest.fn().mockResolvedValue({ material: null, status: 'ACTIVE' }),
          update: jest.fn(),
        },
        productVariantPrice: { updateMany: jest.fn() },
      } as any;
      prisma.$transaction.mockImplementation(async (cb: any) => cb(tx));

      await service.update('p1', { isFeatured: false } as any);

      expect(tx.product.update).toHaveBeenCalledWith({ where: { id: 'p1' }, data: { isFeatured: false } });
    });
  });
});
