// content.js
window.isPlaying = false;

function monitorVideoChanges() {
    let lastVideoId = getVideoId();
    const observer = new MutationObserver(() => {
        const newVideoId = getVideoId();
        const videoElement = document.querySelector('video');
        if (newVideoId && (newVideoId !== lastVideoId || (videoElement && !document.getElementById('play-subtitles-btn')))) {
            sendStatus(`Detected video change or new video load: ${lastVideoId} -> ${newVideoId}`);
            stopPlayback(); // This will remove the ad if present
            lastVideoId = newVideoId;
            injectPlaySubtitlesButton();
        }
    });

    observer.observe(document.body, { childList: true, subtree: true });
    sendStatus("Started monitoring video changes");

    setInterval(() => {
        if (getVideoId() && document.querySelector('ytd-watch-metadata #top-level-buttons-computed') && !document.getElementById('play-subtitles-btn')) {
            sendStatus("Button missing, reinjecting...");
            injectPlaySubtitlesButton();
        }
    }, 2000);
}

function initialize() {
    sendStatus("Initializing extension...");
    initializeSubtitleContainer();
    initializeAudioPlayer();
    injectPlaySubtitlesButton();
    monitorVideoChanges();
}

initialize();

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    switch (message.action) {
        case "start":
            startPlayback().then(sendResponse);
            return true;
        case "stop":
            sendResponse(stopPlayback());
            break;
        case "getLanguage":
            sendResponse({ lang: currentLangCode });
            break;
        case "setLanguage":
            currentLangCode = message.lang || 'en';
            sendStatus(`Language set to: ${currentLangCode}`);
            chrome.runtime.sendMessage({ action: "language", lang: currentLangCode });
            sendResponse({ status: "language updated" });
            break;
        default:
            sendResponse({ status: "unknown action" });
    }
    return false;
});