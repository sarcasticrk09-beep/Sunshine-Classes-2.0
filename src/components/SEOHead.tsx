import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  CANONICAL_SITE_URL,
  DEFAULT_OG_IMAGE_PATH,
  resolveSeoMeta
} from '../shared/seoRoutes';

// Type definitions for Analytics events
interface TrackEventParams {
  event: string;
  category?: string;
  action?: string;
  label?: string;
  value?: number;
}

// Global window extensions for GA and GTM
declare global {
  interface Window {
    dataLayer: any[];
    gtag?: (...args: any[]) => void;
  }
}

// Global utility for event tracking
export const trackEvent = ({ event, category, action, label, value }: TrackEventParams) => {
  // Track to Google Analytics 4
  if (window.gtag) {
    window.gtag('event', event, {
      event_category: category,
      event_action: action,
      event_label: label,
      value: value,
    });
  }

  // Push to Google Tag Manager Data Layer
  if (window.dataLayer) {
    window.dataLayer.push({
      event,
      eventCategory: category,
      eventAction: action,
      eventLabel: label,
      eventValue: value,
    });
  }
};

// Tracking helper for CTA button clicks
export const trackCTAClick = (id: string, text: string) => {
  trackEvent({
    event: 'cta_click',
    category: 'Engagement',
    action: 'Click CTA',
    label: `${text} (ID: ${id})`
  });
};

// Tracking helper for Contact actions (WhatsApp, Phone)
export const trackContactClick = (type: 'whatsapp' | 'phone' | 'email', value: string) => {
  trackEvent({
    event: 'contact_click',
    category: 'Lead Generation',
    action: `Click ${type}`,
    label: value
  });
};

// Tracking helper for Admission submission
export const trackAdmissionSubmit = (studentName: string, className: string) => {
  trackEvent({
    event: 'admission_submit',
    category: 'Lead Generation',
    action: 'Submit Admission Form',
    label: `${className} - ${studentName}`
  });
};

export interface SEOHeadProps {
  title?: string;
  description?: string;
  keywords?: string;
  noindex?: boolean;
  canonicalPath?: string;
}

