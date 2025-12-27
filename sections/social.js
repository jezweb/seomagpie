// Social media tags section

export function loadSocial(socialData) {
  const socialList = document.getElementById('social-list');
  if (!socialList) return;

  socialList.innerHTML = '';

  if (!socialData || socialData.length === 0) {
    socialList.innerHTML = `
      <div class="p-4 bg-yellow-50 text-yellow-700 rounded-lg">
        <p class="font-medium">No social media tags found</p>
        <p class="text-sm mt-1">Consider adding Open Graph and Twitter Card tags for better social sharing.</p>
      </div>
    `;
    return;
  }

  const sections = {
    'Open Graph': socialData.filter(meta => meta.property?.startsWith('og:')),
    'Twitter Cards': socialData.filter(meta => meta.property?.startsWith('twitter:')),
    'Article': socialData.filter(meta => meta.property?.startsWith('article:')),
    'Other': socialData.filter(meta =>
      !meta.property?.startsWith('og:') &&
      !meta.property?.startsWith('twitter:') &&
      !meta.property?.startsWith('article:')
    )
  };

  Object.entries(sections).forEach(([sectionName, metaData]) => {
    if (metaData.length > 0) {
      const sectionElement = createSection(sectionName, metaData);
      socialList.appendChild(sectionElement);
    }
  });

  // Show completeness indicator
  const ogTags = sections['Open Graph'];
  const twitterTags = sections['Twitter Cards'];

  const completeness = document.createElement('div');
  completeness.className = 'mt-4 p-3 bg-gray-50 rounded-lg';

  const requiredOG = ['og:title', 'og:description', 'og:image', 'og:url'];
  const requiredTwitter = ['twitter:card', 'twitter:title', 'twitter:description'];

  const hasOG = requiredOG.map(tag => ogTags.some(t => t.property === tag));
  const hasTwitter = requiredTwitter.map(tag => twitterTags.some(t => t.property === tag));

  completeness.innerHTML = `
    <h4 class="text-sm font-medium text-gray-900 mb-2">Completeness Check</h4>
    <div class="space-y-1 text-sm">
      ${requiredOG.map((tag, i) => `
        <div class="flex items-center gap-2">
          <span class="${hasOG[i] ? 'text-green-500' : 'text-red-500'}">${hasOG[i] ? '✓' : '✗'}</span>
          <span class="${hasOG[i] ? 'text-gray-600' : 'text-gray-800'}">${tag}</span>
        </div>
      `).join('')}
      ${requiredTwitter.map((tag, i) => `
        <div class="flex items-center gap-2">
          <span class="${hasTwitter[i] ? 'text-green-500' : 'text-red-500'}">${hasTwitter[i] ? '✓' : '✗'}</span>
          <span class="${hasTwitter[i] ? 'text-gray-600' : 'text-gray-800'}">${tag}</span>
        </div>
      `).join('')}
    </div>
  `;

  socialList.appendChild(completeness);
}

function createSection(name, metaData) {
  const section = document.createElement('div');
  section.className = 'mb-4';

  const colors = {
    'Open Graph': 'bg-blue-50 text-blue-700',
    'Twitter Cards': 'bg-sky-50 text-sky-700',
    'Article': 'bg-purple-50 text-purple-700',
    'Other': 'bg-gray-50 text-gray-700'
  };

  section.innerHTML = `
    <h3 class="text-sm font-medium text-gray-900 mb-2 flex items-center gap-2">
      ${name}
      <span class="text-xs px-1.5 py-0.5 rounded ${colors[name] || 'bg-gray-100'}">${metaData.length}</span>
    </h3>
  `;

  const table = document.createElement('div');
  table.className = 'space-y-1';

  metaData.forEach(meta => {
    const row = document.createElement('div');
    row.className = 'flex text-sm p-2 bg-gray-50 rounded';

    const isImage = meta.property?.includes('image') && meta.content?.startsWith('http');

    row.innerHTML = `
      <span class="font-medium text-gray-700 w-32 flex-shrink-0">${meta.property}</span>
      <span class="text-gray-600 break-all">
        ${isImage ? `<img src="${meta.content}" class="max-h-16 rounded mb-1"><br>` : ''}
        ${meta.content}
      </span>
    `;

    table.appendChild(row);
  });

  section.appendChild(table);
  return section;
}
