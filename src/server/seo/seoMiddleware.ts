import fs from 'fs';
import path from 'path';
import type { Request, Response } from 'express';
import { UNIVERSAL_COURSES } from '../../data/coursesData';
import {
  CANONICAL_SITE_URL,
  DEFAULT_OG_IMAGE_PATH,
  KNOWN_STORE_CATEGORY_SLUGS,
  RESOURCE_CATEGORY_ALIAS_TO_CANONICAL,
  RESOURCE_CATEGORY_SEO,
  STATIC_PUBLIC_ROUTES,
  SeoRouteMeta,
  escapeHtml,
  isNoindexPath,
  mapMaterialTypeToCategorySlug,
  normalizePathname,
  resolveRedirectTarget,
  resolveSeoMeta,
  safeJsonLdStringify
} from '../../shared/seoRoutes';

interface PublicStudyMaterialIndexItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  seoTitle: string;
  metaDescription: string;
  className: string;
  subject: string;
  chapter: string;
  categorySlug: string;
  lastmod: string;
  fileUrl?: string;
}

interface StoreProductSeoItem {
  slug: string;
  title: string;
  seoTitle: string;
  metaDescription: string;
  shortDescription: string;
}

const PUBLISHED_STORE_PRODUCTS: StoreProductSeoItem[] = [
  {
    slug: 'class-10-rd-sharma-maths',
    title: 'Class 10 RD Sharma Mathematics (Latest Edition 2026–27)',
    seoTitle: 'Class 10 RD Sharma Maths Book 2026 Edition - Buy Online | Sunshine Store',
    metaDescription: 'Buy Class 10 RD Sharma Mathematics book online with best discount links on Amazon & Flipkart. Recommended by Sunshine Classes faculty.',
    shortDescription: 'The definitive conceptual reference guidebook for Class 10 CBSE & UP Board mathematics preparation.'
  },
  {
    slug: 'class-10-arihant-all-in-one-science',
    title: 'Class 10 Arihant All In One Science CBSE (2026 Exam)',
    seoTitle: 'Class 10 Arihant All In One Science Guide - Sunshine Store',
    metaDescription: 'Get best discount links for Arihant Class 10 Science All In One book. Recommended study material for CBSE Board exam prep.',
    shortDescription: 'Comprehensive all-in-one study guide covering Physics, Chemistry & Biology with NCERT explanations.'
  },
  {
    slug: 'class-9-s-chand-physics',
    title: 'Class 9 Physics Foundation for Olympiad & NTSE by S. Chand',
    seoTitle: 'Class 9 S. Chand Physics Book by Lakhmir Singh - Sunshine Store',
    metaDescription: 'Buy Lakhmir Singh Class 9 Physics book online. Recommended foundation book for Olympiad and high school science.',
    shortDescription: 'In-depth conceptual physics textbook by Lakhmir Singh & Manjit Kaur for Class 9 students.'
  },
  {
    slug: 'class-10-oswaal-sample-question-papers',
    title: 'Class 10 CBSE 10 Sample Question Papers Set (Maths, Science, English, SST)',
    seoTitle: 'Class 10 Sample Papers 2026 Edition - Sunshine Store',
    metaDescription: 'Buy Class 10 CBSE Sample Papers set online. Recommended by Sunshine Classes faculty.',
    shortDescription: 'Latest 2026 Board sample papers with step-by-step marking schemes & optical answer sheets.'
  },
  {
    slug: 'sunshine-official-notebooks-pack',
    title: 'Sunshine Official Academic Register Notebooks Pack of 6 (A4 240 Pages)',
    seoTitle: 'Sunshine Official Academic Registers Pack - Sunshine Store',
    metaDescription: 'High quality A4 long registers with formula margins for high school coaching students.',
    shortDescription: 'Heavyweight 70 GSM smooth white paper registers with formula margins and page indexing.'
  },
  {
    slug: 'ergonomic-led-study-lamp',
    title: 'Ergonomic LED Eye-Care Study Desk Lamp with Touch Dimmer & USB Charging',
    seoTitle: 'Ergonomic LED Study Desk Lamp for Students - Sunshine Store',
    metaDescription: 'Buy eye-care flexible LED study desk lamps for late-night board exam study sessions. Curated by Sunshine Classes.',
    shortDescription: 'Flicker-free flexible neck LED desk lamp with 3 color temperatures for long revision hours.'
  },
  {
    slug: 'casio-scientific-calculator-fx82ms',
    title: 'Casio FX-82MS 2nd Edition Non-Programmable Scientific Calculator',
    seoTitle: 'Casio FX-82MS Scientific Calculator - Sunshine Store',
    metaDescription: 'Buy original Casio FX-82MS scientific calculator online with official warranty. Recommended by Sunshine Classes.',
    shortDescription: 'Standard 240-function scientific calculator for high school physics, chemistry & statistics.'
  },
  {
    slug: 'apsara-board-exam-stationery-kit',
    title: 'Apsara Precision Exam Geometry Box & Drawing Instruments Set',
    seoTitle: 'Apsara Board Exam Kit & Geometry Box - Sunshine Store',
    metaDescription: 'Get board-compliant stationery kit with dark pencils and geometry set for Class 10 exams.',
    shortDescription: 'Board-approved transparent zipper pouch with 2B dark pencils, non-dust erasers & metallic compass.'
  },
  {
    slug: 'digital-pomodoro-study-timer',
    title: 'Digital Countdown Study Timer & Pomodoro Stopwatch for Exam Practice',
    seoTitle: 'Digital Pomodoro Study Timer for Exam Pacing - Sunshine Store',
    metaDescription: 'Train speed and time management for board exams with digital countdown study timer.',
    shortDescription: 'Loud alarm magnetic countdown timer to train 3-hour speed solving & 25-minute study sprints.'
  }
];

