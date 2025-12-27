/**
 * Sites management handlers
 */

/**
 * List user's sites
 * GET /api/sites
 */
export async function list(request, env) {
  try {
    const userId = request.user.sub;

    const { results } = await env.DB.prepare(
      `SELECT id, url, name, created_at, last_audit_at,
              (SELECT seo_score FROM audits WHERE site_id = sites.id ORDER BY created_at DESC LIMIT 1) as latest_score
       FROM sites WHERE user_id = ? ORDER BY created_at DESC`
    ).bind(userId).all();

    return jsonResponse({ sites: results || [] });
  } catch (error) {
    console.error('List sites error:', error);
    return jsonResponse({ error: 'Failed to list sites' }, 500);
  }
}

/**
 * Get single site
 * GET /api/sites/:id
 */
export async function get(request, env) {
  try {
    const userId = request.user.sub;
    const siteId = request.params.id;

    const site = await env.DB.prepare(
      'SELECT * FROM sites WHERE id = ? AND user_id = ?'
    ).bind(siteId, userId).first();

    if (!site) {
      return jsonResponse({ error: 'Site not found' }, 404);
    }

    // Get latest audit summary
    const latestAudit = await env.DB.prepare(
      `SELECT id, seo_score, issues_count, created_at
       FROM audits WHERE site_id = ? ORDER BY created_at DESC LIMIT 1`
    ).bind(siteId).first();

    return jsonResponse({ site: { ...site, latestAudit } });
  } catch (error) {
    console.error('Get site error:', error);
    return jsonResponse({ error: 'Failed to get site' }, 500);
  }
}

/**
 * Create new site
 * POST /api/sites
 */
export async function create(request, env) {
  try {
    const userId = request.user.sub;
    const { url, name } = await request.json();

    if (!url) {
      return jsonResponse({ error: 'URL is required' }, 400);
    }

    // Normalize URL
    let normalizedUrl;
    try {
      const parsed = new URL(url.startsWith('http') ? url : `https://${url}`);
      normalizedUrl = parsed.origin;
    } catch {
      return jsonResponse({ error: 'Invalid URL' }, 400);
    }

    // Check if site already exists for user
    const existing = await env.DB.prepare(
      'SELECT id FROM sites WHERE user_id = ? AND url = ?'
    ).bind(userId, normalizedUrl).first();

    if (existing) {
      return jsonResponse({ error: 'Site already added' }, 400);
    }

    // Check user's site limit (based on plan)
    const { count } = await env.DB.prepare(
      'SELECT COUNT(*) as count FROM sites WHERE user_id = ?'
    ).bind(userId).first();

    // TODO: Check against user's plan limit
    const maxSites = 5; // Free tier
    if (count >= maxSites) {
      return jsonResponse({ error: 'Site limit reached. Upgrade your plan.' }, 403);
    }

    // Create site
    const result = await env.DB.prepare(
      'INSERT INTO sites (user_id, url, name, created_at) VALUES (?, ?, ?, ?)'
    ).bind(userId, normalizedUrl, name || new URL(normalizedUrl).hostname, new Date().toISOString()).run();

    const siteId = result.meta.last_row_id;

    return jsonResponse({
      site: {
        id: siteId,
        url: normalizedUrl,
        name: name || new URL(normalizedUrl).hostname,
        created_at: new Date().toISOString()
      }
    }, 201);

  } catch (error) {
    console.error('Create site error:', error);
    return jsonResponse({ error: 'Failed to create site' }, 500);
  }
}

/**
 * Delete site
 * DELETE /api/sites/:id
 */
export async function remove(request, env) {
  try {
    const userId = request.user.sub;
    const siteId = request.params.id;

    // Verify ownership
    const site = await env.DB.prepare(
      'SELECT id FROM sites WHERE id = ? AND user_id = ?'
    ).bind(siteId, userId).first();

    if (!site) {
      return jsonResponse({ error: 'Site not found' }, 404);
    }

    // Delete site and related data
    await env.DB.batch([
      env.DB.prepare('DELETE FROM audit_pages WHERE audit_id IN (SELECT id FROM audits WHERE site_id = ?)').bind(siteId),
      env.DB.prepare('DELETE FROM audits WHERE site_id = ?').bind(siteId),
      env.DB.prepare('DELETE FROM sites WHERE id = ?').bind(siteId)
    ]);

    return jsonResponse({ success: true });
  } catch (error) {
    console.error('Delete site error:', error);
    return jsonResponse({ error: 'Failed to delete site' }, 500);
  }
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}
