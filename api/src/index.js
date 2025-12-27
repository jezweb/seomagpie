/**
 * SEO Magpie API - Cloudflare Worker
 *
 * Endpoints:
 * - POST /api/auth/register - Register new user
 * - POST /api/auth/login - Login and get JWT
 * - GET /api/sites - List user's sites
 * - POST /api/sites - Add a site
 * - POST /api/sites/:id/audit - Trigger site audit
 * - GET /api/sites/:id/audits - Get audit history
 * - GET /api/pagespeed/:url - Get PageSpeed data
 * - POST /api/crawl - Crawl a site (Firecrawl)
 * - GET /api/serp/:keyword - Get SERP data (SE Ranking)
 */

import { Router } from './router.js';
import { authMiddleware, corsMiddleware } from './middleware.js';
import * as auth from './handlers/auth.js';
import * as sites from './handlers/sites.js';
import * as audits from './handlers/audits.js';
import * as pagespeed from './handlers/pagespeed.js';
import * as crawl from './handlers/crawl.js';
import * as serp from './handlers/serp.js';

export default {
  async fetch(request, env, ctx) {
    const router = new Router();

    // CORS preflight
    router.options('*', corsMiddleware);

    // Public routes
    router.post('/api/auth/register', (req) => auth.register(req, env));
    router.post('/api/auth/login', (req) => auth.login(req, env));

    // Health check
    router.get('/api/health', () => new Response(JSON.stringify({
      status: 'ok',
      version: '1.0.0',
      timestamp: new Date().toISOString()
    }), {
      headers: { 'Content-Type': 'application/json' }
    }));

    // Protected routes (require auth)
    router.get('/api/sites', authMiddleware(env), (req) => sites.list(req, env));
    router.post('/api/sites', authMiddleware(env), (req) => sites.create(req, env));
    router.get('/api/sites/:id', authMiddleware(env), (req) => sites.get(req, env));
    router.delete('/api/sites/:id', authMiddleware(env), (req) => sites.remove(req, env));

    router.post('/api/sites/:id/audit', authMiddleware(env), (req) => audits.trigger(req, env, ctx));
    router.get('/api/sites/:id/audits', authMiddleware(env), (req) => audits.list(req, env));
    router.get('/api/audits/:id', authMiddleware(env), (req) => audits.get(req, env));

    // PageSpeed (can be called directly or as part of audit)
    router.get('/api/pagespeed', authMiddleware(env), (req) => pagespeed.analyze(req, env));

    // Firecrawl integration
    router.post('/api/crawl', authMiddleware(env), (req) => crawl.start(req, env, ctx));
    router.get('/api/crawl/:id', authMiddleware(env), (req) => crawl.status(req, env));

    // SE Ranking integration
    router.get('/api/serp', authMiddleware(env), (req) => serp.check(req, env));
    router.get('/api/backlinks', authMiddleware(env), (req) => serp.backlinks(req, env));

    // Handle the request
    const response = await router.handle(request);

    // Add CORS headers to all responses
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };

    return new Response(response.body, {
      status: response.status,
      headers: { ...Object.fromEntries(response.headers), ...corsHeaders }
    });
  }
};
