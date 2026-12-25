import { UNIVERSAL_COURSES, getCourseBySlug } from '../data/coursesData';

export const CANONICAL_SITE_URL = 'https://sunshineclasses.net';
export const DEFAULT_OG_IMAGE_PATH = '/icon-512.png';
export const HOMEPAGE_TITLE = 'Coaching Classes in Pihani, Hardoi | Sunshine Classes (Classes 1–10)';
export const HOMEPAGE_DESCRIPTION =
  'Offline coaching classes in Pihani, Hardoi for Classes 1 to 10 (CBSE & UP Board). Monthly fees from ₹500 to ₹1,200 covering core subjects, weekly tests, and free NCERT study resources.';

export interface SeoRouteMeta {
  title: string;
  description: string;
  keywords: string;
  canonicalPath: string;
  h1: string;
  summary: string;
  noindex?: boolean;
  changefreq?: 'daily' | 'weekly' | 'monthly' | 'yearly';
  priority?: string;
  lastmod?: string;
  breadcrumbs?: Array<{ name: string; path: string }>;
  links?: Array<{ label: string; href: string }>;
  statusCode?: number;
}

export interface ResourceCategorySeoDef {
  slug: string;
  categoryId: string;
  materialTypes: string[];
  label: string;
  title: string;
  description: string;
  h1: string;
  summary: string;
  keywords: string;
}

/**
 * Canonical resource category landing definitions matching revisionKitHelpers.ts slugs.
 * Only categories with published public resources are emitted in sitemap.xml.
 */