export function SEOHead({ title, description, keywords, noindex, canonicalPath }: SEOHeadProps = {}) {
  const location = useLocation();
  const baseConfig = resolveSeoMeta(location.pathname);

  const effectiveTitle = title || baseConfig.title;
  const effectiveDescription = description || baseConfig.description;
  const effectiveKeywords = keywords || baseConfig.keywords;
  const effectiveNoindex = noindex ?? Boolean(baseConfig.noindex);
  const effectiveCanonicalPath = canonicalPath || baseConfig.canonicalPath || '/';

  const envSiteUrl = ((import.meta as any).env?.VITE_SITE_URL || '').trim().replace(/\/$/, '');
  const siteUrl = envSiteUrl || (window.location.hostname.includes('sunshineclasses.net') ? CANONICAL_SITE_URL : window.location.origin);
  const canonicalUrl = `${siteUrl}${effectiveCanonicalPath === '/' ? '/' : effectiveCanonicalPath}`;
  const ogImageUrl = `${siteUrl}${DEFAULT_OG_IMAGE_PATH}`;

  useEffect(() => {
    // 1. Dynamic document title
    document.title = effectiveTitle;

    // 2. Helper to set/update meta tags cleanly without creating duplicates
    const updateOrCreateMeta = (nameAttr: 'name' | 'property', valueAttr: string, content: string) => {
      const selector = `meta[${nameAttr}="${valueAttr}"]`;
      const existing = document.querySelectorAll(selector);
      let element = existing[0] as HTMLMetaElement | undefined;
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(nameAttr, valueAttr);
        document.head.appendChild(element);
      } else if (existing.length > 1) {
        for (let i = 1; i < existing.length; i++) {
          existing[i].remove();
        }
      }
      element.setAttribute('content', content);
    };

    const robotsValue = effectiveNoindex
      ? 'noindex, nofollow'
      : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

    // Update standard SEO meta tags
    updateOrCreateMeta('name', 'description', effectiveDescription);
    updateOrCreateMeta('name', 'keywords', effectiveKeywords);
    updateOrCreateMeta('name', 'robots', robotsValue);
    updateOrCreateMeta('name', 'googlebot', robotsValue);
    updateOrCreateMeta('name', 'author', 'Sunshine Classes');

    // Update Open Graph (OG) social sharing tags
    updateOrCreateMeta('property', 'og:title', effectiveTitle);
    updateOrCreateMeta('property', 'og:description', effectiveDescription);
    updateOrCreateMeta('property', 'og:type', 'website');
    updateOrCreateMeta('property', 'og:url', canonicalUrl);
    updateOrCreateMeta('property', 'og:site_name', 'Sunshine Classes');
    updateOrCreateMeta('property', 'og:image', ogImageUrl);
    updateOrCreateMeta('property', 'og:locale', 'en_IN');

    // Update Twitter Cards social sharing tags
    updateOrCreateMeta('name', 'twitter:card', 'summary_large_image');
    updateOrCreateMeta('name', 'twitter:title', effectiveTitle);
    updateOrCreateMeta('name', 'twitter:description', effectiveDescription);
    updateOrCreateMeta('name', 'twitter:image', ogImageUrl);

    // Mobile / Browser tags
    updateOrCreateMeta('name', 'apple-mobile-web-app-capable', 'yes');
    updateOrCreateMeta('name', 'apple-mobile-web-app-status-bar-style', 'black-translucent');
    updateOrCreateMeta('name', 'theme-color', '#f59e0b');

    // 3. Dynamic Canonical Link Tag (deduplicated)
    const canonicalTags = document.querySelectorAll('link[rel="canonical"]');
    let canonicalLink = canonicalTags[0] as HTMLLinkElement | undefined;
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    } else if (canonicalTags.length > 1) {
      for (let i = 1; i < canonicalTags.length; i++) {
        canonicalTags[i].remove();
      }
    }
    canonicalLink.setAttribute('href', canonicalUrl);

    // Remove SSR breadcrumb script once React manages structured data dynamically
    const ssrBreadcrumb = document.getElementById('seo-breadcrumbs-ssr');
    if (ssrBreadcrumb) ssrBreadcrumb.remove();

    // 4. Inject Dynamic Structured Data (JSON-LD) for indexable public pages
    const injectJSONLD = (id: string, schema: object) => {
      let script = document.getElementById(id);
      if (!script) {
        script = document.createElement('script');
        script.setAttribute('id', id);
        script.setAttribute('type', 'application/ld+json');
        document.head.appendChild(script);
      }
      script.textContent = JSON.stringify(schema);
    };

    if (!effectiveNoindex) {
      const crumbs = (baseConfig.breadcrumbs && baseConfig.breadcrumbs.length > 0
        ? baseConfig.breadcrumbs
        : [{ name: 'Home', path: '/' }]
      ).map((crumb, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: crumb.name,
        item: `${siteUrl}${crumb.path === '/' ? '/' : crumb.path}`
      }));

      injectJSONLD('seo-breadcrumbs-jsonld', {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: crumbs
      });

      injectJSONLD('seo-webpage-jsonld', {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        '@id': `${canonicalUrl}#webpage`,
        url: canonicalUrl,
        name: effectiveTitle,
        description: effectiveDescription
      });
    } else {
      document.getElementById('seo-breadcrumbs-jsonld')?.remove();
      document.getElementById('seo-webpage-jsonld')?.remove();
    }

    // 5. Google Analytics 4 & Tag Manager Preloader Integration
    const gaMeasurementId = (import.meta as any).env?.VITE_GA_MEASUREMENT_ID || '';
    const gtmId = (import.meta as any).env?.VITE_GTM_ID || '';

    if (gaMeasurementId && !document.getElementById('ga-script-lib')) {
      const script1 = document.createElement('script');
      script1.id = 'ga-script-lib';
      script1.async = true;
      script1.src = `https://www.googletagmanager.com/gtag/js?id=${gaMeasurementId}`;
      document.head.appendChild(script1);

      const script2 = document.createElement('script');
      script2.id = 'ga-script-init';
      script2.innerHTML = `
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        gtag('js', new Date());
        gtag('config', '${gaMeasurementId}', { 'page_path': '${location.pathname}' });
      `;
      document.head.appendChild(script2);
    } else if (window.gtag && gaMeasurementId) {
      window.gtag('config', gaMeasurementId, { 'page_path': location.pathname });
    }

    if (gtmId && !document.getElementById('gtm-script')) {
      const script = document.createElement('script');
      script.id = 'gtm-script';
      script.innerHTML = `
        (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
        new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
        j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
        'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
        })(window,document,'script','dataLayer','${gtmId}');
      `;
      document.head.appendChild(script);
    }

    trackEvent({
      event: 'page_view',
      category: 'Navigation',
      action: 'View Page',
      label: location.pathname
    });
  }, [
    location.pathname,
    effectiveTitle,
    effectiveDescription,
    effectiveKeywords,
    effectiveNoindex,
    canonicalUrl,
    ogImageUrl,
    siteUrl,
    baseConfig.breadcrumbs
  ]);

  return null;
}
