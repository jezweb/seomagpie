/**
 * SE Ranking API integration handlers
 */

const SE_RANKING_API_BASE = 'https://api.seranking.com/v1';

/**
 * Check SERP position for a keyword
 * GET /api/serp?keyword=...&domain=...&region=us
 */
export async function check(request, env) {
  try {
    const { keyword, domain, region = 'us' } = request.query;

    if (!keyword || !domain) {
      return jsonResponse({ error: 'Keyword and domain are required' }, 400);
    }

    if (!env.SE_RANKING_API_KEY) {
      return jsonResponse({ error: 'SE Ranking not configured' }, 503);
    }

    // Check cache first
    const cacheKey = `serp:${region}:${keyword}:${domain}`;
    const cached = await env.CACHE?.get(cacheKey);

    if (cached) {
      return jsonResponse(JSON.parse(cached));
    }

    // Call SE Ranking SERP API
    const response = await fetch(`${SE_RANKING_API_BASE}/serp/`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.SE_RANKING_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        keyword,
        region_id: getRegionId(region),
        depth: 100
      })
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('SE Ranking SERP error:', error);
      return jsonResponse({ error: 'SERP check failed' }, 502);
    }

    const data = await response.json();

    // Find domain position
    const result = formatSerpResult(data, domain, keyword);

    // Cache for 6 hours
    if (env.CACHE) {
      await env.CACHE.put(cacheKey, JSON.stringify(result), { expirationTtl: 21600 });
    }

    return jsonResponse(result);

  } catch (error) {
    console.error('SERP check error:', error);
    return jsonResponse({ error: 'Failed to check SERP' }, 500);
  }
}

/**
 * Get backlinks data
 * GET /api/backlinks?domain=...
 */
export async function backlinks(request, env) {
  try {
    const { domain, limit = 100 } = request.query;

    if (!domain) {
      return jsonResponse({ error: 'Domain is required' }, 400);
    }

    if (!env.SE_RANKING_API_KEY) {
      return jsonResponse({ error: 'SE Ranking not configured' }, 503);
    }

    // Check cache first
    const cacheKey = `backlinks:${domain}`;
    const cached = await env.CACHE?.get(cacheKey);

    if (cached) {
      return jsonResponse(JSON.parse(cached));
    }

    // Call SE Ranking Backlinks API
    const response = await fetch(`${SE_RANKING_API_BASE}/backlinks/summary?target=${encodeURIComponent(domain)}`, {
      headers: {
        'Authorization': `Bearer ${env.SE_RANKING_API_KEY}`
      }
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('SE Ranking Backlinks error:', error);
      return jsonResponse({ error: 'Backlinks check failed' }, 502);
    }

    const summary = await response.json();

    // Get top backlinks
    const backlinksResponse = await fetch(
      `${SE_RANKING_API_BASE}/backlinks/backlinks?target=${encodeURIComponent(domain)}&limit=${limit}`,
      {
        headers: {
          'Authorization': `Bearer ${env.SE_RANKING_API_KEY}`
        }
      }
    );

    let topBacklinks = [];
    if (backlinksResponse.ok) {
      const backlinksData = await backlinksResponse.json();
      topBacklinks = (backlinksData.items || []).map(item => ({
        sourceUrl: item.source_url,
        targetUrl: item.target_url,
        anchorText: item.anchor,
        domainRating: item.domain_rating,
        isDofollow: item.is_dofollow,
        firstSeen: item.first_seen,
        lastSeen: item.last_seen
      }));
    }

    const result = {
      domain,
      summary: {
        totalBacklinks: summary.backlinks_count,
        referringDomains: summary.referring_domains,
        domainTrust: summary.domain_trust,
        organicTraffic: summary.organic_traffic,
        organicKeywords: summary.organic_keywords
      },
      topBacklinks,
      fetchedAt: new Date().toISOString()
    };

    // Cache for 24 hours
    if (env.CACHE) {
      await env.CACHE.put(cacheKey, JSON.stringify(result), { expirationTtl: 86400 });
    }

    return jsonResponse(result);

  } catch (error) {
    console.error('Backlinks error:', error);
    return jsonResponse({ error: 'Failed to get backlinks' }, 500);
  }
}

/**
 * Format SERP result
 */
function formatSerpResult(data, targetDomain, keyword) {
  const results = data.items || [];
  let position = null;
  let targetResult = null;

  // Find target domain in results
  for (let i = 0; i < results.length; i++) {
    const result = results[i];
    try {
      const resultDomain = new URL(result.url).hostname.replace('www.', '');
      const searchDomain = targetDomain.replace('www.', '');

      if (resultDomain === searchDomain || resultDomain.endsWith(`.${searchDomain}`)) {
        position = i + 1;
        targetResult = {
          url: result.url,
          title: result.title,
          description: result.description
        };
        break;
      }
    } catch {
      continue;
    }
  }

  return {
    keyword,
    domain: targetDomain,
    position,
    inTop10: position !== null && position <= 10,
    inTop100: position !== null,
    result: targetResult,
    topResults: results.slice(0, 10).map((r, i) => ({
      position: i + 1,
      url: r.url,
      title: r.title,
      description: r.description
    })),
    totalResults: data.total_results,
    fetchedAt: new Date().toISOString()
  };
}

/**
 * Map region code to SE Ranking region ID
 */
function getRegionId(region) {
  const regions = {
    'us': 2840,      // United States
    'uk': 2826,      // United Kingdom
    'au': 2036,      // Australia
    'ca': 2124,      // Canada
    'de': 2276,      // Germany
    'fr': 2250,      // France
    'es': 2724,      // Spain
    'it': 2380,      // Italy
    'br': 2076,      // Brazil
    'in': 2356,      // India
    'jp': 2392,      // Japan
  };
  return regions[region.toLowerCase()] || regions['us'];
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}