export const RESOURCE_CATEGORY_SEO: ResourceCategorySeoDef[] = [
  {
    slug: 'important-questions',
    categoryId: 'QUESTION_BANK',
    materialTypes: ['QUESTION_BANK', 'QUESTION_PAPER'],
    label: 'Important Questions',
    title: 'Important Questions for CBSE Class 10 & 6–9 | Sunshine Classes',
    description:
      'Download free chapter-wise important questions and question banks for CBSE & UP Board Classes 6 to 10 Maths, Science, and Social Science from Sunshine Classes, Pihani.',
    h1: 'Important Questions & Question Banks',
    summary:
      'Curated board-focused important questions and practice question banks for CBSE and UP Board students.',
    keywords: 'important questions class 10, cbse question bank pdf, maths science important questions'
  },
  {
    slug: 'sample-papers',
    categoryId: 'SAMPLE_PAPER',
    materialTypes: ['SAMPLE_PAPER'],
    label: 'Sample Papers',
    title: 'CBSE Sample Papers & Model Question Papers PDF | Sunshine Classes',
    description:
      'Access official CBSE sample question papers and model practice sets for Class 10 and Class 12 board exam preparation. Free PDF downloads curated by Sunshine Classes.',
    h1: 'Sample Papers & Model Question Papers',
    summary:
      'Board-pattern sample question papers and marking schemes for structured exam practice.',
    keywords: 'cbse class 10 sample papers pdf, model question papers, board exam practice papers'
  },
  {
    slug: 'notes',
    categoryId: 'NOTES',
    materialTypes: ['NOTES'],
    label: 'Chapter Revision Notes',
    title: 'Chapter-wise Revision Notes (Classes 6–10) | Sunshine Classes',
    description:
      'Free NCERT chapter-wise revision notes for Classes 6, 7, 8, 9, and 10 Maths, Science, Social Science, English, and Hindi curated by Sunshine Classes, Pihani.',
    h1: 'Chapter-wise Revision Notes',
    summary:
      'Concise chapter-wise revision notes covering NCERT concepts for quick school and board exam revision.',
    keywords: 'class 10 revision notes pdf, ncert chapter notes, class 9 science maths notes'
  },
  {
    slug: 'formula-sheets',
    categoryId: 'FORMULA_SHEET',
    materialTypes: ['FORMULA_SHEET'],
    label: 'Formula Sheets',
    title: 'Maths & Science Formula Sheets PDF | Sunshine Classes',
    description:
      'Download concise Maths and Science formula sheets for fast revision before unit tests and CBSE Class 10 board exams at Sunshine Classes.',
    h1: 'Maths & Science Formula Sheets',
    summary:
      'Quick-reference formula sheets covering key equations, identities, theorems, and scientific laws.',
    keywords: 'class 10 maths formula sheet pdf, science formulas quick revision'
  },
  {
    slug: 'worksheets',
    categoryId: 'WORKSHEET',
    materialTypes: ['WORKSHEET'],
    label: 'Practice Worksheets',
    title: 'Practice Worksheets for Classes 6–10 | Sunshine Classes',
    description:
      'Download free printable Maths and Science practice worksheets to build daily problem-solving accuracy for CBSE and UP Board exams.',
    h1: 'Practice Worksheets',
    summary:
      'Topic-wise practice worksheets for regular classroom reinforcement and self-study.',
    keywords: 'class 10 practice worksheets pdf, maths science worksheets'
  },
  {
    slug: 'syllabus',
    categoryId: 'SYLLABUS',
    materialTypes: ['SYLLABUS'],
    label: 'Syllabus & Blueprints',
    title: 'CBSE Syllabus & Exam Blueprints PDF | Sunshine Classes',
    description:
      'Check the latest CBSE academic syllabus, chapter weightage, and board exam blueprints for Classes 9 and 10.',
    h1: 'Syllabus & Exam Blueprints',
    summary:
      'Official curriculum outlines and exam blueprints to plan chapter-wise study schedules.',
    keywords: 'cbse class 10 syllabus pdf, board exam blueprint'
  },
  {
    slug: 'pyqs',
    categoryId: 'PYQ',
    materialTypes: ['PYQ'],
    label: 'Previous Year Papers',
    title: 'Previous Year Board Question Papers (PYQs) | Sunshine Classes',
    description:
      'Browse previous year CBSE board question papers and exam practice sets compiled by Sunshine Classes for Class 10 students.',
    h1: 'Previous Year Question Papers (PYQs)',
    summary:
      'Past board exam question papers for understanding recurring question patterns and time management.',
    keywords: 'class 10 previous year papers pdf, cbse pyq'
  },
  {
    slug: 'assignments',
    categoryId: 'ASSIGNMENT',
    materialTypes: ['ASSIGNMENT'],
    label: 'Assignments',
    title: 'Student Practice Assignments | Sunshine Classes',
    description:
      'Download structured practice assignments prepared for school and board exam preparation at Sunshine Classes.',
    h1: 'Practice Assignments',
    summary: 'Structured practice assignments aligned to classroom progression.',
    keywords: 'coaching assignments pdf, class 10 assignments'
  },
  {
    slug: 'lab-manuals',
    categoryId: 'LAB_MANUAL',
    materialTypes: ['LAB_MANUAL'],
    label: 'Lab Manuals',
    title: 'Science Lab Manuals & Practical Guides | Sunshine Classes',
    description:
      'Reference guides and practical lab manuals for CBSE Science experiments and internal assessment preparation.',
    h1: 'Science Lab Manuals',
    summary: 'Practical guides and lab reference material for Science students.',
    keywords: 'cbse science lab manual pdf'
  },
  {
    slug: 'books',
    categoryId: 'PDF',
    materialTypes: ['PDF', 'BOOK'],
    label: 'NCERT Books & PDFs',
    title: 'NCERT Books & Reference PDFs | Sunshine Classes',
    description:
      'Access reference PDFs and NCERT reading resources organized by class and subject at Sunshine Classes.',
    h1: 'NCERT Books & Reference PDFs',
    summary: 'Organized textbook PDFs and core reading material for school learners.',
    keywords: 'ncert books pdf, class 10 textbooks'
  }
];

