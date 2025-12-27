// Headers section

export function loadHeaders(headers) {
  const headersList = document.getElementById('headers-list');
  if (!headersList) return;

  headersList.innerHTML = '';

  if (!headers || headers.length === 0) {
    headersList.innerHTML = '<p class="text-gray-500">No headers found on this page.</p>';
    return;
  }

  const headerCounts = { h1: 0, h2: 0, h3: 0, h4: 0, h5: 0, h6: 0 };
  const headerStructure = createHeaderStructure(headers);

  // Create header structure visualization
  const structureElement = document.createElement('div');
  structureElement.className = 'mb-6 space-y-1';
  renderHeaderStructure(headerStructure, structureElement, headerCounts);
  headersList.appendChild(structureElement);

  // Create header count summary
  const summaryElement = createHeaderSummary(headerCounts);
  headersList.appendChild(summaryElement);
}

function createHeaderStructure(headers) {
  const structure = [];
  const stack = [{ level: 0, children: structure }];

  headers.forEach(header => {
    const level = parseInt(header.tag.slice(1));
    const node = { tag: header.tag, text: header.text, children: [] };

    while (stack[stack.length - 1].level >= level) {
      stack.pop();
    }

    stack[stack.length - 1].children.push(node);
    stack.push({ level, children: node.children });
  });

  return structure;
}

function renderHeaderStructure(structure, parentElement, headerCounts, level = 0) {
  structure.forEach(header => {
    const headerElement = document.createElement('div');
    headerElement.className = 'flex items-start';
    headerElement.style.paddingLeft = `${level * 16}px`;

    const tagLevel = parseInt(header.tag.slice(1));
    const tagColors = {
      1: 'bg-indigo-100 text-indigo-700',
      2: 'bg-blue-100 text-blue-700',
      3: 'bg-green-100 text-green-700',
      4: 'bg-yellow-100 text-yellow-700',
      5: 'bg-orange-100 text-orange-700',
      6: 'bg-red-100 text-red-700'
    };

    headerElement.innerHTML = `
      <span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${tagColors[tagLevel]} mr-2 flex-shrink-0">
        ${header.tag}
      </span>
      <span class="text-sm text-gray-700 break-words">${header.text || '<em class="text-gray-400">empty</em>'}</span>
    `;

    parentElement.appendChild(headerElement);
    headerCounts[header.tag.toLowerCase()]++;

    if (header.children.length > 0) {
      renderHeaderStructure(header.children, parentElement, headerCounts, level + 1);
    }
  });
}

function createHeaderSummary(headerCounts) {
  const summaryElement = document.createElement('div');
  summaryElement.className = 'mt-6 p-4 bg-gray-50 rounded-lg';

  summaryElement.innerHTML = `
    <h3 class="text-sm font-medium text-gray-900 mb-3">Header Count</h3>
    <div class="grid grid-cols-6 gap-2 text-center">
      ${Object.entries(headerCounts).map(([tag, count]) => `
        <div class="p-2 rounded ${count === 0 ? 'bg-red-50 text-red-600' : 'bg-white border border-gray-200'}">
          <div class="text-xs font-medium uppercase">${tag}</div>
          <div class="text-lg font-semibold">${count}</div>
        </div>
      `).join('')}
    </div>
  `;

  return summaryElement;
}
