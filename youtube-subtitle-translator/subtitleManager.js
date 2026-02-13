// subtitleManager.js
const API_URL = "http://127.0.0.1:5000/generate_subtitles";
const TTS_API_URL = "http://127.0.0.1:5000/api/v1/tts";
const RETRY_ATTEMPTS = 2;
const PRELOAD_BATCH_SIZE = 5;

let subtitles = [];
let isPlaying = false;
let lastPlayedIndex = -1;
let currentLangCode = 'bn';
let subtitleContainer = null;
let audioPlayer = null;
let ttsCache = [];
let animationFrameId = null;

window.initializeSubtitleContainer = function() {
    if (!subtitleContainer) {
        subtitleContainer = document.createElement('div');
        subtitleContainer.id = 'custom-subtitle-floating';
        Object.assign(subtitleContainer.style, {
            position: 'fixed',
            bottom: '20px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: '9999',
            maxWidth: '80%',
            fontFamily: '"YouTube Noto", Roboto, Arial, sans-serif',
            fontSize: '20px',
            fontWeight: '500',
            color: 'rgb(255, 255, 255)',
            backgroundColor: 'rgba(8, 8, 8, 0.75)',
            padding: '5px 10px',
            borderRadius: '3px',
            whiteSpace: 'pre-wrap',
            lineHeight: '1.2',
            textShadow: '0 0 2px rgba(0, 0, 0, 0.5)',
            textAlign: 'center',
            boxShadow: '0 2px 4px rgba(0, 0, 0, 0.3)',
            pointerEvents: 'none'
        });
        document.body.appendChild(subtitleContainer);
        sendStatus("Subtitle container initialized");
    }
};

window.initializeAudioPlayer = function() {
    if (!audioPlayer) {
        audioPlayer = document.createElement('audio');
        audioPlayer.style.display = 'none';
        audioPlayer.volume = 1.0;
        audioPlayer.preload = 'auto';
        document.body.appendChild(audioPlayer);
        audioPlayer.addEventListener('error', (e) => sendStatus(`Audio playback error: ${e.message || 'Unknown error'}`));
        audioPlayer.addEventListener('canplaythrough', () => sendStatus(`Audio fully loaded and ready at volume ${audioPlayer.volume}`));
    }
};

window.fetchSubtitles = async function(videoId) {
    sendStatus("Fetching subtitles from API...");
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ video_id: videoId, output_lang: currentLangCode })
        });
        if (!response.ok) throw new Error(`API error: ${response.status} - ${await response.text()}`);
        const data = await response.json();
        if (!data.success) throw new Error(data.error || 'Unknown error');

        currentLangCode = data.lang;
        subtitles = data.subtitles.map((sub, idx) => ({
            index: idx + 1,
            text: sub.text.replace(/\[.*?\]/g, '').trim(),
            start: sub.start * 1000,
            end: (sub.start + sub.duration) * 1000,
            lang: data.lang
        }));
        sendStatus(`Loaded ${subtitles.length} subtitles for language: ${currentLangCode}`);
        
        injectAdBanner(); // Show ad when subtitles are fetched
    } catch (error) {
        sendStatus(`Failed to fetch subtitles: ${error.message}`);
        throw error;
    }
};

