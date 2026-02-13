// utils.js
const USER_AGENTS = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.114 Safari/537.36',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.101 Safari/537.36'
];

window.getRandomUserAgent = function() {
    return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
};

window.sendStatus = function(message) {
    const logMessage = `[Subtitle Extension] ${message}`;
    console.log(logMessage);
    chrome.runtime.sendMessage({ action: "status", message: logMessage });
};

window.getVideoId = function() {
    const url = window.location.href;
    const match = url.match(/[?&]v=([^&#]*)/);
    return match ? match[1] : null;
};