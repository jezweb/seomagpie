// Images section

export function loadImages(images) {
  const imageList = document.getElementById('image-list');
  const imageFilter = document.getElementById('image-filter');

  if (!imageList) return;
  imageList.innerHTML = '';

  if (!images || images.length === 0) {
    imageList.innerHTML = '<p class="text-gray-500">No images found on this page.</p>';
    return;
  }

  const stats = calculateImageStats(images);
  renderImageStats(imageList, stats);

  function renderImages(filter = 'all') {
    // Clear only the image items, keep stats
    const existingItems = imageList.querySelectorAll('.image-item');
    existingItems.forEach(item => item.remove());

    const filteredImages = images.filter(img => shouldRenderImage(img, filter));

    if (filteredImages.length === 0) {
      const noResults = document.createElement('p');
      noResults.className = 'text-gray-500 text-sm mt-4 image-item';
      noResults.textContent = 'No images match this filter.';
      imageList.appendChild(noResults);
      return;
    }

    filteredImages.forEach(image => {
      const imageElement = createImageElement(image);
      imageList.appendChild(imageElement);
    });
  }

  if (imageFilter) {
    imageFilter.addEventListener('change', (e) => {
      renderImages(e.target.value);
    });
  }

  renderImages();
}

function calculateImageStats(images) {
  return {
    total: images.length,
    withoutAlt: images.filter(img => !img.alt).length,
    withoutTitle: images.filter(img => !img.title).length,
    withoutSize: images.filter(img => !img.width || !img.height).length,
    loadingEager: images.filter(img => img.loading === 'eager' || img.loading === 'auto').length,
    loadingLazy: images.filter(img => img.loading === 'lazy').length,
    nextGenFormat: images.filter(img => ['webp', 'avif'].includes(img.format)).length
  };
}

function renderImageStats(container, stats) {
  const statsElement = document.createElement('div');
  statsElement.className = 'grid grid-cols-2 gap-2 mb-4 text-sm';

  const statItems = [
    { label: 'Total', value: stats.total, color: 'text-gray-700' },
    { label: 'Missing Alt', value: stats.withoutAlt, color: stats.withoutAlt > 0 ? 'text-red-600' : 'text-green-600' },
    { label: 'Missing Title', value: stats.withoutTitle, color: stats.withoutTitle > 0 ? 'text-yellow-600' : 'text-green-600' },
    { label: 'Lazy Loading', value: stats.loadingLazy, color: 'text-blue-600' },
    { label: 'Next-Gen Format', value: stats.nextGenFormat, color: 'text-green-600' }
  ];

  statsElement.innerHTML = statItems.map(stat => `
    <div class="flex justify-between p-2 bg-gray-50 rounded">
      <span>${stat.label}</span>
      <span class="font-medium ${stat.color}">${stat.value}</span>
    </div>
  `).join('');

  container.appendChild(statsElement);
}

function createImageElement(image) {
  const imageElement = document.createElement('div');
  imageElement.className = 'image-item bg-gray-50 p-3 rounded-lg mb-3 flex items-start space-x-3';

  const hasIssues = !image.alt || !image.title || (!image.width || !image.height);

  imageElement.innerHTML = `
    <img
      src="${image.src}"
      alt="${image.alt || 'No alt text'}"
      class="w-16 h-16 object-cover rounded flex-shrink-0 bg-gray-200"
      onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22%23ccc%22><rect width=%2224%22 height=%2224%22/><text x=%2212%22 y=%2216%22 text-anchor=%22middle%22 font-size=%228%22 fill=%22%23999%22>?</text></svg>'"
    >
    <div class="flex-1 min-w-0 text-sm">
      <p class="text-gray-500 truncate text-xs">${image.src}</p>
      ${image.alt
        ? `<p class="text-gray-700"><span class="font-medium">Alt:</span> ${image.alt}</p>`
        : '<p class="text-red-500 font-medium">Missing alt text</p>'}
      ${image.width && image.height
        ? `<p class="text-gray-600">${image.width} x ${image.height}px</p>`
        : '<p class="text-yellow-600">No dimensions</p>'}
      <div class="flex gap-2 mt-1">
        <span class="text-xs px-1.5 py-0.5 rounded ${image.loading === 'lazy' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}">
          ${image.loading || 'auto'}
        </span>
        <span class="text-xs px-1.5 py-0.5 rounded ${['webp', 'avif'].includes(image.format) ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}">
          ${image.format}
        </span>
      </div>
    </div>
  `;

  return imageElement;
}

function shouldRenderImage(image, filter) {
  switch (filter) {
    case 'withoutAlt':
      return !image.alt;
    case 'withoutTitle':
      return !image.title;
    case 'withoutSize':
      return !image.width || !image.height;
    case 'loadingEager':
      return image.loading === 'eager' || image.loading === 'auto';
    case 'loadingLazy':
      return image.loading === 'lazy';
    case 'nextGenFormat':
      return ['webp', 'avif'].includes(image.format);
    default:
      return true;
  }
}