window.generateTTS = async function(text, lang) {
    if (!text || !lang) {
        sendStatus('Missing text or language parameter');
        return null;
    }

    const cleanText = text.replace(/\[.*?\]/g, '').trim();
    if (!cleanText) {
        sendStatus('Cleaned text is empty');
        return null;
    }

    const encodedText = encodeURIComponent(cleanText);
    const ttsUrl = `${TTS_API_URL}?q=${encodedText}&tl=${lang}`;

    for (let attempt = 1; attempt <= RETRY_ATTEMPTS; attempt++) {
        try {
            sendStatus(`Generating TTS for: "${cleanText}" (Attempt ${attempt}/${RETRY_ATTEMPTS})`);
            const response = await fetch(ttsUrl, {
                method: 'GET',
                headers: {
                    'User-Agent': getRandomUserAgent(),
                    'Accept': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                cache: 'no-store'
            });

            if (!response.ok) throw new Error(`HTTP error: ${response.status} - ${await response.text()}`);
            const data = await response.json();
            if (!data.success || !data.data || !data.data.audio) throw new Error('No audio content returned');

            const blob = new Blob([Uint8Array.from(atob(data.data.audio), c => c.charCodeAt(0))], { type: 'audio/mpeg' });
            if (blob.size === 0) throw new Error('Empty audio data');

            const tempAudio = new Audio(URL.createObjectURL(blob));
            await new Promise((resolve, reject) => {
                tempAudio.onloadedmetadata = resolve;
                tempAudio.onerror = () => reject(new Error('Failed to load audio metadata'));
            });

            const durationMs = tempAudio.duration * 1000;
            if (!durationMs || durationMs <= 0) throw new Error('Invalid audio duration');

            sendStatus(`TTS generated successfully for "${cleanText}" (Duration: ${durationMs}ms)`);
            return { blob, durationMs };
        } catch (error) {
            sendStatus(`TTS generation error: ${error.message} (Attempt ${attempt}/${RETRY_ATTEMPTS})`);
            if (attempt === RETRY_ATTEMPTS) return null;
            await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
        }
    }
    return null;
};

window.preloadSubtitles = async function(startIndex, batchSize = PRELOAD_BATCH_SIZE) {
    if (!subtitles.length) return sendStatus("Error: Subtitles array is empty");
    const endIndex = Math.min(startIndex + batchSize, subtitles.length);
    if (startIndex < 0 || startIndex >= subtitles.length) return sendStatus(`Error: Invalid startIndex ${startIndex}`);

    sendStatus(`Preloading subtitles from index ${startIndex} to ${endIndex - 1}`);
    for (let i = startIndex; i < endIndex; i++) {
        const sub = subtitles[i];
        if (!sub) continue;
        if (!ttsCache.find(c => c.index === sub.index)) {
            const ttsData = await generateTTS(sub.text, currentLangCode);
            if (ttsData) {
                ttsCache.push({ index: sub.index, blob: ttsData.blob, durationMs: ttsData.durationMs });
                sendStatus(`Preloaded TTS for subtitle ${sub.index}: "${sub.text}"`);
            }
        }
    }
};

window.updateSubtitleDisplay = function(currentTimeMs) {
    if (!isPlaying || !subtitleContainer) return;
    const currentSub = subtitles.find(sub => currentTimeMs >= sub.start && currentTimeMs < sub.end && sub.index > lastPlayedIndex);
    if (currentSub) {
        subtitleContainer.textContent = currentSub.text;
        sendStatus(`Displaying subtitle ${currentSub.index}: "${currentSub.text}"`);
    } else if (!subtitles.some(sub => currentTimeMs >= sub.start && currentTimeMs < sub.end)) {
        subtitleContainer.textContent = '';
    }
};

window.hideYouTubeSubtitles = function() {
    document.querySelectorAll('.ytp-caption-window-container, .caption-window, .ytp-caption-segment')
        .forEach(el => { if (el.style.display !== 'none') el.style.display = 'none'; });
};

window.startPlayback = async function() {
    const video = document.querySelector('video');
    if (!video) return { status: "error", message: "No video element found" };
    const videoId = getVideoId();
    if (!videoId) return { status: "error", message: "Could not detect YouTube video ID" };

    const wasPlaying = !video.paused;
    if (wasPlaying) video.pause();

    try {
        await fetchSubtitles(videoId); // This will also inject the ad
        if (!subtitles.length) throw new Error("No subtitles available");

        const currentTimeMs = video.currentTime * 1000;
        const currentIndex = subtitles.findIndex(sub => currentTimeMs < sub.end) || 0;
        lastPlayedIndex = currentIndex - 1;
        if (lastPlayedIndex < -1) lastPlayedIndex = -1;

        await preloadSubtitles(Math.max(0, currentIndex));
        sendStatus(`Preloaded TTS starting from index ${currentIndex} at ${currentTimeMs}ms`);
    } catch (error) {
        sendStatus(`Startup error: ${error.message}`);
        if (wasPlaying) video.play();
        return { status: "error" };
    }

    initializeSubtitleContainer();
    initializeAudioPlayer();
    isPlaying = true;

    if (wasPlaying) video.play();

    const syncSubtitlesAndTTS = async () => {
        if (!isPlaying || video.paused) return;
        const currentTimeMs = video.currentTime * 1000;
        hideYouTubeSubtitles();
        updateSubtitleDisplay(currentTimeMs);

        const currentSub = subtitles.find(sub => currentTimeMs >= sub.start && currentTimeMs < sub.end && sub.index > lastPlayedIndex);
        if (currentSub) {
            video.muted = true;
            let ttsData = ttsCache.find(c => c.index === currentSub.index);
            if (!ttsData) {
                ttsData = await generateTTS(currentSub.text, currentLangCode);
                if (ttsData) ttsCache.push({ index: currentSub.index, blob: ttsData.blob, durationMs: ttsData.durationMs });
            }

            const nextIndex = currentSub.index + 1;
            if (nextIndex < subtitles.length && !ttsCache.find(c => c.index === nextIndex + PRELOAD_BATCH_SIZE - 1)) {
                preloadSubtitles(nextIndex);
            }

            if (ttsData && ttsData.blob) {
                audioPlayer.src = URL.createObjectURL(ttsData.blob);
                audioPlayer.playbackRate = 1.25;
                audioPlayer.volume = 1.0;
                const timeOffsetMs = currentTimeMs - currentSub.start;
                if (timeOffsetMs > 0 && timeOffsetMs < ttsData.durationMs) audioPlayer.currentTime = timeOffsetMs / 1000;

                try {
                    await audioPlayer.play();
                    await new Promise(resolve => {
                        audioPlayer.onended = () => {
                            resolve();
                            lastPlayedIndex = currentSub.index;
                            video.muted = false;
                            syncSubtitlesAndTTS();
                        };
                    });
                } catch (error) {
                    if (error.name !== 'AbortError') {
                        sendStatus(`Audio play error: ${error.message}`);
                    } else {
                        sendStatus("Audio play aborted, likely due to stopPlayback");
                    }
                    lastPlayedIndex = currentSub.index;
                    video.muted = false;
                    return; // Exit if aborted
                }
            } else {
                lastPlayedIndex = currentSub.index;
                video.muted = false;
                await new Promise(resolve => setTimeout(resolve, currentSub.end - currentTimeMs));
                syncSubtitlesAndTTS();
            }
        } else {
            video.muted = false;
            animationFrameId = requestAnimationFrame(syncSubtitlesAndTTS);
        }
    };

    const onPlay = () => isPlaying && (animationFrameId = requestAnimationFrame(syncSubtitlesAndTTS));
    const onPause = () => {
        if (audioPlayer) audioPlayer.pause();
        video.muted = false;
    };
    const onSeeked = () => {
        if (audioPlayer) audioPlayer.pause();
        video.muted = false;
        lastPlayedIndex = subtitles.findIndex(sub => sub.start > video.currentTime * 1000) - 1;
        if (lastPlayedIndex < -1) lastPlayedIndex = -1;
        subtitleContainer.textContent = '';
        ttsCache = ttsCache.filter(c => c.index > lastPlayedIndex);
        const nextIndex = lastPlayedIndex + 1;
        if (nextIndex < subtitles.length) preloadSubtitles(nextIndex);
    };

    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    video.addEventListener('seeked', onSeeked);

    if (!video.paused) animationFrameId = requestAnimationFrame(syncSubtitlesAndTTS);

    window.stopPlayback.cleanup = () => {
        video.removeEventListener('play', onPlay);
        video.removeEventListener('pause', onPause);
        video.removeEventListener('seeked', onSeeked);
        if (animationFrameId) {
            cancelAnimationFrame(animationFrameId);
            animationFrameId = null;
        }
    };

    return { status: "success" };
};

window.stopPlayback = async function() {
    const video = document.querySelector('video');
    if (!video) return;

    isPlaying = false;

    // Stop audio gracefully
    if (audioPlayer) {
        audioPlayer.pause(); // Pause first to stop playback
        try {
            await Promise.resolve(); // Allow any pending play() promises to settle
        } catch (error) {
            sendStatus("Caught pending audio promise error during stop: " + error.message);
        }
        audioPlayer.src = ''; // Clear source after pausing
        audioPlayer.remove();
        audioPlayer = null;
        sendStatus("Audio stopped and cleaned up");
    }

    // Remove subtitle container
    if (subtitleContainer) {
        subtitleContainer.remove();
        subtitleContainer = null;
        sendStatus("Subtitle container removed");
    }

    // Hide ad banner
    const adBanner = document.getElementById('custom-ad-banner');
    if (adBanner) {
        adBanner.remove();
        sendStatus("Ad banner hidden");
    }

    // Clear animation frame and event listeners
    if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
        sendStatus("Canceled animation frame");
    }
    if (window.stopPlayback.cleanup) {
        window.stopPlayback.cleanup();
        delete window.stopPlayback.cleanup;
        sendStatus("Event listeners cleaned up");
    }

    // Clear state
    subtitles = [];
    ttsCache = [];
    lastPlayedIndex = -1;

    // Pause video for 2 seconds, then resume
    const wasPlaying = !video.paused;
    if (wasPlaying) {
        video.pause();
        video.muted = false; // Ensure video audio is unmuted
        sendStatus("Video paused for 2 seconds");
        setTimeout(() => {
            video.play().catch(error => sendStatus("Video play after stop failed: " + error.message));
            sendStatus("Video and audio resumed after 2 seconds");
        }, 2000); // 2-second delay
    }

    sendStatus("Playback stopped, video will resume in 2 seconds");
};