const STORE_PRODUCT_MAP = new Map<string, StoreProductSeoItem>(
  PUBLISHED_STORE_PRODUCTS.map((p) => [p.slug.toLowerCase(), p])
);

const DEFAULT_LASTMOD = '2026-12-25';

let cachedStudyIndex: {
  mtimeMs: number;
  items: PublicStudyMaterialIndexItem[];
  bySlug: Map<string, PublicStudyMaterialIndexItem>;
  categoryCounts: Map<string, number>;
  categoryLastmod: Map<string, string>;
} | null = null;

function toIsoDate(value: unknown, fallback: string): string {
  if (typeof value === 'string' && value.trim()) {
    const match = value.trim().match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  return fallback;
}

function resolveStudyMaterialsFilePath(): string | null {
  const candidates = [
    path.join(process.cwd(), 'data_private', 'data_store', 'study_materials.json'),
    path.join(process.cwd(), 'public', 'data_store', 'study_materials.json'),
    path.join(process.cwd(), 'dist', 'data_store', 'study_materials.json'),
  ];
  if (typeof __dirname !== 'undefined' && __dirname) {
    candidates.push(path.join(__dirname, '..', 'data_private', 'data_store', 'study_materials.json'));
    candidates.push(path.join(__dirname, 'data_store', 'study_materials.json'));
  }
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function loadPublicStudyMaterialsIndex() {
  const filePath = resolveStudyMaterialsFilePath();
  if (!filePath) {
    console.warn('[SEO] Could not locate study_materials.json in public/, dist/, or server bundle directory.');
    return {
      mtimeMs: 0,
      items: [] as PublicStudyMaterialIndexItem[],
      bySlug: new Map<string, PublicStudyMaterialIndexItem>(),
      categoryCounts: new Map<string, number>(),
      categoryLastmod: new Map<string, string>()
    };
  }
  try {
    const stat = fs.statSync(filePath);
    if (cachedStudyIndex && cachedStudyIndex.mtimeMs === stat.mtimeMs) {
      return cachedStudyIndex;
    }

    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    const rawItems: any[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.items)
        ? parsed.items
        : [];

    const fallbackDate = stat.mtime.toISOString().slice(0, 10);
    const items: PublicStudyMaterialIndexItem[] = [];
    const bySlug = new Map<string, PublicStudyMaterialIndexItem>();
    const categoryCounts = new Map<string, number>();
    const categoryLastmod = new Map<string, string>();

    for (const item of rawItems) {
      if (!item || typeof item !== 'object') continue;
      if (item.isPublic === false) continue;
      const status = String(item.status || 'PUBLISHED').toUpperCase();
      if (status === 'DRAFT' || status === 'ARCHIVED' || status === 'PRIVATE') continue;

      const rawSlug = String(item.slug || '').trim().toLowerCase();
      const title = String(item.title || '').trim();
      if (!rawSlug || !title) continue;
      if (bySlug.has(rawSlug)) continue;

      const categorySlug = mapMaterialTypeToCategorySlug(item.materialType, item.category);
      const lastmod = toIsoDate(item.updatedAt || item.date || item.createdAt, fallbackDate);
      const description = String(item.description || item.desc || '').trim();
      const seoTitle = String(item.seoTitle || `${title} PDF | Sunshine Classes`).trim();
      const metaDescription = String(
        item.metaDescription ||
          description ||
          `Download ${title} for ${String(item.class || 'CBSE').trim()} ${String(item.subject || '').trim()} from Sunshine Classes.`
      ).trim();

      const entry: PublicStudyMaterialIndexItem = {
        id: String(item.id || rawSlug),
        slug: rawSlug,
        title,
        description,
        seoTitle,
        metaDescription,
        className: String(item.class || '').trim(),
        subject: String(item.subject || '').trim(),
        chapter: String(item.chapter || '').trim(),
        categorySlug,
        lastmod,
        fileUrl: typeof item.fileUrl === 'string' && /^https?:\/\//i.test(item.fileUrl)
          ? item.fileUrl
          : undefined
      };

      items.push(entry);
      bySlug.set(rawSlug, entry);
      categoryCounts.set(categorySlug, (categoryCounts.get(categorySlug) || 0) + 1);
      const prevDate = categoryLastmod.get(categorySlug) || '';
      if (lastmod > prevDate) {
        categoryLastmod.set(categorySlug, lastmod);
      }
    }

    cachedStudyIndex = {
      mtimeMs: stat.mtimeMs,
      items,
      bySlug,
      categoryCounts,
      categoryLastmod
    };
    return cachedStudyIndex;
  } catch (err) {
    console.warn('[SEO] Could not read study_materials.json:', (err as Error)?.message);
    return {
      mtimeMs: 0,
      items: [] as PublicStudyMaterialIndexItem[],
      bySlug: new Map<string, PublicStudyMaterialIndexItem>(),
      categoryCounts: new Map<string, number>(),
      categoryLastmod: new Map<string, string>()
    };
  }
}

export function getCanonicalBaseUrl(req?: Request): string {
  const configured = (process.env.VITE_SITE_URL || '').trim().replace(/\/$/, '');
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured;
  }
  if (req) {
    const host = (req.get('host') || '').toLowerCase();
    if (host.includes('sunshineclasses.net')) {
      return CANONICAL_SITE_URL;
    }
  }
  return CANONICAL_SITE_URL;
}

export function buildSitemapXml(baseUrl: string = CANONICAL_SITE_URL): string {
  const domain = baseUrl.replace(/\/$/, '');
  const studyIndex = loadPublicStudyMaterialsIndex();
  const seen = new Set<string>();

  const entries: Array<{ loc: string; lastmod: string; changefreq: string; priority: string }> = [];
  const pushEntry = (loc: string, lastmod: string, changefreq: string, priority: string) => {
    const normalized = loc === '/' ? '/' : loc.replace(/\/+$/, '');
    if (seen.has(normalized)) return;
    if (isNoindexPath(normalized)) return;
    seen.add(normalized);
    entries.push({ loc: normalized, lastmod, changefreq, priority });
  };

  // 1. Core static canonical public routes
  for (const route of STATIC_PUBLIC_ROUTES) {
    pushEntry(
      route.canonicalPath,
      route.lastmod || DEFAULT_LASTMOD,
      route.changefreq || 'monthly',
      route.priority || '0.8'
    );
  }

  // 2. All 10 class-wise coaching course pages
  for (const course of UNIVERSAL_COURSES) {
    pushEntry(
      `/courses/${course.slug}`,
      DEFAULT_LASTMOD,
      'monthly',
      course.classNumber >= 9 ? '0.9' : '0.8'
    );
  }

  // 3. Only non-empty resource category landing pages
  for (const cat of RESOURCE_CATEGORY_SEO) {
    const count = studyIndex.categoryCounts.get(cat.slug) || 0;
    if (count > 0) {
      pushEntry(
        `/resources/${cat.slug}`,
        studyIndex.categoryLastmod.get(cat.slug) || DEFAULT_LASTMOD,
        'weekly',
        '0.8'
      );
    }
  }

  // 4. Individual published public study material pages
  for (const item of studyIndex.items) {
    pushEntry(
      `/resources/${item.categorySlug}/${item.slug}`,
      item.lastmod || DEFAULT_LASTMOD,
      'monthly',
      '0.7'
    );
  }

  // 5. Published Sunshine Store product pages
  for (const product of PUBLISHED_STORE_PRODUCTS) {
    pushEntry(`/store/${product.slug}`, DEFAULT_LASTMOD, 'monthly', '0.6');
  }

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;
  for (const entry of entries) {
    const fullUrl = `${domain}${entry.loc}`;
    xml += `  <url>\n`;
    xml += `    <loc>${escapeHtml(fullUrl)}</loc>\n`;
    xml += `    <lastmod>${escapeHtml(entry.lastmod)}</lastmod>\n`;
    xml += `    <changefreq>${escapeHtml(entry.changefreq)}</changefreq>\n`;
    xml += `    <priority>${escapeHtml(entry.priority)}</priority>\n`;
    xml += `  </url>\n`;
  }
  xml += `</urlset>\n`;
  return xml;
}

export function buildRobotsTxt(baseUrl: string = CANONICAL_SITE_URL): string {
  const domain = baseUrl.replace(/\/$/, '');
  return [
    'User-agent: *',
    'Allow: /',
    'Allow: /courses',
    'Allow: /courses/',
    'Allow: /enroll',
    'Allow: /fees',
    'Allow: /resources',
    'Allow: /resources/',
    'Allow: /store',
    'Allow: /store/',
    'Allow: /about',
    'Allow: /faculty',
    'Allow: /results',
    'Allow: /gallery',
    'Allow: /contact',
    'Allow: /privacy-policy',
    'Allow: /terms',
    '',
    '# Disallow private portals, ERP dashboards, auth, verification, payment & APIs',
    'Disallow: /admin',
    'Disallow: /admin/',
    'Disallow: /reception',
    'Disallow: /reception/',
    'Disallow: /receptionist',
    'Disallow: /receptionist/',
    'Disallow: /teacher',
    'Disallow: /teacher/',
    'Disallow: /student',
    'Disallow: /student/',
    'Disallow: /dashboard',
    'Disallow: /dashboard/',
    'Disallow: /erp',
    'Disallow: /erp/',
    'Disallow: /login',
    'Disallow: /login/',
    'Disallow: /forgot-password',
    'Disallow: /reset-password',
    'Disallow: /verify/',
    'Disallow: /payment/',
    'Disallow: /fees/success',
    'Disallow: /fees/failure',
    'Disallow: /admissions/success',
    'Disallow: /admissions/error',
    'Disallow: /enroll/success',
    'Disallow: /store/success',
    'Disallow: /store/order/',
    'Disallow: /api/',
    'Disallow: /data_private/',
    'Disallow: /data_store/',
    '',
    `Sitemap: ${domain}/sitemap.xml`,
    ''
  ].join('\n');
}

/**
 * Resolve rich server-side SEO metadata including real study materials & store products.
 */
export function resolveServerSeoMeta(rawPathname: string): SeoRouteMeta {
  const clean = normalizePathname(rawPathname);
  const studyIndex = loadPublicStudyMaterialsIndex();

  // Exact match for /resources/<category>
  if (clean.startsWith('/resources/')) {
    const segments = clean.slice('/resources/'.length).split('/').filter(Boolean);
    if (segments.length === 1) {
      const canonicalCat = RESOURCE_CATEGORY_ALIAS_TO_CANONICAL[segments[0]] || segments[0];
      const catDef = RESOURCE_CATEGORY_SEO.find((c) => c.slug === canonicalCat);
      if (catDef) {
        const matchingItems = studyIndex.items
          .filter((item) => item.categorySlug === catDef.slug)
          .slice(0, 12);
        return {
          title: catDef.title,
          description: catDef.description,
          keywords: catDef.keywords,
          canonicalPath: `/resources/${catDef.slug}`,
          h1: catDef.h1,
          summary: catDef.summary,
          noindex: matchingItems.length === 0 ? true : false,
          statusCode: 200,
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'Study Resources', path: '/resources' },
            { name: catDef.label, path: `/resources/${catDef.slug}` }
          ],
          links: matchingItems.map((item) => ({
            label: item.title,
            href: `/resources/${item.categorySlug}/${item.slug}`
          }))
        };
      }

      // Single-segment fallback: /resources/<doc-slug>
      const directItem = studyIndex.bySlug.get(segments[0]);
      if (directItem) {
        const catDef2 = RESOURCE_CATEGORY_SEO.find((c) => c.slug === directItem.categorySlug);
        return {
          title: directItem.seoTitle,
          description: directItem.metaDescription,
          keywords: `${directItem.title}, ${directItem.className}, ${directItem.subject}, Sunshine Classes`,
          canonicalPath: `/resources/${directItem.categorySlug}/${directItem.slug}`,
          h1: directItem.title,
          summary: directItem.description || directItem.metaDescription,
          statusCode: 200,
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'Study Resources', path: '/resources' },
            ...(catDef2 ? [{ name: catDef2.label, path: `/resources/${catDef2.slug}` }] : []),
            { name: directItem.title, path: `/resources/${directItem.categorySlug}/${directItem.slug}` }
          ],
          links: [
            ...(directItem.fileUrl ? [{ label: 'Open PDF Resource', href: directItem.fileUrl }] : []),
            ...(catDef2 ? [{ label: `More ${catDef2.label}`, href: `/resources/${catDef2.slug}` }] : []),
            { label: 'All Study Resources', href: '/resources' }
          ]
        };
      }
    }

    if (segments.length === 2) {
      const docSlug = decodeURIComponent(segments[1]).toLowerCase();
      const item = studyIndex.bySlug.get(docSlug);
      if (item) {
        const catDef = RESOURCE_CATEGORY_SEO.find((c) => c.slug === item.categorySlug);
        const related = studyIndex.items
          .filter(
            (r) =>
              r.slug !== item.slug &&
              r.className === item.className &&
              r.categorySlug === item.categorySlug
          )
          .slice(0, 6);
        return {
          title: item.seoTitle,
          description: item.metaDescription,
          keywords: `${item.title}, ${item.className}, ${item.subject}, ${item.chapter}, Sunshine Classes`,
          canonicalPath: `/resources/${item.categorySlug}/${item.slug}`,
          h1: item.title,
          summary: item.description || item.metaDescription,
          statusCode: 200,
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'Study Resources', path: '/resources' },
            ...(catDef ? [{ name: catDef.label, path: `/resources/${catDef.slug}` }] : []),
            { name: item.title, path: `/resources/${item.categorySlug}/${item.slug}` }
          ],
          links: [
            ...(item.fileUrl ? [{ label: 'Download PDF Resource', href: item.fileUrl }] : []),
            ...related.map((r) => ({
              label: r.title,
              href: `/resources/${r.categorySlug}/${r.slug}`
            }))
          ]
        };
      }
    }
  }

  // Exact match for /store/<slug>
  if (clean.startsWith('/store/')) {
    const slug = clean.slice('/store/'.length).split('/')[0];
    const product = STORE_PRODUCT_MAP.get(slug);
    if (product) {
      return {
        title: product.seoTitle,
        description: product.metaDescription,
        keywords: `${product.title}, Sunshine Store, NCERT books Hardoi`,
        canonicalPath: `/store/${product.slug}`,
        h1: product.title,
        summary: product.shortDescription,
        statusCode: 200,
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Store', path: '/store' },
          { name: product.title, path: `/store/${product.slug}` }
        ],
        links: [
          { label: 'All Store Items', href: '/store' },
          { label: 'Courses & Fees', href: '/courses' }
        ]
      };
    }
    if (KNOWN_STORE_CATEGORY_SLUGS.has(slug)) {
      return resolveSeoMeta(clean);
    }
    // Unknown store slug -> 404
    return {
      ...resolveSeoMeta('/404'),
      title: 'Product Not Found | Sunshine Store',
      h1: 'Product Not Found',
      summary: 'This store item could not be found. Browse the Sunshine Store catalog.',
      statusCode: 404,
      noindex: true
    };
  }

  // Unknown /courses/<invalid> -> 404
  if (clean.startsWith('/courses/')) {
    const resolved = resolveSeoMeta(clean);
    return resolved;
  }

  return resolveSeoMeta(clean);
}

