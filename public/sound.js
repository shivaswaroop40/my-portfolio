(function () {
    'use strict';

    if (!window.Strokes) return;

    var on = false;

    var LANDING = {
        laptop: 'dhi', books: 'tha', blocks: 'dhi', mridangam: 'nam',
        camera: 'tha', flask: 'nam', tumbler: 'nam', microphone: 'dhi'
    };

    function play(name) {
        if (on) window.Strokes.play(name);
    }

    // Browsers only let a page make sound after a click or key press, and they
    // disagree on which events count. Keep trying until the sound really starts.
    var GESTURES = ['pointerdown', 'pointerup', 'click', 'keydown'];
    var wake = function () {
        on = true;
        window.Strokes.wake().then(function () {
            GESTURES.forEach(function (type) { removeEventListener(type, wake, true); });
        }, function () { /* not allowed yet, the next gesture tries again */ });
    };
    GESTURES.forEach(function (type) { addEventListener(type, wake, true); });

    document.querySelectorAll('.thing').forEach(function (thing) {
        var name = thing.getAttribute('data-thing');
        thing.addEventListener('shiv-land', function () { play(LANDING[name] || 'dhi'); });
        thing.addEventListener('shiv-dive', function () { play('thom'); });
    });
})();
