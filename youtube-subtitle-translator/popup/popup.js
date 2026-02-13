function updateStatus(message) {
    const status = document.getElementById('status');
    status.textContent += `${message}\n`;
    status.scrollTop = status.scrollHeight;
}

function displayUrl(url) {
    const status = document.getElementById('status');
    status.textContent = `YouTube URL: ${url}\n${status.textContent}`;
}

function displaySubtitles(subtitles) {
    const subtitleDiv = document.getElementById('subtitles');
    subtitleDiv.textContent = "Subtitles:\n" + subtitles.map(sub => 
        sub.start ? `${(sub.start / 1000).toFixed(3)}s - ${(sub.end / 1000).toFixed(3)}s: ${sub.text}` : `Pending: ${sub.text}`
    ).join('\n');
}

document.getElementById('start').addEventListener('click', () => {
    const startBtn = document.getElementById('start');
    const stopBtn = document.getElementById('stop');

    document.getElementById('status').textContent = "";
    document.getElementById('subtitles').textContent = "";
    updateStatus("Step 1: Sending start request...");

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        chrome.tabs.sendMessage(tabs[0].id, { action: "start" }, (response) => {
            if (chrome.runtime.lastError) {
                updateStatus(`Error: ${chrome.runtime.lastError.message}`);
            } else if (response && response.status === "success") {
                updateStatus("Step 5: Audio playback started.");
                startBtn.disabled = true;
                stopBtn.disabled = false;
            } else {
                updateStatus(`Error: ${response ? response.error : "Unknown error"}`);
            }
        });
    });
});

document.getElementById('stop').addEventListener('click', () => {
    const startBtn = document.getElementById('start');
    const stopBtn = document.getElementById('stop');

    updateStatus("Stopping audio...");

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        chrome.tabs.sendMessage(tabs[0].id, { action: "stop" }, (response) => {
            updateStatus("Audio stopped.");
            startBtn.disabled = false;
            stopBtn.disabled = true;
        });
    });
});

chrome.runtime.onMessage.addListener((message) => {
    if (message.action === "status") {
        updateStatus(message.message);
    } else if (message.action === "url") {
        displayUrl(message.url);
    } else if (message.action === "subtitles") {
        displaySubtitles(message.subtitles);
    }
});