/**
 * Inject page-specific title, meta tags, canonical URL, Open Graph, Twitter,
 * Breadcrumb JSON-LD, and clean visible semantic initial HTML into index.html.
 */
export function injectSeoIntoHtml(
  rawHtml: string,
  meta: SeoRouteMeta,
  siteUrl: string = CANONICAL_SITE_URL
): string {
  const domain = siteUrl.replace(/\/$/, '');
  const canonicalUrl = `${domain}${meta.canonicalPath === '/' ? '/' : meta.canonicalPath}`;
  const ogImageUrl = `${domain}${DEFAULT_OG_IMAGE_PATH}`;
  const robotsValue = meta.noindex
    ? 'noindex, nofollow'
    : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

  const safeTitle = escapeHtml(meta.title);
  const safeDesc = escapeHtml(meta.description);
  const safeKeywords = escapeHtml(meta.keywords);
  const safeCanonical = escapeHtml(canonicalUrl);
  const safeOgImage = escapeHtml(ogImageUrl);
  const safeRobots = escapeHtml(robotsValue);

  let html = rawHtml;

  // Replace <title>
  html = html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${safeTitle}</title>`);

  // Replace meta description
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta name="description" content="${safeDesc}" />`
  );

  // Replace meta keywords
  html = html.replace(
    /<meta\s+name="keywords"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta name="keywords" content="${safeKeywords}" />`
  );

  // Replace robots & googlebot
  html = html.replace(
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta name="robots" content="${safeRobots}" />`
  );
  html = html.replace(
    /<meta\s+name="googlebot"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta name="googlebot" content="${safeRobots}" />`
  );

  // Replace canonical tag
  html = html.replace(
    /<link\s+id="canonical-tag"\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    () => `<link id="canonical-tag" rel="canonical" href="${safeCanonical}" />`
  );

  // Replace Open Graph tags
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta property="og:title" content="${safeTitle}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta property="og:description" content="${safeDesc}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta property="og:url" content="${safeCanonical}" />`
  );
  html = html.replace(
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta property="og:image" content="${safeOgImage}" />`
  );

  // Replace Twitter tags
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta name="twitter:title" content="${safeTitle}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta name="twitter:description" content="${safeDesc}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta name="twitter:image" content="${safeOgImage}" />`
  );

  // Add route-specific BreadcrumbList JSON-LD for public pages
  if (!meta.noindex && meta.breadcrumbs && meta.breadcrumbs.length > 0) {
    const breadcrumbLd = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: meta.breadcrumbs.map((crumb, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: crumb.name,
        item: `${domain}${crumb.path === '/' ? '/' : crumb.path}`
      }))
    };
    const breadcrumbScript = `<script id="seo-breadcrumbs-ssr" type="application/ld+json">${safeJsonLdStringify(breadcrumbLd)}</script>`;
    html = html.replace('</head>', () => `${breadcrumbScript}\n  </head>`);
  }

  // Inject clean, branded semantic initial HTML inside #root (replaced on React mount)
  const navLinksHtml = (meta.links || [])
    .slice(0, 12)
    .map(
      (link) =>
        `<a class="ssr-link" href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a>`
    )
    .join('');

  const ssrContent = `<main id="ssr-boot-shell">
        <div class="ssr-logo-wrap">
          <img class="ssr-logo-img" src="/logo.png" alt="Sunshine Classes" />
          <span class="ssr-brand-name">Sunshine Classes</span>
        </div>
        <div class="ssr-progress-track" aria-hidden="true"><div class="ssr-progress-bar"></div></div>
        <h1 class="ssr-title">${escapeHtml(meta.h1)}</h1>
        <p class="ssr-summary">${escapeHtml(meta.summary)}</p>
        ${navLinksHtml ? `<nav class="ssr-links" aria-label="Related links">${navLinksHtml}</nav>` : ''}
      </main>`;

  html = html.replace(
    /<div id="root">[\s\S]*?<\/main>\s*<\/div>/i,
    () => `<div id="root">\n      ${ssrContent}\n    </div>`
  );

  return html;
}

