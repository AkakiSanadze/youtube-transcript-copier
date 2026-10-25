// Listen for messages from background script
chrome.runtime.onMessage.addListener(async (message) => {
  // Only handle messages targeted to the offscreen document
  if (message.target !== 'offscreen') return;
  
  console.log('Offscreen document received message');
  
  // Handle clipboard copy
  try {
    if (message.text) {
      await navigator.clipboard.writeText(message.text);
      console.log('Text copied from offscreen document');
    }
  } catch (error) {
    console.error('Offscreen clipboard error:', error);
  }
  
  // Close the offscreen document when done (optional)
  if (message.closeWhenDone) {
    chrome.runtime.sendMessage({ action: 'offscreenClosed' });
  }
}); 