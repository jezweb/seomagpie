/**
 * PageSpeed Insights API handler
 */

/**
 * Analyze URL with PageSpeed Insights
 * GET /api/pagespeed?url=...&strategy=mobile|desktop
 */
export async function analyze(request, env) {
  try {
    const url = request.query.url;
    const strategy = request.query.strategy || 'mobile';

    if (!url) {
      return jsonResponse({ error: 'URL is required' }, 400);
    }

    // Check cache first
    const cacheKey = `pagespeed:${strategy}:${url}`;
    const cached = await env.CACHE?.get(cacheKey);

    if (cached) {
      return jsonResponse(JSON.parse(cached));
    }

    // Call PageSpeed API
    const apiKey = env.PAGESPEED_API_KEY || '';
    const apiUrl = new URL('https://www.googleapis.com/pagespeedonline/v5/runPagespeed');
    apiUrl.searchParams.set('url', url);
    apiUrl.searchParams.set('strategy', strategy);
    apiUrl.searchParams.set('category', 'performance');
    apiUrl.searchParams.set('category', 'accessibility');
    apiUrl.searchParams.set('category', 'best-practices');
    apiUrl.searchParams.set('category', 'seo');

    if (apiKey) {
      apiUrl.searchParams.set('key', apiKey);
    }

    const response = await fetch(apiUrl.toString());

    if (!response.ok) {
      const error = await response.text();
      console.error('PageSpeed API error:', error);
      return jsonResponse({ error: 'PageSpeed API failed' }, 502);
    }

    const data = await response.json();
    const result = formatPageSpeedResult(data);

    // Cache for 1 hour
    if (env.CACHE) {
      await env.CACHE.put(cacheKey, JSON.stringify(result), { expirationTtl: 3600 });
    }

    return jsonResponse(result);

  } catch (error) {
    console.error('PageSpeed error:', error);
    return jsonResponse({ error: 'Failed to analyze page' }, 500);
  }
}

/**
 * Format PageSpeed API response
 */
function formatPageSpeedResult(data) {
  const lighthouse = data.lighthouseResult;
  const audits = lighthouse?.audits || {};
  const categories = lighthouse?.categories || {};

  return {
    url: data.id,
    fetchTime: data.analysisUTCTimestamp,
    strategy: lighthouse?.configSettings?.emulatedFormFactor || 'unknown',

    // Category scores (0-100)
    scores: {
      performance: Math.round((categories.performance?.score || 0) * 100),
      accessibility: Math.round((categories.accessibility?.score || 0) * 100),
      bestPractices: Math.round((categories['best-practices']?.score || 0) * 100),
      seo: Math.round((categories.seo?.score || 0) * 100)
    },

    // Core Web Vitals
    coreWebVitals: {
      // Largest Contentful Paint
      lcp: {
        value: audits['largest-contentful-paint']?.numericValue,
        displayValue: audits['largest-contentful-paint']?.displayValue,
        score: audits['largest-contentful-paint']?.score
      },
      // First Input Delay (approximated by Total Blocking Time in lab)
      fid: {
        value: audits['max-potential-fid']?.numericValue,
        displayValue: audits['max-potential-fid']?.displayValue,
        score: audits['max-potential-fid']?.score
      },
      // Cumulative Layout Shift
      cls: {
        value: audits['cumulative-layout-shift']?.numericValue,
        displayValue: audits['cumulative-layout-shift']?.displayValue,
        score: audits['cumulative-layout-shift']?.score
      },
      // Interaction to Next Paint (if available)
      inp: audits['experimental-interaction-to-next-paint'] ? {
        value: audits['experimental-interaction-to-next-paint']?.numericValue,
        displayValue: audits['experimental-interaction-to-next-paint']?.displayValue,
        score: audits['experimental-interaction-to-next-paint']?.score
      } : null
    },

    // Other performance metrics
    metrics: {
      firstContentfulPaint: {
        value: audits['first-contentful-paint']?.numericValue,
        displayValue: audits['first-contentful-paint']?.displayValue
      },
      speedIndex: {
        value: audits['speed-index']?.numericValue,
        displayValue: audits['speed-index']?.displayValue
      },
      totalBlockingTime: {
        value: audits['total-blocking-time']?.numericValue,
        displayValue: audits['total-blocking-time']?.displayValue
      },
      timeToInteractive: {
        value: audits['interactive']?.numericValue,
        displayValue: audits['interactive']?.displayValue
      }
    },

    // Key opportunities
    opportunities: extractOpportunities(audits),

    // Diagnostics
    diagnostics: extractDiagnostics(audits)
  };
}

/**
 * Extract improvement opportunities
 */
function extractOpportunities(audits) {
  const opportunityAudits = [
    'render-blocking-resources',
    'unminified-css',
    'unminified-javascript',
    'unused-css-rules',
    'unused-javascript',
    'modern-image-formats',
    'uses-optimized-images',
    'uses-responsive-images',
    'offscreen-images',
    'efficient-animated-content',
    'uses-text-compression',
    'uses-rel-preconnect',
    'server-response-time',
    'redirects',
    'preload-lcp-image'
  ];

  return opportunityAudits
    .filter(id => audits[id] && audits[id].score !== null && audits[id].score < 1)
    .map(id => ({
      id,
      title: audits[id].title,
      description: audits[id].description,
      score: audits[id].score,
      savings: audits[id].numericValue,
      displayValue: audits[id].displayValue
    }))
    .sort((a, b) => (a.score || 0) - (b.score || 0))
    .slice(0, 5);
}

/**
 * Extract diagnostics
 */
function extractDiagnostics(audits) {
  const diagnosticAudits = [
    'mainthread-work-breakdown',
    'bootup-time',
    'font-display',
    'third-party-summary',
    'dom-size',
    'critical-request-chains'
  ];

  return diagnosticAudits
    .filter(id => audits[id])
    .map(id => ({
      id,
      title: audits[id].title,
      description: audits[id].description,
      displayValue: audits[id].displayValue
    }));
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}
