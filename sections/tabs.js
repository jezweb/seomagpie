// Tab navigation

export function initializeTabs() {
  const tabs = document.querySelectorAll('[role="tab"]');
  const tabContents = document.querySelectorAll('[role="tabpanel"]');

  // Set initial active tab
  const firstTab = tabs[0];
  if (firstTab) {
    setActiveTab(tabs, tabContents, firstTab);
  }

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      setActiveTab(tabs, tabContents, tab);
    });
  });
}

function setActiveTab(tabs, tabContents, activeTab) {
  // Update tab styles
  tabs.forEach(tab => {
    tab.classList.remove('text-indigo-600', 'border-indigo-600', 'border-b-2');
    tab.classList.add('text-gray-500', 'border-transparent');
    tab.setAttribute('aria-selected', 'false');
  });

  activeTab.classList.remove('text-gray-500', 'border-transparent');
  activeTab.classList.add('text-indigo-600', 'border-indigo-600', 'border-b-2');
  activeTab.setAttribute('aria-selected', 'true');

  // Update content visibility
  tabContents.forEach(content => content.classList.add('hidden'));

  const activeContentId = activeTab.id.replace('-tab', '-content');
  const activeContent = document.getElementById(activeContentId);
  if (activeContent) {
    activeContent.classList.remove('hidden');
  }
}