export const RESOURCE_CATEGORY_ALIAS_TO_CANONICAL: Record<string, string> = {
  'important-questions': 'important-questions',
  'important-question': 'important-questions',
  'importantquestions': 'important-questions',
  'imp-questions': 'important-questions',
  'question-bank': 'important-questions',
  'questionbank': 'important-questions',
  'question-paper': 'important-questions',
  'question-papers': 'important-questions',
  'questionpaper': 'important-questions',
  'sample-paper': 'sample-papers',
  'sample-papers': 'sample-papers',
  'samplepaper': 'sample-papers',
  'practice-papers': 'sample-papers',
  'mock-tests': 'sample-papers',
  'pyq': 'pyqs',
  'pyqs': 'pyqs',
  'board-papers': 'pyqs',
  'previous-year': 'pyqs',
  'formula-sheet': 'formula-sheets',
  'formula-sheets': 'formula-sheets',
  'formula': 'formula-sheets',
  'formulas': 'formula-sheets',
  'worksheet': 'worksheets',
  'worksheets': 'worksheets',
  'homework': 'worksheets',
  'assignment': 'assignments',
  'assignments': 'assignments',
  'syllabus': 'syllabus',
  'blueprint': 'syllabus',
  'lab-manual': 'lab-manuals',
  'lab-manuals': 'lab-manuals',
  'practical': 'lab-manuals',
  'notes': 'notes',
  'note': 'notes',
  'chapter-notes': 'notes',
  'book': 'books',
  'books': 'books',
  'ncert-books': 'books',
  'pdf': 'books'
};

export function mapMaterialTypeToCategorySlug(materialType?: string, category?: string): string {
  const mt = String(materialType || '').trim().toUpperCase();
  const cat = String(category || '').trim().toUpperCase();
  if (mt === 'SAMPLE_PAPER') return 'sample-papers';
  if (mt === 'PYQ') return 'pyqs';
  if (mt === 'FORMULA_SHEET') return 'formula-sheets';
  if (mt === 'WORKSHEET') return 'worksheets';
  if (mt === 'ASSIGNMENT') return 'assignments';
  if (mt === 'SYLLABUS') return 'syllabus';
  if (mt === 'LAB_MANUAL') return 'lab-manuals';
  if (mt === 'QUESTION_BANK' || mt === 'QUESTION_PAPER') return 'important-questions';
  if (mt === 'PDF' || mt === 'BOOK') return 'books';
  if (mt === 'NOTES') return 'notes';
  if (cat === 'QUESTION_PAPER') return 'important-questions';
  if (cat === 'NOTES') return 'notes';
  return 'notes';
}

export function normalizePathname(rawPathname: string): string {
  if (!rawPathname) return '/';
  let clean = rawPathname.split('?')[0].split('#')[0].trim();
  if (!clean.startsWith('/')) clean = `/${clean}`;
  clean = clean.replace(/\/{2,}/g, '/');
  if (clean.length > 1 && clean.endsWith('/')) {
    clean = clean.slice(0, -1);
  }
  return clean.toLowerCase();
}

/**
 * Exact 301 redirect rules consolidating duplicate route aliases.
 */
export const EXACT_REDIRECTS: Record<string, string> = {
  '/admissions': '/enroll',
  '/admissions/apply': '/enroll',
  '/admissions/process': '/enroll',
  '/admissions/scholarships': '/enroll',
  '/admissions/faq': '/enroll',
  '/admissions/fees': '/fees',
  '/study-material': '/resources',
  '/study-materials': '/resources',
  '/resources/study-material': '/resources',
  '/resources/all': '/resources',
  '/resources/chapter-notes': '/resources/notes',
  '/resources/practice-papers': '/resources/sample-papers',
  '/resources/question-bank': '/resources/important-questions',
  '/resources/question-papers': '/resources/important-questions',
  '/resources/questionpaper': '/resources/important-questions',
  '/resources/formula-sheet': '/resources/formula-sheets',
  '/resources/sample-paper': '/resources/sample-papers',
  '/resources/pyq': '/resources/pyqs',
  '/resources/worksheet': '/resources/worksheets',
  '/privacy': '/privacy-policy',
  '/terms-and-conditions': '/terms'
};

