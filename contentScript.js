// Content script - runs in page context, handles all DOM extraction
// Single source of truth for page analysis

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getPageData') {
    sendResponse(getFullPageData());
  }
  return true;
});

function getFullPageData() {
  return {
    summary: getSummaryData(),
    headers: getHeaders(),
    images: getImages(),
    links: getLinks(),
    social: getSocialData(),
    schema: getSchemaData(),
    performance: getPerformanceData(),
    issues: getIssues()
  };
}

function getSummaryData() {
  const title = document.querySelector('title')?.textContent || '';
  const description = document.querySelector('meta[name="description"]')?.getAttribute('content') || '';
  const keywords = document.querySelector('meta[name="keywords"]')?.getAttribute('content') || '';
  const robots = document.querySelector('meta[name="robots"]')?.getAttribute('content') || '';
  const author = document.querySelector('meta[name="author"]')?.getAttribute('content') || '';
  const publisher = document.querySelector('meta[name="publisher"]')?.getAttribute('content') || '';
  const lang = document.documentElement.lang || '';
  const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '';
  const viewport = document.querySelector('meta[name="viewport"]')?.getAttribute('content') || '';

  // Get all meta tags for summary
  const metaTags = Array.from(document.querySelectorAll('meta[name], meta[property]'))
    .map(meta => ({
      name: meta.getAttribute('name') || meta.getAttribute('property'),
      content: meta.getAttribute('content') || ''
    }))
    .filter(tag => tag.name && tag.content);

  return {
    title,
    titleLength: title.length,
    description,
    descriptionLength: description.length,
    keywords,
    url: window.location.href,
    canonical,
    robots,
    author,
    publisher,
    lang,
    viewport,
    metaTags
  };
}

function getHeaders() {
  return Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6')).map(h => ({
    tag: h.tagName,
    text: h.innerText.trim()
  }));
}

function getImages() {
  return Array.from(document.querySelectorAll('img')).map(img => {
    const src = img.src || img.getAttribute('data-src') || '';
    const format = src.split('.').pop().split('?')[0].toLowerCase();
    return {
      src,
      alt: img.alt || '',
      title: img.getAttribute('title') || '',
      width: img.naturalWidth || img.width || null,
      height: img.naturalHeight || img.height || null,
      loading: img.loading || 'auto',
      format: format || 'unknown'
    };
  });
}

function getLinks() {
  return Array.from(document.querySelectorAll('a[href]')).map(a => ({
    href: a.href,
    text: a.innerText.trim() || '',
    title: a.title || '',
    rel: a.rel || '',
    isExternal: a.hostname !== window.location.hostname,
    isNofollow: a.rel.includes('nofollow')
  }));
}

function getSocialData() {
  return Array.from(document.querySelectorAll('meta[property^="og:"], meta[name^="twitter:"], meta[property^="article:"]'))
    .map(meta => ({
      property: meta.getAttribute('property') || meta.getAttribute('name'),
      content: meta.content
    }));
}

function getSchemaData() {
  const schemas = [];

  // JSON-LD
  document.querySelectorAll('script[type="application/ld+json"]').forEach(script => {
    try {
      const data = JSON.parse(script.textContent);
      schemas.push({ type: 'JSON-LD', data });
    } catch (e) {
      schemas.push({ type: 'JSON-LD', error: 'Invalid JSON' });
    }
  });

  // Microdata
  const itemscopes = document.querySelectorAll('[itemscope]');
  if (itemscopes.length > 0) {
    schemas.push({
      type: 'Microdata',
      count: itemscopes.length,
      types: Array.from(itemscopes).map(el => el.getAttribute('itemtype')).filter(Boolean)
    });
  }

  return schemas;
}

function getPerformanceData() {
  const timing = performance.timing;
  const paintEntries = performance.getEntriesByType('paint');
  const navigationEntries = performance.getEntriesByType('navigation');

  const firstPaint = paintEntries.find(e => e.name === 'first-paint');
  const firstContentfulPaint = paintEntries.find(e => e.name === 'first-contentful-paint');
  const navigation = navigationEntries[0];

  return {
    loadTime: timing.loadEventEnd - timing.navigationStart,
    domContentLoaded: timing.domContentLoadedEventEnd - timing.navigationStart,
    firstPaint: firstPaint?.startTime || 0,
    firstContentfulPaint: firstContentfulPaint?.startTime || 0,
    domInteractive: timing.domInteractive - timing.navigationStart,
    ttfb: timing.responseStart - timing.navigationStart,
    dnsLookup: timing.domainLookupEnd - timing.domainLookupStart,
    tcpConnect: timing.connectEnd - timing.connectStart,
    resourceCount: performance.getEntriesByType('resource').length
  };
}

function getIssues() {
  const issues = [];
  const summary = getSummaryData();
  const headers = getHeaders();
  const images = getImages();
  const links = getLinks();

  // Title issues
  if (!summary.title) {
    issues.push({ type: 'title', message: 'Missing page title', severity: 'error' });
  } else if (summary.titleLength < 10) {
    issues.push({ type: 'title', message: 'Title too short (< 10 characters)', severity: 'warning' });
  } else if (summary.titleLength > 60) {
    issues.push({ type: 'title', message: 'Title too long (> 60 characters)', severity: 'warning' });
  }

  // Meta description issues
  if (!summary.description) {
    issues.push({ type: 'meta', message: 'Missing meta description', severity: 'error' });
  } else if (summary.descriptionLength < 50) {
    issues.push({ type: 'meta', message: 'Meta description too short (< 50 characters)', severity: 'warning' });
  } else if (summary.descriptionLength > 160) {
    issues.push({ type: 'meta', message: 'Meta description too long (> 160 characters)', severity: 'warning' });
  }

  // H1 issues
  const h1s = headers.filter(h => h.tag === 'H1');
  if (h1s.length === 0) {
    issues.push({ type: 'heading', message: 'Missing H1 heading', severity: 'error' });
  } else if (h1s.length > 1) {
    issues.push({ type: 'heading', message: `Multiple H1 headings (${h1s.length})`, severity: 'warning' });
  }

  // Image issues
  const imagesWithoutAlt = images.filter(img => !img.alt).length;
  if (imagesWithoutAlt > 0) {
    issues.push({ type: 'image', message: `${imagesWithoutAlt} images missing alt text`, severity: 'error' });
  }

  // Link issues
  const linksWithoutText = links.filter(link => !link.text).length;
  if (linksWithoutText > 0) {
    issues.push({ type: 'link', message: `${linksWithoutText} links without anchor text`, severity: 'warning' });
  }

  // Canonical
  if (!summary.canonical) {
    issues.push({ type: 'technical', message: 'Missing canonical URL', severity: 'warning' });
  }

  // Viewport
  if (!summary.viewport) {
    issues.push({ type: 'technical', message: 'Missing viewport meta tag', severity: 'warning' });
  }

  // Language
  if (!summary.lang) {
    issues.push({ type: 'technical', message: 'Missing lang attribute on html', severity: 'warning' });
  }

  return issues;
}
