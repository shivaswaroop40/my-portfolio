(function () {
    'use strict';

    var toggle = document.getElementById('sound-toggle');
    if (!toggle || !window.Strokes) return;
    toggle.hidden = false;

    var on = false;
    // A remembered "on" shows as on before the browser lets the page make sound.
    var pending = false;

    var LANDING = {
        laptop: 'dhi', books: 'tha', blocks: 'dhi', mridangam: 'nam',
        camera: 'tha', flask: 'nam', tumbler: 'nam', microphone: 'dhi'
    };

    function play(name) {
        if (on) window.Strokes.play(name);
    }

    function set(next) {
        on = next;
        toggle.setAttribute('aria-pressed', String(on));
        toggle.textContent = on ? 'Sound on' : 'Sound off';
        try { localStorage.setItem('sound', on ? 'on' : 'off'); } catch (error) { /* private mode */ }
        if (on) window.Strokes.wake();
    }

    toggle.addEventListener('click', function () {
        var next = !(on || pending);
        pending = false;
        set(next);
        play('nam');
    });

    // Browsers only let a page make sound after a click or key press, so a remembered
    // "on" waits for the first one.
    var remembered = false;
    try { remembered = localStorage.getItem('sound') === 'on'; } catch (error) { /* private mode */ }
    if (remembered) {
        toggle.textContent = 'Sound on';
        toggle.setAttribute('aria-pressed', 'true');
        pending = true;
        var wake = function (event) {
            removeEventListener('pointerdown', wake, true);
            removeEventListener('keydown', wake, true);
            if (!toggle.contains(event.target) && pending) { pending = false; set(true); }
        };
        addEventListener('pointerdown', wake, true);
        addEventListener('keydown', wake, true);
    }

    document.querySelectorAll('.thing').forEach(function (thing) {
        var name = thing.getAttribute('data-thing');
        thing.addEventListener('shiv-land', function () { play(LANDING[name] || 'dhi'); });
        thing.addEventListener('shiv-dive', function () { play('thom'); });
    });
})();
