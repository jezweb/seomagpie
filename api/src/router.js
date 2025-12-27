/**
 * Simple router for Cloudflare Workers
 */

export class Router {
  constructor() {
    this.routes = [];
  }

  add(method, path, ...handlers) {
    // Convert path params to regex
    const pattern = path
      .replace(/\/:([^\/]+)/g, '/(?<$1>[^/]+)')
      .replace(/\*/g, '.*');

    this.routes.push({
      method: method.toUpperCase(),
      pattern: new RegExp(`^${pattern}$`),
      handlers
    });
  }

  get(path, ...handlers) { this.add('GET', path, ...handlers); }
  post(path, ...handlers) { this.add('POST', path, ...handlers); }
  put(path, ...handlers) { this.add('PUT', path, ...handlers); }
  delete(path, ...handlers) { this.add('DELETE', path, ...handlers); }
  options(path, ...handlers) { this.add('OPTIONS', path, ...handlers); }

  async handle(request) {
    const url = new URL(request.url);
    const method = request.method;
    const path = url.pathname;

    for (const route of this.routes) {
      if (route.method !== method && route.method !== 'OPTIONS') continue;

      const match = path.match(route.pattern);
      if (!match) continue;

      // Extract params from regex groups
      request.params = match.groups || {};
      request.query = Object.fromEntries(url.searchParams);

      // Run through handlers (middleware chain)
      let response;
      for (const handler of route.handlers) {
        response = await handler(request);
        if (response) break;
      }

      return response || new Response('No response', { status: 500 });
    }

    return new Response(JSON.stringify({ error: 'Not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