export function resolveRedirectTarget(rawPathname: string): string | null {
  const clean = normalizePathname(rawPathname);

  if (EXACT_REDIRECTS[clean]) {
    return EXACT_REDIRECTS[clean];
  }

  // /study-material/<rest> -> /resources/<rest>
  if (clean.startsWith('/study-material/')) {
    const rest = clean.slice('/study-material/'.length);
    const segments = rest.split('/').filter(Boolean);
    if (segments.length === 0) return '/resources';
    const mappedCat = RESOURCE_CATEGORY_ALIAS_TO_CANONICAL[segments[0]] || segments[0];
    if (mappedCat === 'study-material' || mappedCat === 'all') {
      return segments.length > 1 ? `/resources/${segments.slice(1).join('/')}` : '/resources';
    }
    return `/resources/${[mappedCat, ...segments.slice(1)].join('/')}`;
  }

  // Canonicalize resource category aliases (e.g. /resources/chapter-notes/foo -> /resources/notes/foo)
  if (clean.startsWith('/resources/')) {
    const segments = clean.slice('/resources/'.length).split('/').filter(Boolean);
    if (segments.length >= 1) {
      const canonicalCat = RESOURCE_CATEGORY_ALIAS_TO_CANONICAL[segments[0]];
      if (canonicalCat && canonicalCat !== segments[0]) {
        return `/resources/${[canonicalCat, ...segments.slice(1)].join('/')}`;
      }
    }
  }

  // Product / book detail aliases -> /store/:slug
  if (clean.startsWith('/books/') && clean.split('/').length === 3) {
    return `/store/${clean.slice('/books/'.length)}`;
  }
  if (clean.startsWith('/book/') && clean.split('/').length === 3) {
    return `/store/${clean.slice('/book/'.length)}`;
  }
  if (clean.startsWith('/product/') && clean.split('/').length === 3) {
    return `/store/${clean.slice('/product/'.length)}`;
  }
  if (clean.startsWith('/resource/') && clean.split('/').length === 3) {
    return `/store/${clean.slice('/resource/'.length)}`;
  }

  return null;
}

export const NOINDEX_EXACT_PATHS = new Set<string>([
  '/login',
  '/login/student',
  '/login/admin',
  '/student/login',
  '/admin/login',
  '/forgot-password',
  '/student/forgot-password',
  '/admin/forgot-password',
  '/reset-password',
  '/student/reset-password',
  '/admin/reset-password',
  '/student/dashboard',
  '/teacher/dashboard',
  '/receptionist/dashboard',
  '/admin/dashboard',
  '/dashboard',
  '/erp',
  '/error',
  '/500',
  '/success',
  '/payment/success',
  '/fees/success',
  '/payment/failure',
  '/fees/failure',
  '/admissions/success',
  '/enroll/success',
  '/admissions/error',
  '/store/success',
  '/store/order/success',
  '/store/order/failure',
  '/unauthorized',
  '/403',
  '/404'
]);

export const NOINDEX_PREFIXES = [
  '/login/',
  '/admin/',
  '/student/',
  '/teacher/',
  '/receptionist/',
  '/reception/',
  '/dashboard/',
  '/erp/',
  '/verify/',
  '/payment/',
  '/fees/success',
  '/fees/failure',
  '/admissions/success',
  '/admissions/error',
  '/enroll/success',
  '/store/order/',
  '/store/success',
  '/api/',
  '/data_private/'
];

export function isNoindexPath(rawPathname: string): boolean {
  const clean = normalizePathname(rawPathname);
  if (NOINDEX_EXACT_PATHS.has(clean)) return true;
  return NOINDEX_PREFIXES.some((prefix) => clean.startsWith(prefix));
}

