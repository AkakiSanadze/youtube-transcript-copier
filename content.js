// Listen for messages from the popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'copyTranscript') {
    getAndCopyTranscript()
      .then(result => sendResponse(result))
      .catch(error => sendResponse({ 
        success: false, 
        message: error.message || 'Failed to copy transcript' 
      }));
    
    return true; // Required for async sendResponse
  }
});

// Function to get and copy the transcript
async function getAndCopyTranscript() {
  try {
    // Get video ID from URL
    const videoId = getVideoIdFromURL();
    if (!videoId) {
      throw new Error('Could not determine video ID');
    }
    
    console.log('Getting transcript for video ID:', videoId);
    
    // Get transcript directly using YouTube's API
    const transcriptText = await getTranscriptDirectly(videoId);
    
    if (!transcriptText) {
      throw new Error('Could not find transcript content');
    }
    
    // SKIP the background script approach entirely to avoid messaging issues
    console.log('Using direct clipboard API access');
    
    // Try direct execCommand first (most reliable in content scripts)
    try {
      // Simple vanilla JS approach with minimal DOM manipulation
      const tempInput = document.createElement('textarea');
      tempInput.setAttribute('readonly', '');
      tempInput.value = transcriptText.substring(0, 500000); // Limit size
      tempInput.style.cssText = 'position:absolute;left:-9999px;';
      document.body.appendChild(tempInput);
      
      // Small delay for DOM to stabilize
      await new Promise(resolve => setTimeout(resolve, 50));
      
      // Focus and select without trying to modify selection
      tempInput.focus();
      tempInput.select();
      
      const success = document.execCommand('copy');
      document.body.removeChild(tempInput);
      
      if (success) {
        console.log('Copied with execCommand');
        return { success: true };
      }
    } catch (e) {
      console.error('Basic clipboard approach failed:', e);
    }
    
    // Fallback to navigator.clipboard with proper error handling
    try {
      // Only try this if we're in a secure context
      if (window.isSecureContext && navigator.clipboard) {
        await navigator.clipboard.writeText(transcriptText);
        console.log('Copied with clipboard API');
        return { success: true };
      }
    } catch (e) {
      console.error('Clipboard API failed:', e);
      
      // Handle specific DOMException without trying to inspect it too much
      // This avoids potential further exceptions
      if (e.name === 'DOMException' || e.toString().includes('DOMException')) {
        console.log('Got DOMException, trying alternative method');
        try {
          // Use an iframe to isolate the clipboard operation
          const iframe = document.createElement('iframe');
          iframe.style.display = 'none';
          document.body.appendChild(iframe);
          
          // Write to the iframe document
          iframe.contentDocument.body.textContent = transcriptText;
          
          // Select the text in the iframe
          const range = iframe.contentDocument.createRange();
          range.selectNode(iframe.contentDocument.body);
          
          const selection = iframe.contentWindow.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
          
          // Execute copy command in iframe context
          const success = iframe.contentDocument.execCommand('copy');
          document.body.removeChild(iframe);
          
          if (success) {
            console.log('Copied with iframe method');
            return { success: true };
          }
        } catch (iframeError) {
          console.error('iframe method failed:', iframeError);
        }
      }
    }
    
    // Last resort method if all else fails: Tell user to use keyboard shortcut
    console.log('All automatic clipboard methods failed, showing manual instructions');
    
    // Pre-select the text so user can easily press Ctrl+C/Cmd+C
    try {
      // Create a visible textarea with the transcript that user can manually copy from
      const manualTextarea = document.createElement('textarea');
      manualTextarea.value = transcriptText;
      manualTextarea.style.cssText = 'position:fixed;top:10%;left:10%;width:80%;height:80%;z-index:9999;padding:20px;font-family:Arial;font-size:14px;background:white;color:black;border:1px solid #ccc;box-shadow:0 0 10px rgba(0,0,0,0.3);resize:none;';
      document.body.appendChild(manualTextarea);
      
      // Select the text
      manualTextarea.focus();
      manualTextarea.select();
      
      // Add close button
      const closeButton = document.createElement('button');
      closeButton.textContent = '✕ Close';
      closeButton.style.cssText = 'position:fixed;top:10%;right:10%;margin-top:-30px;z-index:10000;padding:5px 10px;background:#f44336;color:white;border:none;border-radius:3px;cursor:pointer;';
      document.body.appendChild(closeButton);
      
      closeButton.addEventListener('click', () => {
        document.body.removeChild(manualTextarea);
        document.body.removeChild(closeButton);
      });
      
      // Auto-close after 30 seconds
      setTimeout(() => {
        if (document.body.contains(manualTextarea)) {
          document.body.removeChild(manualTextarea);
        }
        if (document.body.contains(closeButton)) {
          document.body.removeChild(closeButton);
        }
      }, 30000);
    } catch (e) {
      console.error('Manual selection fallback failed:', e);
    }
    
    return { 
      success: false, 
      message: 'Could not automatically copy. Please use the text box to copy manually (Ctrl+C/Cmd+C).'
    };
  } catch (error) {
    console.error('Error in getAndCopyTranscript:', error);
    return { success: false, message: error.message };
  }
}

