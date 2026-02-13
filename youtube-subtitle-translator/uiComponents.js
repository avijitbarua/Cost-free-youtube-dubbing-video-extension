// uiComponents.js
window.injectPlaySubtitlesButton = function () {
    const likeButtonContainer = document.querySelector('ytd-watch-metadata #top-level-buttons-computed');
    if (!likeButtonContainer) {
        sendStatus("Like button container not found yet");
        return false;
    }
    if (document.getElementById('play-subtitles-btn')) return true;

    const playButton = document.createElement('button');
    playButton.id = 'play-subtitles-btn';
    playButton.textContent = 'Play Subtitles';
    Object.assign(playButton.style, {
        padding: '8px 16px',
        marginLeft: '8px',
        backgroundColor: '#ff4081',
        color: 'white',
        border: 'none',
        borderRadius: '4px',
        cursor: 'pointer',
        fontSize: '14px',
        fontWeight: '500',
        transition: 'transform 0.3s ease-in-out, background-color 0.2s',
        transform: 'translateX(100%)'
    });

    setTimeout(() => playButton.style.transform = 'translateX(0)', 100);

    playButton.addEventListener('click', async () => {
        if (window.isPlaying) {
            stopPlayback(); // Call stopPlayback from subtitleManager.js
            playButton.textContent = 'Play Subtitles';
            playButton.style.backgroundColor = '#ff4081';
        } else {
            const result = await startPlayback(); // Call startPlayback from subtitleManager.js
            if (result.status === 'success') {
                playButton.textContent = 'Stop Subtitles';
                playButton.style.backgroundColor = '#f44336';
            }
        }
    });

    playButton.addEventListener('mouseover', () => {
        playButton.style.backgroundColor = window.isPlaying ? '#d32f2f' : '#f06292';
    });
    playButton.addEventListener('mouseout', () => {
        playButton.style.backgroundColor = window.isPlaying ? '#f44336' : '#ff4081';
    });

    likeButtonContainer.appendChild(playButton);
    sendStatus("Play Subtitles button successfully injected");
    return true;
};

