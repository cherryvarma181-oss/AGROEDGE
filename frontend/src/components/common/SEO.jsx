import React from 'react';
import { Helmet } from 'react-helmet-async';

const SITE_NAME = 'Vaman';
const SITE_URL = 'https://vamancropscience.com';
const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.jpg`;

// ─── Master Keyword Bank ───────────────────────────────────────────────
// Covers: Brand · Agriculture · Agro · Buying · Bidding · Auction · Prices ·
//         Weather · Direct Buying · Logistics · Hindi transliterations
const MASTER_KEYWORDS = [
    // Brand
    'vaman', 'vaman agriculture', 'vaman crop science', 'vaman marketplace',
    'vaman app', 'vaman platform', 'vaman crops', 'vaman agri', 'vaman website',
    'vamancropscience', 'vaman crop management',

    // Core Agriculture
    'agriculture', 'agro', 'agri', 'farming', 'smart agriculture', 'agriculture india',
    'indian agriculture', 'agriculture technology', 'agritech', 'agri tech india',
    'modern farming', 'precision agriculture', 'sustainable agriculture',
    'organic farming', 'digital agriculture', 'agriculture platform',
    'agriculture marketplace', 'agriculture marketplace india',

    // Crops & Produce
    'crop management', 'crop trading', 'crop marketplace', 'fresh produce',
    'wholesale crops', 'grains', 'wheat', 'rice', 'pulses', 'vegetables',
    'fruits', 'spices', 'oilseeds', 'basmati rice', 'organic crops',

    // Buying Intent
    'buy crops online', 'buy crops online india', 'buy wholesale crops',
    'buy farm produce', 'buy agricultural products online', 'buy grains online',
    'buy wheat online', 'buy rice online', 'wholesale farming products',
    'bulk crop purchase', 'direct farm purchase', 'farm products online',

    // Selling Intent
    'sell crops online', 'sell crops online india', 'sell farm produce',
    'sell agricultural products', 'sell grains online', 'farmer sell crops',

    // Direct Buying / No Middleman
    'direct buying', 'direct farm buying', 'farm to table', 'farmer to buyer',
    'no middleman agriculture', 'direct from farmer', 'farm gate price',
    'eliminate middleman farming', 'direct crop purchase',

    // Bidding & Auction
    'crop auction', 'crop bidding', 'agriculture auction', 'mandi bidding',
    'live auction crops', 'sealed bid agriculture', 'grain auction',
    'crop auction platform', 'online crop auction india', 'auction marketplace',
    'bidding platform agriculture', 'live bidding crops',

    // Prices & Mandi
    'crop prices', 'crop prices today', 'mandi prices', 'mandi prices today',
    'mandi bhav', 'wheat price today', 'rice price today', 'live mandi rates',
    'agriculture commodity prices', 'crop rate today', 'grain prices india',
    'wholesale crop prices', 'market price crops',

    // Weather
    'weather forecast farming', 'agriculture weather', 'crop weather forecast',
    'weather for farmers', 'weather based farming', 'kisan weather',
    'farm weather prediction', 'agriculture weather india',

    // Logistics
    'farm logistics', 'crop transport', 'agriculture delivery',
    'farm to market logistics', 'crop transportation india', 'agri logistics',

    // Trust & Finance
    'agriculture credit', 'farm credit india', 'buy now pay later agriculture',
    'farmer trust score', 'verified farmer platform', 'secure crop trading',

    // Hindi Transliterations (huge search volume in India)
    'kisan', 'krishi', 'fasal', 'mandi', 'kisan app', 'krishi bazaar',
    'fasal bechna', 'kisan marketplace', 'krishi technology',
    'mandi rate aaj', 'fasal ka bhav',

    // Long-tail & Best Queries
    'best agro services', 'best agro platforms', 'best agriculture platform',
    'best agriculture services in india', 'top agro services', 'best agro company',
    'best agriculture marketplace for farmers', 'how to sell crops online in india',
    'best platform to buy crops', 'online agriculture platform india',
    'smart farming platform india', 'crop management system online',
].join(', ');

// ─── Default JSON-LD Schemas ───────────────────────────────────────────

const organizationSchema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Vaman Crop Science',
    alternateName: ['Vaman', 'VAMAN', 'Vaman Agriculture', 'Vaman Agri'],
    url: SITE_URL,
    logo: `${SITE_URL}/vaman-favicon1.png`,
    description: 'Vaman is India\'s best agro platform and agriculture marketplace connecting farmers, buyers, sellers, and transporters for crop trading, auctions, and best agro services.',
    foundingDate: '2024',
    areaServed: {
        '@type': 'Country',
        name: 'India',
    },
    contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer service',
        availableLanguage: ['English', 'Hindi'],
    },
    sameAs: [
        // Add social profiles when available
    ],
};

const websiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Vaman Crop Science',
    alternateName: 'VAMAN',
    url: SITE_URL,
    description: 'AI-powered agriculture marketplace for crop trading, live auctions, mandi prices, weather forecasts, and farm logistics in India.',
    potentialAction: {
        '@type': 'SearchAction',
        target: {
            '@type': 'EntryPoint',
            urlTemplate: `${SITE_URL}/marketplace?q={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
    },
};

const webApplicationSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Vaman – Smart Agriculture Platform',
    url: SITE_URL,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    description: 'Buy, sell, and auction crops online. Live mandi prices, AI price forecasts, weather intelligence, smart logistics, and BNPL credit — all in one agriculture platform.',
    offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'INR',
        description: 'Free to join for farmers, buyers, and transporters',
    },
    featureList: [
        'Real-time crop marketplace',
        'Live mandi price tracking',
        'Crop auctions (open & sealed bid)',
        'AI price forecasting',
        'Weather-based farming intelligence',
        'Smart logistics with GPS tracking',
        'Trust scoring and KYC verification',
        'Buy Now Pay Later (BNPL) credit',
        'Direct farmer-to-buyer trading',
        'Secure escrow payments',
    ],
};

