// Background service worker - routes messages between popup and content script

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getPageData') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs[0]?.id) {
        sendResponse({ error: 'No active tab found' });
        return;
      }

      chrome.tabs.sendMessage(tabs[0].id, { action: 'getPageData' }, (response) => {
        if (chrome.runtime.lastError) {
          // Content script might not be injected yet, try injecting it
          chrome.scripting.executeScript({
            target: { tabId: tabs[0].id },
            files: ['contentScript.js']
          }).then(() => {
            // Retry the message after injection
            chrome.tabs.sendMessage(tabs[0].id, { action: 'getPageData' }, sendResponse);
          }).catch(err => {
            sendResponse({ error: 'Cannot analyze this page' });
          });
        } else {
          sendResponse(response);
        }
      });
    });
    return true; // Keep channel open for async response
  }
});
