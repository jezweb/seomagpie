/**
 * Firecrawl integration handlers
 */

/**
 * Start a crawl job
 * POST /api/crawl
 * Body: { url: string, limit?: number, includeTags?: string[] }
 */
export async function start(request, env, ctx) {
  try {
    const { url, limit = 50, includeTags } = await request.json();

    if (!url) {
      return jsonResponse({ error: 'URL is required' }, 400);
    }

    if (!env.FIRECRAWL_API_KEY) {
      return jsonResponse({ error: 'Firecrawl not configured' }, 503);
    }

    // Start crawl via Firecrawl API
    const response = await fetch('https://api.firecrawl.dev/v1/crawl', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.FIRECRAWL_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        url,
        limit,
        scrapeOptions: {
          formats: ['markdown', 'html'],
          includeTags: includeTags || ['title', 'meta', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'a', 'img', 'script[type="application/ld+json"]'],
          waitFor: 2000
        }
      })
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('Firecrawl error:', error);
      return jsonResponse({ error: 'Crawl failed to start' }, 502);
    }

    const data = await response.json();

    return jsonResponse({
      id: data.id,
      status: 'started',
      message: 'Crawl job started. Use GET /api/crawl/:id to check status.'
    }, 202);

  } catch (error) {
    console.error('Crawl start error:', error);
    return jsonResponse({ error: 'Failed to start crawl' }, 500);
  }
}

/**
 * Get crawl job status and results
 * GET /api/crawl/:id
 */
export async function status(request, env) {
  try {
    const crawlId = request.params.id;

    if (!env.FIRECRAWL_API_KEY) {
      return jsonResponse({ error: 'Firecrawl not configured' }, 503);
    }

    const response = await fetch(`https://api.firecrawl.dev/v1/crawl/${crawlId}`, {
      headers: {
        'Authorization': `Bearer ${env.FIRECRAWL_API_KEY}`
      }
    });

    if (!response.ok) {
      if (response.status === 404) {
        return jsonResponse({ error: 'Crawl job not found' }, 404);
      }
      return jsonResponse({ error: 'Failed to get crawl status' }, 502);
    }

    const data = await response.json();

    // Format the response
    const result = {
      id: crawlId,
      status: data.status,
      total: data.total,
      completed: data.completed,
      creditsUsed: data.creditsUsed
    };

    // If completed, include processed data
    if (data.status === 'completed' && data.data) {
      result.pages = data.data.map(page => ({
        url: page.metadata?.sourceURL || page.url,
        title: page.metadata?.title || extractTitle(page.html),
        description: page.metadata?.description || '',
        content: page.markdown?.substring(0, 1000), // Truncate for response size
        links: extractLinks(page.html),
        images: extractImages(page.html),
        schema: extractSchema(page.html),
        headings: extractHeadings(page.html)
      }));

      // Summary
      result.summary = {
        totalPages: result.pages.length,
        totalLinks: result.pages.reduce((sum, p) => sum + (p.links?.length || 0), 0),
        totalImages: result.pages.reduce((sum, p) => sum + (p.images?.length || 0), 0),
        pagesWithSchema: result.pages.filter(p => p.schema?.length > 0).length
      };
    }

    return jsonResponse(result);

  } catch (error) {
    console.error('Crawl status error:', error);
    return jsonResponse({ error: 'Failed to get crawl status' }, 500);
  }
}

/**
 * Extract title from HTML
 */
function extractTitle(html) {
  if (!html) return '';
  const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  return match ? match[1].trim() : '';
}

/**
 * Extract links from HTML
 */
function extractLinks(html) {
  if (!html) return [];
  const links = [];
  const regex = /<a[^>]+href=["']([^"']+)["'][^>]*>([^<]*)<\/a>/gi;
  let match;
  while ((match = regex.exec(html)) !== null && links.length < 100) {
    links.push({
      href: match[1],
      text: match[2].trim()
    });
  }
  return links;
}

/**
 * Extract images from HTML
 */
function extractImages(html) {
  if (!html) return [];
  const images = [];
  const regex = /<img[^>]+src=["']([^"']+)["'][^>]*(?:alt=["']([^"']*)["'])?[^>]*>/gi;
  let match;
  while ((match = regex.exec(html)) !== null && images.length < 50) {
    images.push({
      src: match[1],
      alt: match[2] || ''
    });
  }
  return images;
}

/**
 * Extract JSON-LD schema from HTML
 */
function extractSchema(html) {
  if (!html) return [];
  const schemas = [];
  const regex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([^<]+)<\/script>/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    try {
      const data = JSON.parse(match[1]);
      schemas.push({
        type: data['@type'] || 'Unknown',
        data
      });
    } catch {
      // Invalid JSON
    }
  }
  return schemas;
}

/**
 * Extract headings from HTML
 */
function extractHeadings(html) {
  if (!html) return [];
  const headings = [];
  const regex = /<(h[1-6])[^>]*>([^<]+)<\/\1>/gi;
  let match;
  while ((match = regex.exec(html)) !== null && headings.length < 50) {
    headings.push({
      tag: match[1].toUpperCase(),
      text: match[2].trim()
    });
  }
  return headings;
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}