export const STATIC_PUBLIC_ROUTES: SeoRouteMeta[] = [
  {
    title: HOMEPAGE_TITLE,
    description: HOMEPAGE_DESCRIPTION,
    keywords:
      'coaching classes in Pihani, tuition classes in Pihani Hardoi, Class 1 to 10 coaching in Pihani, Class 10 CBSE coaching in Pihani, affordable tuition classes in Pihani, Sunshine Classes',
    canonicalPath: '/',
    h1: 'Coaching Classes in Pihani, Hardoi for Classes 1 to 10',
    summary:
      'Sunshine Classes provides offline CBSE and UP Board coaching in Mohalla Mishrana, opposite Subhash Park, Pihani, Hardoi (UP 241406). Monthly fees range from ₹500 to ₹1,200 covering core subjects with regular tests and free NCERT study resources.',
    changefreq: 'daily',
    priority: '1.0',
    breadcrumbs: [{ name: 'Home', path: '/' }],
    links: [
      { label: 'Courses & Fees', href: '/courses' },
      { label: 'Class 10 Coaching', href: '/courses/class-10' },
      { label: 'Enroll Online', href: '/enroll' },
      { label: 'Free Study Resources', href: '/resources' },
      { label: 'Contact Campus', href: '/contact' }
    ]
  },
  {
    title: 'Courses & Fee Structure (Classes 1–10) | Sunshine Classes Pihani',
    description:
      'Explore classroom coaching programs for Classes 1 to 10 at Sunshine Classes, Pihani. Monthly fees: Classes 1–4 ₹500, Classes 5–8 ₹700, Class 9 ₹1,000, Class 10 ₹1,200.',
    keywords:
      'Classes 1 to 10 coaching Pihani, tuition fees Pihani Hardoi, CBSE UP Board courses, Class 10 Maths Science tuition Hardoi',
    canonicalPath: '/courses',
    h1: 'Classes 1 to 10 Coaching Courses & Monthly Fees',
    summary:
      'Structured offline tuition batches for CBSE and UP Board students in Pihani, Hardoi. Classes 1–4: ₹500/month, Classes 5–8: ₹700/month, Class 9: ₹1,000/month, Class 10: ₹1,200/month.',
    changefreq: 'weekly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Courses', path: '/courses' }
    ],
    links: UNIVERSAL_COURSES.map((c) => ({ label: c.className, href: `/courses/${c.slug}` }))
  },
  {
    title: 'Admissions & Online Enrollment 2026–27 | Sunshine Classes Pihani',
    description:
      'Apply online for Classes 1 to 10 coaching batches at Sunshine Classes, Pihani, Hardoi. Request a free demo class or reserve your seat for the 2026–27 academic session.',
    keywords:
      'admission Sunshine Classes Pihani, coaching enrollment Hardoi, free demo class Pihani, Class 10 admission',
    canonicalPath: '/enroll',
    h1: 'Admissions & Online Enrollment (2026–27)',
    summary:
      'Reserve a seat for offline coaching batches for Classes 1 to 10 at Mohalla Mishrana, opposite Subhash Park, Pihani, Hardoi.',
    changefreq: 'monthly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Enroll', path: '/enroll' }
    ]
  },
  {
    title: 'Fee Structure & Payment Guide | Sunshine Classes Pihani, Hardoi',
    description:
      'View transparent monthly coaching fees at Sunshine Classes, Pihani: Classes 1–4 ₹500/mo, Classes 5–8 ₹700/mo, Class 9 ₹1,000/mo, and Class 10 ₹1,200/mo covering core subjects.',
    keywords:
      'tuition fee structure Pihani, affordable coaching fees Hardoi, Class 10 coaching fees Pihani',
    canonicalPath: '/fees',
    h1: 'Tuition Fee Structure & Payment Portal',
    summary:
      'Transparent monthly fees for Classes 1 to 10 with no separate subject-wise charges at Sunshine Classes, Pihani.',
    changefreq: 'monthly',
    priority: '0.8',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Fees', path: '/fees' }
    ]
  },
  {
    title: 'Free Study Material, Notes & Sample Papers | Sunshine Classes',
    description:
      'Download free CBSE & UP Board study resources including chapter-wise revision notes, sample papers, important questions, formula sheets, and worksheets for Classes 6 to 10.',
    keywords:
      'free study material class 10, ncert revision notes pdf, cbse sample papers, important questions class 10',
    canonicalPath: '/resources',
    h1: 'Free Study Material & Board Exam Resources',
    summary:
      'Browse free chapter-wise notes, sample question papers, important questions, formula sheets, and worksheets curated by Sunshine Classes.',
    changefreq: 'weekly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Study Resources', path: '/resources' }
    ],
    links: RESOURCE_CATEGORY_SEO.filter((c) =>
      ['notes', 'sample-papers', 'important-questions', 'formula-sheets', 'worksheets', 'syllabus'].includes(c.slug)
    ).map((c) => ({ label: c.label, href: `/resources/${c.slug}` }))
  },
  {
    title: 'About Sunshine Classes | Coaching Institute in Pihani, Hardoi',
    description:
      'Learn about Sunshine Classes in Mohalla Mishrana, opposite Subhash Park, Pihani, Hardoi. Focused offline coaching for Classes 1 to 10 serving CBSE and UP Board students.',
    keywords: 'about Sunshine Classes, coaching institute Pihani, tuition center Hardoi district',
    canonicalPath: '/about',
    h1: 'About Sunshine Classes, Pihani',
    summary:
      'Dedicated offline coaching center in Pihani, Hardoi guiding students from Classes 1 to 10 with conceptual teaching and weekly assessments.',
    changefreq: 'monthly',
    priority: '0.8',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'About', path: '/about' }
    ]
  },
  {
    title: 'Faculty & Mentors | Sunshine Classes Pihani, Hardoi',
    description:
      'Meet the teaching faculty at Sunshine Classes, Pihani, Hardoi providing guided offline coaching for Classes 1 to 10 in core academic subjects.',
    keywords: 'Sunshine Classes teachers, faculty Pihani coaching, Maths Science teacher Pihani',
    canonicalPath: '/faculty',
    h1: 'Faculty & Academic Mentors',
    summary: 'Dedicated instruction for Classes 1 to 10 at Sunshine Classes, Pihani, Hardoi.',
    changefreq: 'monthly',
    priority: '0.7',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Faculty', path: '/faculty' }
    ]
  },
  {
    title: 'Student Results & Achievements | Sunshine Classes Pihani',
    description:
      'Explore student academic progress, board exam highlights, and parent feedback from Sunshine Classes in Pihani, Hardoi.',
    keywords: 'Sunshine Classes results, Class 10 board results Pihani Hardoi',
    canonicalPath: '/results',
    h1: 'Student Results & Academic Highlights',
    summary: 'Board preparation progress and student milestones at Sunshine Classes, Pihani.',
    changefreq: 'weekly',
    priority: '0.8',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Results', path: '/results' }
    ]
  },
  {
    title: 'Classroom & Campus Gallery | Sunshine Classes Pihani',
    description:
      'View classroom learning moments, study halls, and campus activities at Sunshine Classes, opposite Subhash Park, Pihani, Hardoi.',
    keywords: 'Sunshine Classes gallery, classroom photos Pihani Hardoi',
    canonicalPath: '/gallery',
    h1: 'Classroom & Campus Gallery',
    summary: 'Photos from classrooms and campus activities at Sunshine Classes, Pihani.',
    changefreq: 'monthly',
    priority: '0.6',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Gallery', path: '/gallery' }
    ]
  },
  {
    title: 'Contact Sunshine Classes | Address & Phone in Pihani, Hardoi',
    description:
      'Contact Sunshine Classes at Mohalla Mishrana, opposite Subhash Park, Pihani, Hardoi, UP 241406. Call 8707738284 or WhatsApp 9161586254 for admissions and batch timings.',
    keywords:
      'contact Sunshine Classes Pihani, coaching phone number Pihani, Subhash Park Pihani tuition address',
    canonicalPath: '/contact',
    h1: 'Contact Sunshine Classes, Pihani',
    summary:
      'Visit Mohalla Mishrana, opposite Subhash Park, Pihani, Hardoi, UP 241406. Call +91-8707738284 or WhatsApp +91-9161586254.',
    changefreq: 'monthly',
    priority: '0.8',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Contact', path: '/contact' }
    ]
  },
  {
    title: 'Sunshine Store | Recommended Books & Study Essentials in Pihani',
    description:
      'Browse recommended NCERT reference books, practice sample papers, notebooks, and student stationery curated by Sunshine Classes, Pihani.',
    keywords: 'Sunshine Store, NCERT books Pihani, study books Hardoi, student stationery',
    canonicalPath: '/store',
    h1: 'Sunshine Store — Books & Student Essentials',
    summary:
      'Recommended textbooks, practice papers, registers, and study essentials for Classes 1 to 10 students.',
    changefreq: 'weekly',
    priority: '0.7',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Store', path: '/store' }
    ]
  },
  {
    title: 'Privacy Policy | Sunshine Classes Pihani, Hardoi',
    description:
      'Privacy policy detailing how Sunshine Classes protects student, parent, and website visitor information.',
    keywords: 'privacy policy Sunshine Classes',
    canonicalPath: '/privacy-policy',
    h1: 'Privacy Policy',
    summary: 'How Sunshine Classes handles student, parent, and inquiry information.',
    changefreq: 'yearly',
    priority: '0.3',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Privacy Policy', path: '/privacy-policy' }
    ]
  },
  {
    title: 'Terms of Admission | Sunshine Classes Pihani, Hardoi',
    description:
      'Official terms of admission, attendance policies, and fee guidelines for students enrolled at Sunshine Classes, Pihani, Hardoi.',
    keywords: 'terms of admission Sunshine Classes',
    canonicalPath: '/terms',
    h1: 'Terms of Admission',
    summary: 'Institute admission guidelines, attendance rules, and monthly fee terms.',
    changefreq: 'yearly',
    priority: '0.3',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Terms of Admission', path: '/terms' }
    ]
  }
];