/**
 * Determine whether a request path looks like a static asset request rather than an HTML route.
 */
export function isStaticAssetRequest(reqPath: string): boolean {
  if (reqPath.startsWith('/api/') || reqPath.startsWith('/assets/')) return true;
  if (reqPath.startsWith('/@') || reqPath.startsWith('/src/') || reqPath.startsWith('/node_modules/')) return true;
  const lastSegment = reqPath.split('/').pop() || '';
  return /\.[a-z0-9]{1,8}$/i.test(lastSegment);
}

/**
 * Send canonical 301 redirect if the requested path is a duplicate alias.
 * Returns true if a redirect response was sent.
 */
export function handleSeoRedirect(req: Request, res: Response): boolean {
  const target = resolveRedirectTarget(req.path);
  if (!target) return false;
  const queryIndex = req.originalUrl.indexOf('?');
  const search = queryIndex >= 0 ? req.originalUrl.slice(queryIndex) : '';
  res.redirect(301, `${target}${search}`);
  return true;
}

/**
 * Apply X-Robots-Tag and status code and send rendered HTML.
 */
export function sendSeoHtmlResponse(
  req: Request,
  res: Response,
  rawHtml: string
): void {
  const siteUrl = getCanonicalBaseUrl(req);
  const meta = resolveServerSeoMeta(req.path);
  const statusCode = meta.statusCode || 200;

  if (meta.noindex || statusCode === 404) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  }

  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  const rendered = injectSeoIntoHtml(rawHtml, meta, siteUrl);
  res.status(statusCode).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(rendered);
}
