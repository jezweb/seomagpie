// Links section

export function loadLinks(links) {
  const linksList = document.getElementById('link-list');
  if (!linksList) return;

  linksList.innerHTML = '';

  if (!links || links.length === 0) {
    linksList.innerHTML = '<p class="text-gray-500">No links found on this page.</p>';
    return;
  }

  const stats = calculateLinkStats(links);
  renderLinkStats(linksList, stats);

  // Group links
  const internalLinks = links.filter(l => !l.isExternal);
  const externalLinks = links.filter(l => l.isExternal);

  // Render internal links section
  if (internalLinks.length > 0) {
    renderLinkSection(linksList, 'Internal Links', internalLinks, 'bg-blue-50');
  }

  // Render external links section
  if (externalLinks.length > 0) {
    renderLinkSection(linksList, 'External Links', externalLinks, 'bg-green-50');
  }
}

function calculateLinkStats(links) {
  const uniqueHrefs = new Set(links.map(l => l.href));
  return {
    total: links.length,
    unique: uniqueHrefs.size,
    internal: links.filter(l => !l.isExternal).length,
    external: links.filter(l => l.isExternal).length,
    nofollow: links.filter(l => l.isNofollow).length,
    withoutText: links.filter(l => !l.text).length
  };
}

function renderLinkStats(container, stats) {
  const statsElement = document.createElement('div');
  statsElement.className = 'grid grid-cols-3 gap-2 mb-4 text-sm';

  const statItems = [
    { label: 'Total', value: stats.total },
    { label: 'Unique', value: stats.unique },
    { label: 'Internal', value: stats.internal, color: 'text-blue-600' },
    { label: 'External', value: stats.external, color: 'text-green-600' },
    { label: 'Nofollow', value: stats.nofollow, color: 'text-yellow-600' },
    { label: 'No Text', value: stats.withoutText, color: stats.withoutText > 0 ? 'text-red-600' : 'text-gray-600' }
  ];

  statsElement.innerHTML = statItems.map(stat => `
    <div class="flex justify-between p-2 bg-gray-50 rounded">
      <span>${stat.label}</span>
      <span class="font-medium ${stat.color || 'text-gray-700'}">${stat.value}</span>
    </div>
  `).join('');

  container.appendChild(statsElement);
}

function renderLinkSection(container, title, links, bgClass) {
  const section = document.createElement('div');
  section.className = 'mb-4';

  section.innerHTML = `
    <h3 class="text-sm font-medium text-gray-900 mb-2">${title} (${links.length})</h3>
  `;

  const linkList = document.createElement('div');
  linkList.className = 'space-y-2 max-h-64 overflow-y-auto';

  // Show first 50 links to avoid performance issues
  const displayLinks = links.slice(0, 50);

  displayLinks.forEach(link => {
    const linkElement = document.createElement('div');
    linkElement.className = `${bgClass} p-2 rounded text-sm`;

    const hasIssue = !link.text;

    linkElement.innerHTML = `
      <div class="flex items-start gap-2">
        <div class="flex-1 min-w-0">
          <p class="truncate text-gray-600 text-xs">${link.href}</p>
          ${link.text
            ? `<p class="text-gray-800">${link.text}</p>`
            : '<p class="text-red-500 italic">No anchor text</p>'}
        </div>
        <div class="flex gap-1 flex-shrink-0">
          ${link.isNofollow ? '<span class="text-xs px-1 py-0.5 bg-yellow-100 text-yellow-700 rounded">nofollow</span>' : ''}
          ${link.rel && link.rel !== 'nofollow' ? `<span class="text-xs px-1 py-0.5 bg-gray-100 text-gray-600 rounded">${link.rel}</span>` : ''}
        </div>
      </div>
    `;

    linkList.appendChild(linkElement);
  });

  if (links.length > 50) {
    const moreNote = document.createElement('p');
    moreNote.className = 'text-xs text-gray-500 mt-2';
    moreNote.textContent = `+ ${links.length - 50} more links`;
    linkList.appendChild(moreNote);
  }

  section.appendChild(linkList);
  container.appendChild(section);
}
