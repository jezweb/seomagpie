// Summary/Overview section

export function loadSummary(summaryData) {
  if (!summaryData) return;

  // Update basic elements
  const elements = [
    { id: 'page-title', text: summaryData.title, fallback: 'No title found' },
    { id: 'title-length', text: `${summaryData.titleLength || 0} characters` },
    { id: 'page-description', text: summaryData.description, fallback: 'No description found' },
    { id: 'description-length', text: `${summaryData.descriptionLength || 0} characters` },
    { id: 'page-keywords', text: summaryData.keywords, fallback: 'No keywords specified' },
    { id: 'page-canonical', text: summaryData.canonical, fallback: 'No canonical URL' },
    { id: 'page-robots', text: summaryData.robots, fallback: 'No robots directive' },
    { id: 'page-lang', text: summaryData.lang, fallback: 'Not specified' }
  ];

  elements.forEach(({ id, text, fallback }) => {
    const element = document.getElementById(id);
    if (element) {
      element.textContent = text || fallback;
      // Add visual indicator for missing values
      if (!text && fallback) {
        element.classList.add('text-yellow-600');
      }
    }
  });

  // Update title progress bar
  updateProgressBar('title-progress', summaryData.titleLength, 10, 60);

  // Update description progress bar
  updateProgressBar('description-progress', summaryData.descriptionLength, 50, 160);
}

function updateProgressBar(id, length, min, max) {
  const progressBar = document.getElementById(id);
  if (!progressBar) return;

  let percentage = 0;
  let color = 'bg-gray-300';

  if (length > 0) {
    if (length < min) {
      // Too short - show partial red
      percentage = (length / min) * 50;
      color = 'bg-red-500';
    } else if (length <= max) {
      // Good range - show green
      percentage = 50 + ((length - min) / (max - min)) * 50;
      color = 'bg-green-500';
    } else {
      // Too long - show yellow/orange
      percentage = 100;
      color = 'bg-yellow-500';
    }
  }

  progressBar.style.width = `${Math.min(100, percentage)}%`;
  progressBar.className = `h-2 ${color} rounded-full transition-all`;
}