window.injectAdBanner = function () {
    const titleContainer = document.querySelector('ytd-watch-metadata #title');
    if (!titleContainer) {
        sendStatus("Title container not found yet");
        return false;
    }
    if (document.getElementById('custom-ad-banner')) return true;

    // Function to detect dark mode
    const isDarkMode = () => {
        return document.documentElement.getAttribute('dark') === 'true' || 
               document.body.classList.contains('dark-theme') ||
               window.matchMedia('(prefers-color-scheme: dark)').matches;
    };

    // Create ad container with theme-aware styling
    const adContainer = document.createElement('div');
    adContainer.id = 'custom-ad-banner';
    adContainer.style.padding = '10px';
    adContainer.style.borderRadius = '8px';
    adContainer.style.marginBottom = '20px';
    adContainer.style.height = '170px';
    adContainer.classList.add('DIV-ycx6amby4s');
    
    // Create a wrapper for the ad content
    const adWrapper = document.createElement('div');
    adWrapper.classList.add('DIV-1xza9n1iwr');

    // Create a container for the image with fixed height and shadow
    const imageWrapper = document.createElement('div');
    Object.assign(imageWrapper.style, {
        width: '100%',
        height: '90px',
        overflow: 'hidden',
        borderRadius: '8px',
        boxShadow: '0 2px 4px rgba(0, 0, 0, 0.2)',
        marginBottom: '5px',
        position: 'relative'
    });

    const adImage = document.createElement('img');
    adImage.src = 'https://media.licdn.com/dms/image/C4D12AQF_ViF_C6bd6A/article-cover_image-shrink_600_2000/0/1631273050709?e=2147483647&v=beta&t=A-jB8y8DvH13Qyar_MsMQv7-dwdkGeH1PxwU4xf8Fyw';
    Object.assign(adImage.style, {
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        borderRadius: '8px',
    });
    imageWrapper.appendChild(adImage);

    // Create a "Click..." button in the bottom right corner
    const clickButton = document.createElement('a');
    clickButton.textContent = 'Learn More';
    clickButton.href = 'https://www.bdpreparationhub.com/';
    clickButton.target = '_blank';
    Object.assign(clickButton.style, {
        position: 'absolute',
        bottom: '5px',
        right: '5px',
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        color: 'white',
        padding: '3px 8px',
        fontSize: '12px',
        borderRadius: '3px',
        textDecoration: 'none',
        cursor: 'pointer',
        zIndex: '2',
        transition: 'background-color 0.2s'
    });

    clickButton.addEventListener('mouseover', () => {
        clickButton.style.backgroundColor = 'rgba(76, 175, 80, 0.9)';
    });
    clickButton.addEventListener('mouseout', () => {
        clickButton.style.backgroundColor = 'rgba(0, 0, 0, 0.7)';
    });

    imageWrapper.appendChild(clickButton);

    const sponsoredBadge = document.createElement('div');
    sponsoredBadge.textContent = 'Sponsored';
    Object.assign(sponsoredBadge.style, {
        position: 'absolute',
        top: '5px',
        right: '5px',
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        color: 'white',
        padding: '2px 6px',
        fontSize: '12px',
        borderRadius: '3px',
    });

    imageWrapper.appendChild(sponsoredBadge);

    // Create the header text
    const adTitle = document.createElement('h2');
    adTitle.textContent = "Upgrade to a member!";
    adTitle.classList.add('H3-d9191i41re');
    adTitle.style.marginBottom = '3px';
    adTitle.style.fontSize = '16px';

    // Create the description text
    const message = document.createElement('p');
    message.textContent = "You are currently using our free plan which includes sponsored details. Upgrade to a membership for an ad-free experience and additional premium features!";
    message.classList.add('DIV-pycdde59tf');
    message.style.marginBottom = '5px';
    message.style.fontSize = '14px';

    // Create the "Know More" button
    const knowMoreButton = document.createElement('a');
    knowMoreButton.href = 'https://www.bdpreparationhub.com/';
    knowMoreButton.textContent = 'Upgrade Now';
    knowMoreButton.target = '_blank';
    Object.assign(knowMoreButton.style, {
        textDecoration: 'underline',
        fontSize: '12px',
        fontWeight: '500',
        backgroundColor: 'transparent',
        border: 'none',
        cursor: 'pointer',
        transition: 'color 0.3s, background-color 0.3s',
        marginTop: '5px',
        padding: '3px 6px',
        borderRadius: '4px'
    });

    // Function to update theme-based styling
    const updateThemeStyling = () => {
        const darkMode = isDarkMode();
        
        // Container styling based on theme
        adContainer.style.backgroundColor = darkMode ? '#2a2a2a' : '#D3D3D3';
        
        // Text styling based on theme
        adTitle.style.color = darkMode ? '#ffffff' : '#000000';
        message.style.color = darkMode ? '#e0e0e0' : '#333333';
        
        // Button styling based on theme
        knowMoreButton.style.color = darkMode ? '#4db6ac' : '#000000';
        
        // Hover effects for know more button
        knowMoreButton.onmouseover = () => {
            knowMoreButton.style.backgroundColor = darkMode ? '#4db6ac' : '#000000';
            knowMoreButton.style.color = darkMode ? '#000000' : 'white';
        };
        
        knowMoreButton.onmouseout = () => {
            knowMoreButton.style.backgroundColor = 'transparent';
            knowMoreButton.style.color = darkMode ? '#4db6ac' : '#000000';
        };
    };

    // Initial theme styling
    updateThemeStyling();
    
    // Watch for theme changes
    const observer = new MutationObserver((mutations) => {
        mutations.forEach(() => {
            updateThemeStyling();
        });
    });
    
    observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['dark']
    });

    // Append all elements to the ad wrapper
    adWrapper.appendChild(imageWrapper);
    adWrapper.appendChild(adTitle);
    adWrapper.appendChild(message);
    adWrapper.appendChild(knowMoreButton);

    // Append adWrapper to the ad container
    adContainer.appendChild(adWrapper);

    // Insert the ad banner before the title container
    titleContainer.parentNode.insertBefore(adContainer, titleContainer);
    sendStatus("Ad banner successfully injected");
    return true;
};


