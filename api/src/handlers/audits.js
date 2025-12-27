/**
 * Audit handlers
 */

/**
 * Trigger a new audit for a site
 * POST /api/sites/:id/audit
 */
export async function trigger(request, env, ctx) {
  try {
    const userId = request.user.sub;
    const siteId = request.params.id;

    // Verify site ownership
    const site = await env.DB.prepare(
      'SELECT id, url FROM sites WHERE id = ? AND user_id = ?'
    ).bind(siteId, userId).first();

    if (!site) {
      return jsonResponse({ error: 'Site not found' }, 404);
    }

    // Check rate limit (1 audit per hour per site)
    const recentAudit = await env.DB.prepare(
      `SELECT id FROM audits WHERE site_id = ?
       AND created_at > datetime('now', '-1 hour')
       AND status = 'completed'`
    ).bind(siteId).first();

    if (recentAudit) {
      return jsonResponse({ error: 'Rate limited. Try again later.' }, 429);
    }

    // Create pending audit
    const result = await env.DB.prepare(
      `INSERT INTO audits (site_id, status, created_at) VALUES (?, 'pending', ?)`
    ).bind(siteId, new Date().toISOString()).run();

    const auditId = result.meta.last_row_id;

    // Trigger async audit processing
    ctx.waitUntil(runAudit(auditId, site.url, env));

    return jsonResponse({
      audit: {
        id: auditId,
        status: 'pending',
        message: 'Audit started. Check back for results.'
      }
    }, 202);

  } catch (error) {
    console.error('Trigger audit error:', error);
    return jsonResponse({ error: 'Failed to start audit' }, 500);
  }
}

/**
 * List audits for a site
 * GET /api/sites/:id/audits
 */
export async function list(request, env) {
  try {
    const userId = request.user.sub;
    const siteId = request.params.id;

    // Verify site ownership
    const site = await env.DB.prepare(
      'SELECT id FROM sites WHERE id = ? AND user_id = ?'
    ).bind(siteId, userId).first();

    if (!site) {
      return jsonResponse({ error: 'Site not found' }, 404);
    }

    const { results } = await env.DB.prepare(
      `SELECT id, status, seo_score, issues_count, pages_crawled, created_at, completed_at
       FROM audits WHERE site_id = ? ORDER BY created_at DESC LIMIT 50`
    ).bind(siteId).all();

    return jsonResponse({ audits: results || [] });
  } catch (error) {
    console.error('List audits error:', error);
    return jsonResponse({ error: 'Failed to list audits' }, 500);
  }
}

/**
 * Get single audit with details
 * GET /api/audits/:id
 */
export async function get(request, env) {
  try {
    const userId = request.user.sub;
    const auditId = request.params.id;

    // Get audit with site verification
    const audit = await env.DB.prepare(
      `SELECT a.*, s.url as site_url, s.name as site_name
       FROM audits a
       JOIN sites s ON a.site_id = s.id
       WHERE a.id = ? AND s.user_id = ?`
    ).bind(auditId, userId).first();

    if (!audit) {
      return jsonResponse({ error: 'Audit not found' }, 404);
    }

    // Get page-level data
    const { results: pages } = await env.DB.prepare(
      `SELECT url, title, seo_score, issues, performance_data
       FROM audit_pages WHERE audit_id = ? ORDER BY url`
    ).bind(auditId).all();

    // Parse JSON fields
    const parsedPages = (pages || []).map(page => ({
      ...page,
      issues: JSON.parse(page.issues || '[]'),
      performance_data: JSON.parse(page.performance_data || '{}')
    }));

    return jsonResponse({
      audit: {
        ...audit,
        summary: JSON.parse(audit.summary || '{}'),
        pages: parsedPages
      }
    });
  } catch (error) {
    console.error('Get audit error:', error);
    return jsonResponse({ error: 'Failed to get audit' }, 500);
  }
}

/**
 * Run audit in background
 */
