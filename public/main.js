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

    // The sidecar: opt-in music (Reethigowla excerpt). While it plays, a small
    // chip stays pinned to the corner so it can be paused from anywhere.
    var musicBtn = document.getElementById('music-toggle');
    var audio = document.getElementById('ambient-music');
    var chip = document.getElementById('sidecar-chip');
    if (musicBtn && audio) {
        var label = musicBtn.querySelector('.music-btn-label');
        var setPlaying = function (playing) {
            musicBtn.setAttribute('aria-pressed', String(playing));
            if (label) label.textContent = playing ? 'Pause Reethigowla' : 'Play Reethigowla';
            if (chip) chip.hidden = !playing;
        };
        audio.addEventListener('pause', function () { setPlaying(false); });
        audio.addEventListener('playing', function () { setPlaying(true); });
        musicBtn.addEventListener('click', function () {
            if (audio.paused) {
                audio.volume = 0.55;
                audio.play().catch(function () { /* autoplay policies; ignore */ });
            } else {
                audio.pause();
            }
        });
        if (chip) {
            chip.addEventListener('click', function () {
                audio.pause();
            });
        }
    }

    // Count what the cluster is running, from the page itself
    var count = document.getElementById('cluster-count');
    if (count) {
        var pods = document.querySelectorAll('.pod').length;
        var running = document.querySelectorAll('.pod[data-status="running"]').length;
        var groups = document.querySelectorAll('.ns').length;
        count.textContent = groups + ' namespaces, ' + pods + ' pods, ' + running + ' running, 1 sidecar';
        count.hidden = false;
    }

    // If an automated browser is visiting, point it at the machine-readable routes
    if (navigator.webdriver) {
        var note = document.getElementById('agent-note');
        if (note) note.hidden = false;
    }
})();
