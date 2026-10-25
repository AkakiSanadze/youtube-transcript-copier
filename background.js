// Background script for YouTube Transcript Copier
chrome.runtime.onInstalled.addListener(() => {
  console.log('YouTube Transcript Copier extension installed');
});

// Open options page on installation
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.runtime.openOptionsPage();
  }
});

// Handle messages from content script or popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Background script received message:', request.action);
  
  if (request.action === 'copyTextFromBackground') {
    // Try to copy text from background script context
    copyTextFromBackground(request.text)
      .then(result => {
        console.log('Background copy result:', result);
        sendResponse(result);
      })
      .catch(error => {
        console.error('Background copy error:', error);
        sendResponse({
          success: false,
          message: error.message || 'Error copying from background'
        });
      });
    
    return true; // Keep the messaging channel open for async response
  }
  
  // For future extension functionality
  if (request.action === 'log') {
    console.log('Extension log:', request.message);
  }
  
  return false; // Async response not needed
});

// Function to copy text from background script context
async function copyTextFromBackground(text) {
  console.log('Attempting to copy from background, text length:', text?.length);
  
  try {
    // Try to use Clipboard API in background context
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        return { success: true };
      } catch (clipboardError) {
        console.error('Direct clipboard error:', clipboardError);
        
        // Try alternate approach for Chrome extensions - create an offscreen document
        if (chrome.offscreen) {
          try {
            await createOffscreenDocument();
            await chrome.runtime.sendMessage({ target: 'offscreen', text: text });
            return { success: true };
          } catch (offscreenError) {
            console.error('Offscreen document error:', offscreenError);
            throw offscreenError;
          }
        }
        
        throw clipboardError;
      }
    }
    
    // If Clipboard API is not available
    return { 
      success: false, 
      message: 'Clipboard API not available in background context'
    };
  } catch (error) {
    console.error('Background clipboard error:', error);
    return { 
      success: false, 
      message: error.message || 'Failed to copy text from background'
    };
  }
}

// Create an offscreen document for clipboard access (used in MV3)
async function createOffscreenDocument() {
  // Check if we already have an offscreen document
  if (await chrome.offscreen.hasDocument()) return;
  
  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['CLIPBOARD'],
    justification: 'Write text to the clipboard'
  });
} 