// Function to get video ID from URL
function getVideoIdFromURL() {
  const url = window.location.href;
  const urlParams = new URLSearchParams(window.location.search);
  return urlParams.get('v');
}

// Function to get transcript directly from YouTube's innertube API
async function getTranscriptDirectly(videoId) {
  try {
    // First, try getting transcript from the DOM if it's already loaded
    const transcriptFromDOM = await extractTranscriptFromDOM();
    if (transcriptFromDOM) {
      console.log('Successfully extracted transcript from DOM');
      return transcriptFromDOM;
    }
    
    console.log('DOM transcript not found, trying to extract from existing elements');
    
    // If not found in DOM, try extracting from the page's innertube data
    const innertubeData = getInnertubeApiContext();
    if (!innertubeData) {
      console.log('Could not find innertube API context, trying DOM methods');
      // If still can't get data, try the DOM methods as a fallback
      return await fallbackTranscriptExtraction();
    }
    
    const { apiKey, context } = innertubeData;
    
    // Check if we have the necessary data before proceeding
    if (!apiKey || !context || !videoId) {
      console.log('Missing required data for API request, trying fallback');
      return await fallbackTranscriptExtraction();
    }
    
    // Construct the request to get transcript
    try {
      // Set up a timeout for the fetch request
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout
      
      const response = await fetch(`https://www.youtube.com/youtubei/v1/get_transcript?key=${apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          context: context,
          videoId: videoId
        }),
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        console.log('YouTube API response not OK:', response.status);
        throw new Error('Failed to fetch transcript from YouTube API');
      }
      
      const data = await response.json();
      
      // Extract transcript segments
      let transcript = '';
      if (data.actions && data.actions[0].updateEngagementPanelAction) {
        const content = data.actions[0].updateEngagementPanelAction.content;
        if (content && content.transcriptRenderer && content.transcriptRenderer.body) {
          const segments = content.transcriptRenderer.body.transcriptBodyRenderer.cueGroups;
          
          // Process each segment
          transcript = segments.map(group => {
            const cue = group.transcriptCueGroupRenderer.cues[0].transcriptCueRenderer;
            return cue.cue.simpleText;
          }).join('\n');
        }
      }
      
      if (!transcript) {
        // Try alternative processing of the response
        console.log('Using alternative transcript processing method');
        transcript = processTranscriptResponse(data);
      }
      
      if (transcript) {
        return transcript;
      }
    } catch (apiError) {
      console.error('API request error:', apiError);
      
      // Handle specific API error types
      if (apiError.name === 'AbortError') {
        console.log('API request timed out');
      } else if (apiError.name === 'TypeError' && apiError.message.includes('NetworkError')) {
        console.log('Network error, possibly CORS related');
      }
      
      // Continue to fallback methods
    }
    
    // If API method fails, try fallback method
    return await fallbackTranscriptExtraction();
  } catch (error) {
    console.error('Error getting transcript directly:', error);
    // Try fallback method if direct method fails
    return await fallbackTranscriptExtraction();
  }
}

// Extract innertube API context from the page
function getInnertubeApiContext() {
  try {
    // YouTube stores the API data in a global ytcfg object
    if (window.ytcfg && window.ytcfg.data_) {
      const apiKey = window.ytcfg.data_.INNERTUBE_API_KEY;
      const context = {
        client: {
          clientName: window.ytcfg.data_.INNERTUBE_CLIENT_NAME,
          clientVersion: window.ytcfg.data_.INNERTUBE_CLIENT_VERSION,
        }
      };
      return { apiKey, context };
    }
    
    // Try alternative method for older YouTube versions
    for (const key in window) {
      if (key.startsWith('ytcfg')) {
        const config = window[key];
        if (config && config.data && config.data.INNERTUBE_API_KEY) {
          const apiKey = config.data.INNERTUBE_API_KEY;
          const context = {
            client: {
              clientName: config.data.INNERTUBE_CLIENT_NAME,
              clientVersion: config.data.INNERTUBE_CLIENT_VERSION,
            }
          };
          return { apiKey, context };
        }
      }
    }
    
    // If we still haven't found it, try looking in the window.yt object
    if (window.yt && window.yt.config_ && window.yt.config_.INNERTUBE_API_KEY) {
      const apiKey = window.yt.config_.INNERTUBE_API_KEY;
      const context = {
        client: {
          clientName: window.yt.config_.INNERTUBE_CLIENT_NAME || 'WEB',
          clientVersion: window.yt.config_.INNERTUBE_CLIENT_VERSION || '2.20230331.00.00',
        }
      };
      return { apiKey, context };
    }
    
    return null;
  } catch (error) {
    console.error('Error extracting innertube context:', error);
    return null;
  }
}

// Process the transcript response data
function processTranscriptResponse(data) {
  try {
    // Look for transcript data in different locations based on YouTube's response structure
    if (data && data.responseContext) {
      // Try to find transcript renderer
      let transcriptRenderer = null;
      
      // Check for the transcript data in various locations in the response
      if (data.actions && data.actions[0].updateEngagementPanelAction) {
        const content = data.actions[0].updateEngagementPanelAction.content;
        if (content && content.transcriptRenderer) {
          transcriptRenderer = content.transcriptRenderer;
        }
      }
      
      // Alternative location
      if (!transcriptRenderer && data.contents) {
        // Navigate through possible nested structures
        const searchForTranscript = (obj) => {
          if (!obj || typeof obj !== 'object') return null;
          
          if (obj.transcriptRenderer) return obj.transcriptRenderer;
          
          for (const key in obj) {
            if (typeof obj[key] === 'object') {
              const found = searchForTranscript(obj[key]);
              if (found) return found;
            }
          }
          
          return null;
        };
        
        transcriptRenderer = searchForTranscript(data.contents);
      }
      
      if (transcriptRenderer) {
        // Extract transcript segments
        let segments = [];
        
        // Handle different transcript data structures
        if (transcriptRenderer.body && transcriptRenderer.body.transcriptBodyRenderer) {
          const cueGroups = transcriptRenderer.body.transcriptBodyRenderer.cueGroups;
          
          if (cueGroups) {
            segments = cueGroups.map(group => {
              const cue = group.transcriptCueGroupRenderer.cues[0].transcriptCueRenderer;
              return cue.cue.simpleText;
            });
          }
        }
        
        if (segments.length > 0) {
          return segments.join('\n');
        }
      }
    }
    
    return null;
  } catch (error) {
    console.error('Error processing transcript response:', error);
    return null;
  }
}

// Extract transcript from DOM if it's already loaded
async function extractTranscriptFromDOM() {
  try {
    // Get user options for formatting
    const options = await getOptions();
    
    // Try different DOM selectors to find transcript segments
    const selectors = [
      // Specific transcript segment selectors
      'ytd-transcript-segment-renderer',
      'ytd-transcript-segment-renderer > div.segment-text',
      'ytd-transcript-segment-renderer .segment-timestamp + yt-formatted-string',
      'ytd-transcript-segment-renderer .cue-text',
      'ytd-transcript-body-renderer yt-formatted-string.segment-text',
      // Less specific selectors as fallbacks
      '.ytd-transcript-segment-renderer',
      '.segment-text',
      '.cue-text',
      '.text'
    ];
    
    for (const selector of selectors) {
      const elements = document.querySelectorAll(selector);
      if (elements.length > 0) {
        console.log(`Found ${elements.length} transcript segments with selector: ${selector}`);
        
        // Extract and filter the transcript text
        const segments = Array.from(elements)
          .map(element => {
            // Try different ways to get the text content
            let text = '';
            
            // For segment renderer elements, get only the text part, not the timestamp
            if (selector === 'ytd-transcript-segment-renderer') {
              const textElement = element.querySelector('.segment-text, .cue-text');
              text = textElement ? textElement.textContent.trim() : element.textContent.trim();
            } else {
              text = element.textContent.trim();
            }
            
            // Filter out timestamps and empty content
            if (!text || /^\d+:\d+$/.test(text)) {
              return null;
            }
            
            return text;
          })
          .filter(text => text !== null);
        
        if (segments.length > 0) {
          console.log(`Extracted ${segments.length} transcript segments`);
          
          // Format the transcript text
          let transcriptText = segments.join('\n');
          
          // Apply formatting options
          if (options.removeTimestamps) {
            transcriptText = transcriptText
              .replace(/\b\d+:\d+\b/g, '') // Remove timestamps like 0:00
              .replace(/\b\d+:\d+:\d+\b/g, '') // Remove timestamps like 1:23:45
              .replace(/\s{2,}/g, ' ') // Remove extra spaces
              .replace(/^\s+/gm, '') // Remove leading spaces on each line
              .trim();
          }
          
          // Add video info if options are enabled
          let finalText = '';
          
          if (options.includeVideoTitle) {
            const videoTitle = document.querySelector(
              'h1.ytd-video-primary-info-renderer, #title yt-formatted-string'
            )?.textContent.trim();
            
            if (videoTitle) {
              finalText += `Title: ${videoTitle}\n\n`;
            }
          }
          
          if (options.includeVideoUrl) {
            finalText += `URL: ${window.location.href}\n\n`;
          }
          
          finalText += transcriptText;
          
          return finalText;
        }
      }
    }
    
    return null;
  } catch (error) {
    console.error('Error extracting transcript from DOM:', error);
    return null;
  }
}

// Fallback method to extract transcript from DOM
async function fallbackTranscriptExtraction() {
  try {
    // First try to find transcript in known page elements
    const transcriptContainers = [
      // Check all possible containers that may have transcript data
      document.querySelector('ytd-transcript-renderer'),
      document.querySelector('ytd-transcript-body-renderer'),
      document.querySelector('ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-searchable-transcript"]'),
      document.querySelector('#engagement-panel-searchable-transcript')
    ];
    
    for (const container of transcriptContainers) {
      if (container) {
        const extractedText = await extractTranscriptFromElement(container);
        if (extractedText) {
          return extractedText;
        }
      }
    }
    
    // Try different approaches to open the transcript panel
    // First check if transcript panel already exists and is visible
    const visiblePanel = document.querySelector(
      'ytd-engagement-panel-section-list-renderer[visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"]'
    );
    
    if (visiblePanel) {
      const header = visiblePanel.querySelector('#header');
      if (header && header.textContent.toLowerCase().includes('transcript')) {
        // Transcript panel is already open, extract from it
        return await extractTranscriptFromElement(visiblePanel);
      }
    }
    
    // Try to find and click various transcript buttons
    const buttons = [
      // Try to find the transcript button in various locations
      ...document.querySelectorAll('button[aria-label*="transcript" i]'),
      ...document.querySelectorAll('ytd-menu-service-item-renderer'),
      ...document.querySelectorAll('tp-yt-paper-item'),
      ...document.querySelectorAll('div.ytp-menuitem')
    ];
    
    for (const button of buttons) {
      const text = button.textContent.toLowerCase();
      if (text.includes('transcript') || text.includes('show transcript')) {
        console.log('Found transcript button, clicking it');
        button.click();
        
        // Wait for transcript panel to appear
        await new Promise(resolve => setTimeout(resolve, 1500));
        
        // Try to extract transcript after clicking
        const result = await extractTranscriptFromDOM();
        if (result) {
          return result;
        }
      }
    }
    
    // If still not found, try clicking menus to find transcript option
    const menuButtons = [
      document.querySelector('.ytp-settings-button'),
      document.querySelector('#more-button'),
      document.querySelector('yt-icon-button.ytd-menu-renderer'),
      document.querySelector('button[aria-label="More actions"]')
    ];
    
    for (const menuButton of menuButtons) {
      if (!menuButton) continue;
      
      console.log('Clicking menu button to find transcript option');
      menuButton.click();
      
      // Wait for menu to appear
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Look for transcript option in the opened menu
      const transcriptOption = Array.from(
        document.querySelectorAll('tp-yt-paper-item, ytd-menu-service-item-renderer, .ytp-menuitem')
      ).find(item => 
        item.textContent.toLowerCase().includes('transcript') || 
        item.textContent.toLowerCase().includes('show transcript')
      );
      
      if (transcriptOption) {
        console.log('Found transcript option in menu, clicking it');
        transcriptOption.click();
        
        // Wait for transcript panel to appear
        await new Promise(resolve => setTimeout(resolve, 1500));
        
        // Try to extract transcript after clicking
        const result = await extractTranscriptFromDOM();
        if (result) {
          return result;
        }
      } else {
        // Close the menu if we didn't find anything
        document.body.click();
      }
    }
    
    // Try one last method - use YouTube's transcript URL API directly
    try {
      const videoId = getVideoIdFromURL();
      if (videoId) {
        // Set up abort controller for timeout
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3000); // 3 second timeout
        
        // Attempt to get transcript directly from timedtext API
        const timedTextResponse = await fetch(
          `https://www.youtube.com/api/timedtext?lang=en&v=${videoId}`,
          { signal: controller.signal }
        );
        
        clearTimeout(timeoutId);
        
        if (timedTextResponse.ok) {
          const xmlText = await timedTextResponse.text();
          // Parse XML transcript if available
          if (xmlText && xmlText.includes('<text ')) {
            const parser = new DOMParser();
            const xmlDoc = parser.parseFromString(xmlText, 'text/xml');
            const textNodes = xmlDoc.getElementsByTagName('text');
            
            if (textNodes.length > 0) {
              const transcriptLines = Array.from(textNodes).map(node => 
                node.textContent.trim()
              ).filter(line => line);
              
              if (transcriptLines.length > 0) {
                return transcriptLines.join('\n');
              }
            }
          }
        }
        
        // If english transcript not found, try with auto-generated captions
        try {
          const autoGenController = new AbortController();
          const autoGenTimeoutId = setTimeout(() => autoGenController.abort(), 3000);
          
          const autoGenResponse = await fetch(
            `https://www.youtube.com/api/timedtext?lang=en&v=${videoId}&kind=asr`,
            { signal: autoGenController.signal }
          );
          
          clearTimeout(autoGenTimeoutId);
          
          if (autoGenResponse.ok) {
            const xmlText = await autoGenResponse.text();
            if (xmlText && xmlText.includes('<text ')) {
              const parser = new DOMParser();
              const xmlDoc = parser.parseFromString(xmlText, 'text/xml');
              const textNodes = xmlDoc.getElementsByTagName('text');
              
              if (textNodes.length > 0) {
                const transcriptLines = Array.from(textNodes).map(node => 
                  node.textContent.trim()
                ).filter(line => line);
                
                if (transcriptLines.length > 0) {
                  return transcriptLines.join('\n');
                }
              }
            }
          }
        } catch (autoGenError) {
          console.error('Error accessing auto-generated captions:', autoGenError);
        }
      }
    } catch (timedTextError) {
      console.error('Error accessing timed text API:', timedTextError);
      
      if (timedTextError.name === 'AbortError') {
        console.log('Timed text API request timed out');
      }
    }
    
    throw new Error('Could not access transcript via DOM methods');
  } catch (error) {
    console.error('Fallback transcript extraction failed:', error);
    throw new Error('Could not access transcript. It may not be available for this video.');
  }
}