const SEO = ({
    title,
    description,
    keywords,
    type = 'website',
    url,
    image,
    schema,
    noindex = false,
    breadcrumbs,
    faqItems,
}) => {
    const fullTitle = title
        ? `${title} | ${SITE_NAME}`
        : `${SITE_NAME} – India's #1 AI Agriculture Marketplace | Buy, Sell & Auction Crops Online`;

    const defaultDescription =
        'Vaman Crop Science is India\'s leading AI-powered agriculture marketplace. Buy & sell crops online, join live mandi auctions, track crop prices, get weather forecasts, and access farm credit. Connecting farmers, buyers & transporters — no middleman.';

    const finalDescription = description || defaultDescription;
    const finalKeywords = keywords ? `${keywords}, ${MASTER_KEYWORDS}` : MASTER_KEYWORDS;
    const currentUrl = url || (typeof window !== 'undefined' ? window.location.href : SITE_URL);
    const finalImage = image || DEFAULT_OG_IMAGE;

    // Build breadcrumb schema if provided
    const breadcrumbSchema = breadcrumbs
        ? {
              '@context': 'https://schema.org',
              '@type': 'BreadcrumbList',
              itemListElement: breadcrumbs.map((crumb, idx) => ({
                  '@type': 'ListItem',
                  position: idx + 1,
                  name: crumb.name,
                  item: crumb.url,
              })),
          }
        : null;

    // Build FAQ schema if provided
    const faqSchema = faqItems?.length
        ? {
              '@context': 'https://schema.org',
              '@type': 'FAQPage',
              mainEntity: faqItems.map((item) => ({
                  '@type': 'Question',
                  name: item.question,
                  acceptedAnswer: {
                      '@type': 'Answer',
                      text: item.answer,
                  },
              })),
          }
        : null;

    return (
        <Helmet>
            {/* ─── Primary Meta ─────────────────────────────────────── */}
            <title>{fullTitle}</title>
            <meta name="description" content={finalDescription} />
            <meta name="keywords" content={finalKeywords} />
            <meta name="author" content="Vaman Crop Science" />
            <meta name="publisher" content="Vaman Crop Science" />
            <meta name="application-name" content="Vaman" />

            {/* ─── Robots ───────────────────────────────────────────── */}
            {noindex ? (
                <meta name="robots" content="noindex, nofollow" />
            ) : (
                <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
            )}

            {/* ─── Geo Targeting (India) ────────────────────────────── */}
            <meta name="geo.region" content="IN" />
            <meta name="geo.placename" content="India" />
            <meta name="content-language" content="en-IN" />
            <meta httpEquiv="content-language" content="en-IN" />

            {/* ─── Hreflang ─────────────────────────────────────────── */}
            <link rel="alternate" hrefLang="en-in" href={currentUrl} />
            <link rel="alternate" hrefLang="x-default" href={currentUrl} />

            {/* ─── Mobile App Meta ──────────────────────────────────── */}
            <meta name="mobile-web-app-capable" content="yes" />
            <meta name="apple-mobile-web-app-capable" content="yes" />
            <meta name="apple-mobile-web-app-title" content="Vaman" />

            {/* ─── Open Graph ───────────────────────────────────────── */}
            <meta property="og:title" content={fullTitle} />
            <meta property="og:description" content={finalDescription} />
            <meta property="og:type" content={type} />
            <meta property="og:url" content={currentUrl} />
            <meta property="og:image" content={finalImage} />
            <meta property="og:image:width" content="1200" />
            <meta property="og:image:height" content="630" />
            <meta property="og:image:alt" content="Vaman – India's AI-Powered Agriculture Marketplace" />
            <meta property="og:site_name" content="Vaman Crop Science" />
            <meta property="og:locale" content="en_IN" />

            {/* ─── Twitter Card ─────────────────────────────────────── */}
            <meta name="twitter:card" content="summary_large_image" />
            <meta name="twitter:title" content={fullTitle} />
            <meta name="twitter:description" content={finalDescription} />
            <meta name="twitter:image" content={finalImage} />
            <meta name="twitter:image:alt" content="Vaman – India's AI-Powered Agriculture Marketplace" />

            {/* ─── Canonical ────────────────────────────────────────── */}
            <link rel="canonical" href={currentUrl} />

            {/* ─── JSON-LD: Organization (always) ───────────────────── */}
            <script type="application/ld+json">
                {JSON.stringify(organizationSchema)}
            </script>

            {/* ─── JSON-LD: WebSite + SearchAction (always) ─────────── */}
            <script type="application/ld+json">
                {JSON.stringify(websiteSchema)}
            </script>

            {/* ─── JSON-LD: WebApplication (always) ─────────────────── */}
            <script type="application/ld+json">
                {JSON.stringify(webApplicationSchema)}
            </script>

            {/* ─── JSON-LD: Breadcrumbs (if provided) ───────────────── */}
            {breadcrumbSchema && (
                <script type="application/ld+json">
                    {JSON.stringify(breadcrumbSchema)}
                </script>
            )}

            {/* ─── JSON-LD: FAQ (if provided) ───────────────────────── */}
            {faqSchema && (
                <script type="application/ld+json">
                    {JSON.stringify(faqSchema)}
                </script>
            )}

            {/* ─── JSON-LD: Custom Schema (if provided) ─────────────── */}
            {schema && (
                <script type="application/ld+json">
                    {JSON.stringify(schema)}
                </script>
            )}
        </Helmet>
    );
};

export default SEO;
