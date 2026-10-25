// Save options to Chrome storage
function saveOptions() {
  const removeTimestamps = document.getElementById('remove-timestamps').checked;
  const includeVideoTitle = document.getElementById('include-video-title').checked;
  const includeVideoUrl = document.getElementById('include-video-url').checked;
  const showNotification = document.getElementById('show-notification').checked;
  
  chrome.storage.sync.set(
    {
      removeTimestamps: removeTimestamps,
      includeVideoTitle: includeVideoTitle,
      includeVideoUrl: includeVideoUrl,
      showNotification: showNotification
    },
    () => {
      // Update status to let user know options were saved
      const status = document.getElementById('status-message');
      status.textContent = 'Options saved!';
      status.classList.add('success');
      status.style.display = 'block';
      
      setTimeout(() => {
        status.style.display = 'none';
      }, 3000);
    }
  );
}

// Restore options from Chrome storage
function restoreOptions() {
  chrome.storage.sync.get(
    {
      // Default values
      removeTimestamps: true,
      includeVideoTitle: false,
      includeVideoUrl: false,
      showNotification: true
    },
    (items) => {
      document.getElementById('remove-timestamps').checked = items.removeTimestamps;
      document.getElementById('include-video-title').checked = items.includeVideoTitle;
      document.getElementById('include-video-url').checked = items.includeVideoUrl;
      document.getElementById('show-notification').checked = items.showNotification;
    }
  );
}

// Event listeners
document.addEventListener('DOMContentLoaded', restoreOptions);
document.getElementById('save-options').addEventListener('click', saveOptions); 