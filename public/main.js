(function () {
    'use strict';

    // The site used to be one long page. Old links like /#work still arrive
    // here, so send them on to the page that section moved to.
    var MOVED = {
        work: '/work', projects: '/projects', oss: '/labs#oss', practice: '/labs#practice',
        talks: '/talks', slides: '/talks#slides', writing: '/talks#writing',
        photos: '/photos', recruiters: '/recruiters'
    };
    var oldAnchor = location.hash.slice(1);
    if (location.pathname === '/' && Object.prototype.hasOwnProperty.call(MOVED, oldAnchor)) {
        var to = MOVED[oldAnchor].split('#');
        location.replace(to[0] + location.search + (to[1] ? '#' + to[1] : ''));
        return;
    }

    // Reethigowla in the background, very quietly, from a small note in the corner.
    var musicBtn = document.getElementById('music-toggle');
    var audio = document.getElementById('ambient-music');
    if (musicBtn && audio) {
        var setPlaying = function (playing) {
            musicBtn.setAttribute('aria-pressed', String(playing));
            musicBtn.setAttribute('aria-label', playing ? 'Pause Reethigowla' : 'Play Reethigowla softly');
        };
        audio.addEventListener('pause', function () { setPlaying(false); });
        audio.addEventListener('playing', function () { setPlaying(true); });
        musicBtn.addEventListener('click', function () {
            if (audio.paused) {
                audio.volume = 0.1;
                // Shown at once, because the clip can take a while to load.
                setPlaying(true);
                audio.play().catch(function () { setPlaying(false); });
            } else {
                audio.pause();
            }
        });
    }

    // If an automated browser is visiting, point it at the machine-readable routes
    if (navigator.webdriver) {
        var note = document.getElementById('agent-note');
        if (note) note.hidden = false;
    }
})();
