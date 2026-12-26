(function () {
    'use strict';

    if (!window.Strokes) return;

    var awake = false;

    var LANDING = {
        laptop: 'dhi', books: 'tha', blocks: 'dhi', mridangam: 'nam',
        camera: 'tha', flask: 'nam', tumbler: 'nam', microphone: 'dhi'
    };

    // Browsers only let a page make sound after a click, tap or key press, and they
    // disagree on which events count. Hovering never counts. Keep trying until the
    // sound really starts.
    var GESTURES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
    var wake = function () {
        window.Strokes.wake().then(function () {
            awake = true;
            hint.hidden = true;
            GESTURES.forEach(function (type) { removeEventListener(type, wake, true); });
        }, function () { /* not allowed yet, the next gesture tries again */ });
    };
    GESTURES.forEach(function (type) { addEventListener(type, wake, true); });

    // Shown once, the first time a landing would have made a sound and could not.
    var hint = document.createElement('p');
    hint.className = 'sound-hint';
    hint.hidden = true;
    hint.textContent = (matchMedia('(hover: hover)').matches ? 'Click' : 'Tap') + ' anywhere for sound';
    document.body.appendChild(hint);
    var hinted = false;

    function play(name) {
        if (awake) return window.Strokes.play(name);
        if (hinted) return;
        hinted = true;
        hint.hidden = false;
        setTimeout(function () { hint.hidden = true; }, 7000);
    }

    // The game is not in the menu. Someone who keeps making him land, or turns the
    // music on, is the visitor it was made for, so they get asked once.
    var LANDINGS_BEFORE_INVITE = 6;
    var landings = 0;
    var invite = document.getElementById('tala-invite');
    var asked = false;
    try { asked = localStorage.getItem('tala-invite') === 'done'; } catch (error) { /* storage is blocked */ }
    function settle() {
        asked = true;
        if (invite) invite.hidden = true;
        try { localStorage.setItem('tala-invite', 'done'); } catch (error) { /* shown again next visit */ }
    }
    function ask() {
        if (asked || !invite) return;
        asked = true;
        invite.hidden = false;
    }
    if (invite) {
        invite.querySelector('a').addEventListener('click', settle);
        invite.querySelector('button').addEventListener('click', settle);
    }
    var note = document.getElementById('music-toggle');
    if (note) note.addEventListener('click', function () { setTimeout(ask, 1500); });

    document.querySelectorAll('.thing').forEach(function (thing) {
        var name = thing.getAttribute('data-thing');
        thing.addEventListener('shiv-land', function () {
            play(LANDING[name] || 'dhi');
            if (++landings === LANDINGS_BEFORE_INVITE) ask();
        });
        thing.addEventListener('shiv-dive', function () { play('thom'); });
    });
})();
