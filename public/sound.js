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

    // Browsers only let a page make sound after a click or key press, so the
    // strokes start with the first one.
    var wake = function () {
        removeEventListener('pointerdown', wake, true);
        removeEventListener('keydown', wake, true);
        on = true;
        window.Strokes.wake();
    };
    addEventListener('pointerdown', wake, true);
    addEventListener('keydown', wake, true);

    document.querySelectorAll('.thing').forEach(function (thing) {
        var name = thing.getAttribute('data-thing');
        thing.addEventListener('shiv-land', function () { play(LANDING[name] || 'dhi'); });
        thing.addEventListener('shiv-dive', function () { play('thom'); });
    });
})();