const STATIC_ROUTE_MAP = new Map<string, SeoRouteMeta>(
  STATIC_PUBLIC_ROUTES.map((route) => [route.canonicalPath, route])
);

export const KNOWN_STORE_CATEGORY_SLUGS = new Set<string>([
  'books',
  'study-material',
  'practice-papers',
  'notebooks',
  'stationery',
  'geometry-instruments',
  'student-essentials',
  'digital-resources',
  'essentials'
]);

/**
 * Resolve metadata for any client route (shared by React SEOHead and Express server).
 */
export function resolveSeoMeta(rawPathname: string): SeoRouteMeta {
  const clean = normalizePathname(rawPathname);

  if (isNoindexPath(clean)) {
    const isLogin = clean.includes('login') || clean.includes('password');
    const isVerify = clean.startsWith('/verify/');
    const title = isLogin
      ? 'Portal Login | Sunshine Classes'
      : isVerify
        ? 'Receipt Verification | Sunshine Classes'
        : clean === '/404'
          ? 'Page Not Found (404) | Sunshine Classes'
          : 'Sunshine Classes Portal';
    return {
      title,
      description: 'Private portal or status page for Sunshine Classes.',
      keywords: 'Sunshine Classes',
      canonicalPath: clean,
      h1: isLogin ? 'Sunshine Classes Portal Login' : isVerify ? 'Receipt Verification' : 'Sunshine Classes',
      summary: 'Please sign in with your authorized credentials to continue.',
      noindex: true,
      statusCode: clean === '/404' ? 404 : 200
    };
  }

  // Exact static public routes
  const exact = STATIC_ROUTE_MAP.get(clean);
  if (exact) return exact;

  // /books alias view -> canonical /store
  if (clean === '/books') {
    const storeMeta = STATIC_ROUTE_MAP.get('/store')!;
    return {
      ...storeMeta,
      title: 'Books & Textbooks | Sunshine Store Pihani',
      canonicalPath: '/store'
    };
  }

  // /courses/class-<n>
  if (clean.startsWith('/courses/')) {
    const slug = clean.slice('/courses/'.length).split('/')[0];
    const course = getCourseBySlug(slug);
    if (course) {
      return {
        title: course.metaTitle,
        description: course.metaDescription,
        keywords: `${course.className} coaching in Pihani, ${course.className} tuition Hardoi, ${course.badge}, Sunshine Classes`,
        canonicalPath: `/courses/${course.slug}`,
        h1: `${course.className} Coaching in Pihani, Hardoi`,
        summary: `${course.shortDescription} Monthly fee: ${course.monthlyFeeFormatted}/month (${course.board}).`,
        changefreq: 'monthly',
        priority: course.classNumber >= 9 ? '0.9' : '0.8',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Courses', path: '/courses' },
          { name: course.className, path: `/courses/${course.slug}` }
        ],
        links: [
          { label: 'Enroll in ' + course.className, href: '/enroll' },
          { label: 'All Courses', href: '/courses' },
          { label: 'Study Resources', href: '/resources' }
        ]
      };
    }
  }

  // /resources/<category>
  if (clean.startsWith('/resources/')) {
    const segments = clean.slice('/resources/'.length).split('/').filter(Boolean);
    const catSlug = RESOURCE_CATEGORY_ALIAS_TO_CANONICAL[segments[0]] || segments[0];
    const catDef = RESOURCE_CATEGORY_SEO.find((c) => c.slug === catSlug);
    if (catDef && segments.length === 1) {
      return {
        title: catDef.title,
        description: catDef.description,
        keywords: catDef.keywords,
        canonicalPath: `/resources/${catDef.slug}`,
        h1: catDef.h1,
        summary: catDef.summary,
        changefreq: 'weekly',
        priority: '0.8',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Study Resources', path: '/resources' },
          { name: catDef.label, path: `/resources/${catDef.slug}` }
        ]
      };
    }

    if (catDef && segments.length >= 2) {
      const prettyDoc = segments[1]
        .replace(/-/g, ' ')
        .replace(/\b\w/g, (ch) => ch.toUpperCase());
      return {
        title: `${prettyDoc} | Sunshine Classes`,
        description: `Access ${prettyDoc} (${catDef.label}) for CBSE & UP Board preparation from Sunshine Classes, Pihani, Hardoi.`,
        keywords: `${prettyDoc}, ${catDef.keywords}`,
        canonicalPath: `/resources/${catDef.slug}/${segments[1]}`,
        h1: prettyDoc,
        summary: `${catDef.label} study resource on Sunshine Classes.`,
        changefreq: 'monthly',
        priority: '0.7',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Study Resources', path: '/resources' },
          { name: catDef.label, path: `/resources/${catDef.slug}` },
          { name: prettyDoc, path: `/resources/${catDef.slug}/${segments[1]}` }
        ]
      };
    }
  }

  // /store/<slug>
  if (clean.startsWith('/store/')) {
    const slug = clean.slice('/store/'.length).split('/')[0];
    const prettySlug = slug
      .replace(/-/g, ' ')
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
    if (KNOWN_STORE_CATEGORY_SLUGS.has(slug)) {
      return {
        title: `${prettySlug} | Sunshine Store Pihani`,
        description: `Browse ${prettySlug.toLowerCase()} recommended by Sunshine Classes for Classes 1 to 10 students.`,
        keywords: `${prettySlug}, Sunshine Store Pihani, student essentials`,
        canonicalPath: `/store/${slug}`,
        h1: `${prettySlug} — Sunshine Store`,
        summary: `Curated ${prettySlug.toLowerCase()} available through Sunshine Store.`,
        changefreq: 'weekly',
        priority: '0.6',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Store', path: '/store' },
          { name: prettySlug, path: `/store/${slug}` }
        ]
      };
    }
    return {
      title: `${prettySlug} | Sunshine Store`,
      description: `View details for ${prettySlug} on Sunshine Store, Pihani, Hardoi.`,
      keywords: `${prettySlug}, Sunshine Store, NCERT books Hardoi`,
      canonicalPath: `/store/${slug}`,
      h1: prettySlug,
      summary: `Recommended educational product listed on Sunshine Store.`,
      changefreq: 'monthly',
      priority: '0.6',
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'Store', path: '/store' },
        { name: prettySlug, path: `/store/${slug}` }
      ]
    };
  }

  // Unknown route -> 404 noindex
  return {
    title: 'Page Not Found (404) | Sunshine Classes',
    description:
      'The requested page could not be found. Browse Classes 1–10 coaching courses, free study resources, or contact Sunshine Classes in Pihani, Hardoi.',
    keywords: '404, Sunshine Classes Pihani',
    canonicalPath: '/404',
    h1: 'Page Not Found',
    summary: 'The page you requested does not exist or has been moved.',
    noindex: true,
    statusCode: 404,
    links: [
      { label: 'Homepage', href: '/' },
      { label: 'Courses & Fees', href: '/courses' },
      { label: 'Study Resources', href: '/resources' },
      { label: 'Contact Us', href: '/contact' }
    ]
  };
}

/**
 * Safely escape HTML text and attribute content.
 */
export function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Safely serialize JSON-LD so script tags cannot be closed early.
 */
export function safeJsonLdStringify(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
