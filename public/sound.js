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

    document.querySelectorAll('.thing').forEach(function (thing) {
        var name = thing.getAttribute('data-thing');
        thing.addEventListener('shiv-land', function () {
            play(LANDING[name] || 'dhi');
        });
        thing.addEventListener('shiv-dive', function () { play('thom'); });
    });
})();