// Extract transcript text from a specific element
async function extractTranscriptFromElement(element) {
  try {
    if (!element) return null;
    
    const options = await getOptions();
    
    // Look for transcript segments within the element
    const segments = Array.from(
      element.querySelectorAll('.segment-text, .cue-text, ytd-transcript-segment-renderer')
    ).map(segment => {
      // If it's a full segment renderer, get just the text part
      if (segment.tagName.toLowerCase() === 'ytd-transcript-segment-renderer') {
        const textElement = segment.querySelector('.segment-text, .cue-text');
        return textElement ? textElement.textContent.trim() : segment.textContent.trim();
      }
      return segment.textContent.trim();
    }).filter(text => text && !/^\d+:\d+$/.test(text));
    
    if (segments.length > 0) {
      let transcriptText = segments.join('\n');
      
      if (options.removeTimestamps) {
        transcriptText = transcriptText
          .replace(/\b\d+:\d+\b/g, '')
          .replace(/\b\d+:\d+:\d+\b/g, '')
          .replace(/\s{2,}/g, ' ')
          .replace(/^\s+/gm, '')
          .trim();
      }
      
      return transcriptText;
    }
    
    // If no segments found, try getting all text content as a fallback
    let rawText = element.textContent.trim();
    
    if (rawText) {
      // Clean up the text
      if (options.removeTimestamps) {
        rawText = rawText
          .replace(/\b\d+:\d+\b/g, '')
          .replace(/\b\d+:\d+:\d+\b/g, '')
          .replace(/\s{2,}/g, ' ')
          .replace(/^\s+/gm, '')
          .trim();
      }
      
      // Try to clean up navigation text and headers
      rawText = rawText
        .replace(/Show transcript|Hide transcript|Auto-generated|Full transcript|Transcript/gi, '')
        .replace(/\s{2,}/g, ' ')
        .trim();
      
      return rawText;
    }
    
    return null;
  } catch (error) {
    console.error('Error extracting transcript from element:', error);
    return null;
  }
}

// Get user options from storage
function getOptions() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(
      {
        // Default values
        removeTimestamps: true,
        includeVideoTitle: false,
        includeVideoUrl: false
      },
      (items) => {
        resolve(items);
      }
    );
  });
} 