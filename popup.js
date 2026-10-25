document.addEventListener('DOMContentLoaded', () => {
  const copyBtn = document.getElementById('copy-transcript');
  const statusMessage = document.getElementById('status-message');
  
  // Make sure popup is focused to help with clipboard operations
  window.focus();
  document.body.focus();

  // Check if we're on a YouTube video page
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const currentUrl = tabs[0].url;
    if (!currentUrl.includes('youtube.com/watch')) {
      statusMessage.textContent = 'Please open a YouTube video to use this extension';
      statusMessage.classList.add('error');
      copyBtn.disabled = true;
      return;
    }

    copyBtn.addEventListener('click', async () => {
      try {
        // Send message to content script to get and copy the transcript
        copyBtn.disabled = true;
        statusMessage.textContent = 'Copying transcript...';
        statusMessage.classList.remove('success', 'error');

        // Check if content script is ready by sending a test message
        try {
          const response = await chrome.tabs.sendMessage(tabs[0].id, { action: 'copyTranscript' });
          
          if (response && response.success) {
            statusMessage.textContent = 'Transcript copied to clipboard!';
            statusMessage.classList.add('success');
          } else {
            // Handle specific error messages for better user feedback
            let errorMessage = response?.message || 'Failed to copy transcript';
            
            // Handle case where fallback UI is shown in content script
            if (errorMessage.includes('use the text box') || 
                errorMessage.includes('press Ctrl+C') ||
                errorMessage.includes('manually')) {
              statusMessage.textContent = errorMessage;
              statusMessage.classList.add('warning'); // Use warning instead of error
            } else if (errorMessage.includes('clipboard permission') || 
                errorMessage.includes('NotAllowedError') ||
                errorMessage.includes('secure context')) {
              errorMessage = 'Clipboard access denied. Please allow clipboard access for this site.';
              statusMessage.textContent = errorMessage;
              statusMessage.classList.add('error');
            } else if (errorMessage.includes('not available for this video')) {
              errorMessage = 'Transcript not available for this video.';
              statusMessage.textContent = errorMessage;
              statusMessage.classList.add('error');
            } else {
              statusMessage.textContent = errorMessage;
              statusMessage.classList.add('error');
            }
            
            console.error('Content script response error:', response);
          }
        } catch (msgError) {
          console.error('Error sending message to content script:', msgError);
          
          // The content script might not be loaded yet, try injecting it
          if (msgError.toString().includes('Cannot establish connection') || 
              msgError.toString().includes('Receiving end does not exist')) {
            
            statusMessage.textContent = 'Initializing extension...';
            
            try {
              // Reload the content script
              await chrome.scripting.executeScript({
                target: { tabId: tabs[0].id },
                files: ['content.js']
              });
              
              // Try again after a short delay
              setTimeout(async () => {
                try {
                  const retryResponse = await chrome.tabs.sendMessage(tabs[0].id, { action: 'copyTranscript' });
                  
                  if (retryResponse && retryResponse.success) {
                    statusMessage.textContent = 'Transcript copied to clipboard!';
                    statusMessage.classList.add('success');
                  } else {
                    // Handle specific error messages
                    let errorMessage = retryResponse?.message || 'Failed to copy transcript';
                    
                    if (errorMessage.includes('use the text box') || 
                        errorMessage.includes('press Ctrl+C') ||
                        errorMessage.includes('manually')) {
                      statusMessage.textContent = errorMessage;
                      statusMessage.classList.add('warning'); // Use warning class
                    } else if (errorMessage.includes('clipboard permission') || 
                        errorMessage.includes('NotAllowedError') ||
                        errorMessage.includes('secure context')) {
                      errorMessage = 'Clipboard access denied. Please allow clipboard access for this site.';
                      statusMessage.textContent = errorMessage;
                      statusMessage.classList.add('error');
                    } else if (errorMessage.includes('not available for this video')) {
                      errorMessage = 'Transcript not available for this video.';
                      statusMessage.textContent = errorMessage;
                      statusMessage.classList.add('error');
                    } else {
                      statusMessage.textContent = errorMessage;
                      statusMessage.classList.add('error');
                    }
                  }
                } catch (retryError) {
                  statusMessage.textContent = 'Error: Could not access transcript. Try refreshing the page.';
                  statusMessage.classList.add('error');
                  console.error('Retry error:', retryError);
                } finally {
                  copyBtn.disabled = false;
                }
              }, 1000);
              return; // Exit early as we'll handle enabling the button in the callback
            } catch (injectError) {
              console.error('Error injecting content script:', injectError);
              statusMessage.textContent = 'Error: Could not initialize extension. Try refreshing the page.';
              statusMessage.classList.add('error');
            }
          } else {
            statusMessage.textContent = 'Error: ' + (msgError.message || 'Cannot access transcript');
            statusMessage.classList.add('error');
          }
        }
      } catch (error) {
        statusMessage.textContent = 'Error: ' + (error.message || 'Unknown error occurred');
        statusMessage.classList.add('error');
        console.error('Error in click handler:', error);
      } finally {
        copyBtn.disabled = false;
      }
    });
  });
}); 