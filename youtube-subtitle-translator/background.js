/**
 * Background script for YouTube Subtitle Translator Chrome extension.
 * Handles messaging and state management.
 * Current date: March 13, 2025 (runtime context).
 */

/** @type {string} */
let currentLanguage = 'bn';
/** @type {boolean} */
let isExtensionActive = false;

function log(message) {
    const timestamp = new Date().toLocaleTimeString();
    console.log(`[Background @ ${timestamp}] ${message}`);
}

async function sendToContentScript(message) {
    try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab) throw new Error("No active tab found");
        return await chrome.tabs.sendMessage(tab.id, message);
    } catch (error) {
        log(`Error sending message: ${error.message}`);
        throw error;
    }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    log(`Received message: ${JSON.stringify(message)}`);
    switch (message.action) {
        case "status":
            log(message.message);
            sendResponse({ received: true });
            break;
        case "start":
            isExtensionActive = true;
            sendToContentScript({ action: "start" })
                .then(response => sendResponse(response))
                .catch(error => sendResponse({ status: "error", error: error.message }));
            return true;
        case "stop":
            isExtensionActive = false;
            sendToContentScript({ action: "stop" })
                .then(response => sendResponse(response))
                .catch(error => sendResponse({ status: "error", error: error.message }));
            return true;
        case "getLanguage":
            sendResponse({ lang: currentLanguage });
            break;
        case "setLanguage":
            currentLanguage = message.lang || 'bn';
            log(`Language updated to: ${currentLanguage}`);
            sendToContentScript({ action: "setLanguage", lang: currentLanguage })
                .then(response => sendResponse(response))
                .catch(error => sendResponse({ status: "error", error: error.message }));
            return true;
        case "language":
            currentLanguage = message.lang;
            log(`Language synced: ${currentLanguage}`);
            sendResponse({ status: "language synced" });
            break;
        default:
            log(`Unknown action: ${message.action}`);
            sendResponse({ status: "unknown action" });
    }
    return false;
});

chrome.runtime.onInstalled.addListener((details) => {
    log(`Extension ${details.reason === 'install' ? 'installed' : 'updated'} to version ${chrome.runtime.getManifest().version}`);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.status === 'complete' && tab.url && tab.url.includes('youtube.com/watch')) {
        log(`YouTube page loaded: ${tab.url}`);
        if (isExtensionActive) {
            sendToContentScript({ action: "start" })
                .then(() => log("Playback restarted"))
                .catch(error => log(`Restart failed: ${error.message}`));
        } else {
            // Reset state on refresh when not active
            sendToContentScript({ action: "stop" })
                .then(() => log("State cleared on page refresh"))
                .catch(error => log(`Clear failed: ${error.message}`));
        }
    }
});