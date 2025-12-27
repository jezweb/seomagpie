// Schema/Structured Data section

export function loadSchema(schemas) {
  const schemaList = document.getElementById('schema-list');
  if (!schemaList) return;

  schemaList.innerHTML = '';

  if (!schemas || schemas.length === 0) {
    schemaList.innerHTML = `
      <div class="p-4 bg-yellow-50 text-yellow-700 rounded-lg">
        <p class="font-medium">No structured data found</p>
        <p class="text-sm mt-1">Consider adding JSON-LD schema markup for better search visibility.</p>
        <a href="https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data"
           target="_blank"
           class="text-sm text-blue-600 hover:underline mt-2 inline-block">
          Learn about structured data
        </a>
      </div>
    `;
    return;
  }

  schemas.forEach((schema, index) => {
    const schemaElement = document.createElement('div');
    schemaElement.className = 'mb-4 p-4 bg-gray-50 rounded-lg';

    if (schema.error) {
      schemaElement.innerHTML = `
        <div class="flex items-center text-red-600">
          <span class="font-medium">${schema.type}</span>
          <span class="ml-2 text-sm">- ${schema.error}</span>
        </div>
      `;
    } else if (schema.type === 'JSON-LD') {
      const schemaType = getSchemaType(schema.data);
      schemaElement.innerHTML = `
        <div class="flex items-center justify-between mb-2">
          <span class="font-medium text-green-600">${schema.type}</span>
          <span class="text-sm bg-green-100 text-green-700 px-2 py-1 rounded">${schemaType}</span>
        </div>
        <details class="mt-2">
          <summary class="text-sm text-gray-600 cursor-pointer hover:text-gray-800">View raw data</summary>
          <pre class="mt-2 p-2 bg-gray-100 rounded text-xs overflow-x-auto">${JSON.stringify(schema.data, null, 2)}</pre>
        </details>
      `;
    } else if (schema.type === 'Microdata') {
      schemaElement.innerHTML = `
        <div class="flex items-center justify-between mb-2">
          <span class="font-medium text-blue-600">${schema.type}</span>
          <span class="text-sm bg-blue-100 text-blue-700 px-2 py-1 rounded">${schema.count} items</span>
        </div>
        ${schema.types.length > 0 ? `
          <div class="mt-2">
            <p class="text-sm text-gray-600">Types found:</p>
            <ul class="text-sm mt-1">
              ${schema.types.map(t => `<li class="text-gray-700">- ${t}</li>`).join('')}
            </ul>
          </div>
        ` : ''}
      `;
    }

    schemaList.appendChild(schemaElement);
  });

  // Add validation link
  const validationLink = document.createElement('div');
  validationLink.className = 'mt-4 p-3 bg-blue-50 rounded-lg';
  validationLink.innerHTML = `
    <a href="https://search.google.com/test/rich-results"
       target="_blank"
       class="text-blue-600 hover:underline text-sm font-medium">
      Test with Google Rich Results Tool
    </a>
  `;
  schemaList.appendChild(validationLink);
}

function getSchemaType(data) {
  if (Array.isArray(data)) {
    return data.map(d => d['@type'] || 'Unknown').join(', ');
  }
  return data['@type'] || 'Unknown';
}