async function runAudit(auditId, siteUrl, env) {
  try {
    // Update status to running
    await env.DB.prepare(
      `UPDATE audits SET status = 'running' WHERE id = ?`
    ).bind(auditId).run();

    // 1. Crawl site with Firecrawl
    const crawlResult = await crawlSite(siteUrl, env);

    // 2. Get PageSpeed data for homepage
    const pageSpeedData = await getPageSpeed(siteUrl, env);

    // 3. Calculate overall SEO score
    let totalScore = 0;
    let totalIssues = 0;
    const pageData = [];

    for (const page of crawlResult.pages || []) {
      const issues = analyzePageSEO(page);
      const pageScore = calculatePageScore(issues);

      totalScore += pageScore;
      totalIssues += issues.length;

      pageData.push({
        url: page.url,
        title: page.title,
        seo_score: pageScore,
        issues,
        performance_data: page.url === siteUrl ? pageSpeedData : {}
      });
    }

    const avgScore = pageData.length > 0 ? Math.round(totalScore / pageData.length) : 0;

    // 4. Store results
    await env.DB.prepare(
      `UPDATE audits SET
        status = 'completed',
        seo_score = ?,
        issues_count = ?,
        pages_crawled = ?,
        summary = ?,
        completed_at = ?
       WHERE id = ?`
    ).bind(
      avgScore,
      totalIssues,
      pageData.length,
      JSON.stringify({ crawl: crawlResult.summary, pagespeed: pageSpeedData }),
      new Date().toISOString(),
      auditId
    ).run();

    // Store page-level data
    for (const page of pageData) {
      await env.DB.prepare(
        `INSERT INTO audit_pages (audit_id, url, title, seo_score, issues, performance_data)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(
        auditId,
        page.url,
        page.title,
        page.seo_score,
        JSON.stringify(page.issues),
        JSON.stringify(page.performance_data)
      ).run();
    }

    // Update site's last_audit_at
    await env.DB.prepare(
      `UPDATE sites SET last_audit_at = ? WHERE id = (SELECT site_id FROM audits WHERE id = ?)`
    ).bind(new Date().toISOString(), auditId).run();

  } catch (error) {
    console.error('Audit failed:', error);
    await env.DB.prepare(
      `UPDATE audits SET status = 'failed', summary = ? WHERE id = ?`
    ).bind(JSON.stringify({ error: error.message }), auditId).run();
  }
}

/**
 * Crawl site using Firecrawl
 */
async function crawlSite(url, env) {
  if (!env.FIRECRAWL_API_KEY) {
    // Fallback: just analyze homepage
    return {
      pages: [{ url, title: '', content: '' }],
      summary: { pages: 1, fallback: true }
    };
  }

  const response = await fetch('https://api.firecrawl.dev/v0/crawl', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${env.FIRECRAWL_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      url,
      limit: 50, // Max pages to crawl
      scrapeOptions: {
        formats: ['markdown', 'html'],
        includeTags: ['title', 'meta', 'h1', 'h2', 'h3', 'a', 'img']
      }
    })
  });

  if (!response.ok) {
    throw new Error(`Firecrawl failed: ${response.status}`);
  }

  const data = await response.json();
  return {
    pages: data.data || [],
    summary: { pages: data.data?.length || 0 }
  };
}

/**
 * Get PageSpeed data
 */
async function getPageSpeed(url, env) {
  const apiKey = env.PAGESPEED_API_KEY || '';
  const apiUrl = `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(url)}&strategy=mobile${apiKey ? `&key=${apiKey}` : ''}`;

  try {
    const response = await fetch(apiUrl);

    if (!response.ok) {
      return { error: 'PageSpeed API failed' };
    }

    const data = await response.json();
    const metrics = data.lighthouseResult?.audits;

    return {
      score: Math.round((data.lighthouseResult?.categories?.performance?.score || 0) * 100),
      fcp: metrics?.['first-contentful-paint']?.numericValue,
      lcp: metrics?.['largest-contentful-paint']?.numericValue,
      tbt: metrics?.['total-blocking-time']?.numericValue,
      cls: metrics?.['cumulative-layout-shift']?.numericValue,
      si: metrics?.['speed-index']?.numericValue
    };
  } catch (error) {
    return { error: error.message };
  }
}

/**
 * Analyze page for SEO issues
 */
function analyzePageSEO(page) {
  const issues = [];

  // Title checks
  if (!page.title) {
    issues.push({ type: 'title', severity: 'error', message: 'Missing title' });
  } else if (page.title.length < 10) {
    issues.push({ type: 'title', severity: 'warning', message: 'Title too short' });
  } else if (page.title.length > 60) {
    issues.push({ type: 'title', severity: 'warning', message: 'Title too long' });
  }

  // Meta description (if available from crawl)
  if (page.metadata?.description) {
    const desc = page.metadata.description;
    if (desc.length < 50) {
      issues.push({ type: 'meta', severity: 'warning', message: 'Meta description too short' });
    } else if (desc.length > 160) {
      issues.push({ type: 'meta', severity: 'warning', message: 'Meta description too long' });
    }
  } else {
    issues.push({ type: 'meta', severity: 'error', message: 'Missing meta description' });
  }

  return issues;
}

/**
 * Calculate page SEO score
 */
function calculatePageScore(issues) {
  let score = 100;
  issues.forEach(issue => {
    score -= issue.severity === 'error' ? 15 : 5;
  });
  return Math.max(0, score);
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}
