// Mridangam strokes, built from sine tones and noise so no audio files are needed.
// Shared by the home page (sound.js) and the game on the 404 page (tala.js).
// window.Strokes stays undefined where there is no Web Audio.
(function () {
    'use strict';

    var Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;

    var SA = 277.18; // the drum is tuned to C sharp
    var GRAIN_SECONDS = 0.5;
    var context = null;
    var out = null;
    var shell = null;
    var grain = null;
    var waking = 0;

    // Each stroke is a few modes of the drum head, [frequency, level, seconds to fall 60 dB],
    // and the tap of the hand, noise around a frequency: [frequency, Q, level, seconds].
    // `rise` is how long the hand takes to set the head moving. `slack` is how sharp a hard
    // hit starts, as a ratio, before the skin settles within about `settle` seconds.
    //
    // The black paste on the treble head pulls its modes to whole multiples of SA. Two modes
    // a hertz or two apart are one mode split by an uneven skin, which makes the ring waver.
    // tha is the bass head struck flat: a bare skin's uneven modes, stopped by the hand.
    var STROKES = {
        nam: {
            modes: [
                [SA, 0.07, 0.5], [SA * 2, 0.2, 1.1], [SA * 2 + 1.7, 0.06, 0.95],
                [SA * 3.005, 0.21, 0.9], [SA * 4.01, 0.08, 0.5], [SA * 5.03, 0.05, 0.32]
            ],
            rise: 0.0008, slack: 1.006, settle: 0.02, tap: [3400, 0.7, 0.4, 0.014]
        },
        dhi: {
            modes: [
                [SA, 0.24, 0.75], [SA + 1.3, 0.06, 0.65], [SA * 2, 0.1, 0.45],
                [SA * 3.005, 0.05, 0.28], [SA * 4.01, 0.02, 0.18]
            ],
            rise: 0.002, slack: 1.012, settle: 0.025, tap: [1100, 0.7, 0.3, 0.016]
        },
        thom: {
            modes: [
                [SA * 3 / 8, 0.52, 1.3], [SA * 3 / 4, 0.14, 0.6],
                [SA * 9 / 8, 0.06, 0.35], [SA * 3 / 2, 0.03, 0.22]
            ],
            rise: 0.003, slack: 1.45, settle: 0.028, tap: [480, 0.7, 0.3, 0.018]
        },
        tha: {
            modes: [[171, 0.09, 0.07], [272, 0.08, 0.06], [366, 0.07, 0.055], [453, 0.05, 0.05]],
            rise: 0.0005, slack: 1.2, settle: 0.012, tap: [900, 0.4, 0.9, 0.09]
        },
        // Not the drum: two soft notes of the drone, Sa and the Pa above it, for a round kept clean.
        sa: { modes: [[SA / 2, 0.1, 1.6], [SA, 0.08, 1.3], [SA * 1.5, 0.04, 0.9], [SA * 2, 0.03, 0.7]], rise: 0.02, slack: 1, settle: 0.01, tap: [2000, 0.7, 0.02, 0.03] },
        pa: { modes: [[SA * 3 / 4, 0.1, 1.6], [SA * 3 / 2, 0.08, 1.3], [SA * 9 / 4, 0.04, 0.9], [SA * 3, 0.03, 0.7]], rise: 0.02, slack: 1, settle: 0.01, tap: [2000, 0.7, 0.02, 0.03] },
        // Not a drum: the small pair of cymbals that keeps the count.
        talam: { modes: [[SA * 8, 0.12, 0.09]], rise: 0.0005, slack: 1, settle: 0.01, tap: [5200, 1.2, 0.08, 0.02] }
    };

    // Up to 0.7 is untouched and louder peaks are rounded off below 0.91. A compressor would
    // also hold the peaks, but it looks ahead, so every stroke would come out late.
    function limiter() {
        var curve = new Float32Array(2049);
        for (var i = 0; i < curve.length; i++) {
            var x = i / 1024 - 1;
            var over = Math.abs(x) - 0.7;
            curve[i] = over > 0 ? Math.sign(x) * (0.7 + 0.25 * Math.tanh(over / 0.25)) : x;
        }
        var shaper = context.createWaveShaper();
        shaper.curve = curve;
        return shaper;
    }

    function build() {
        context = new Context();
        out = context.createGain();
        out.gain.value = 0.35;
        // The air inside the jackwood shell.
        shell = context.createBiquadFilter();
        shell.type = 'peaking';
        shell.frequency.value = 190;
        shell.Q.value = 1;
        shell.gain.value = 3;
        out.connect(shell).connect(limiter()).connect(context.destination);
        // A page kept for the Back button freezes mid-stroke and would finish the
        // stroke on return. Cut loose whatever is still ringing when the page goes.
        addEventListener('pagehide', function () {
            out.disconnect();
            out = context.createGain();
            out.gain.value = 0.35;
            out.connect(shell);
        });

        grain = context.createBuffer(1, context.sampleRate * GRAIN_SECONDS, context.sampleRate);
        var data = grain.getChannelData(0);
        for (var i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }

    function about(value, spread) {
        return value * (1 + spread * (Math.random() * 2 - 1));
    }

    function sound(name, at, level) {
        var stroke = STROKES[name];
        var bright = about(1, 0.15); // no two hits land on quite the same spot
        var hit = context.createGain();
        hit.gain.value = about(level === undefined ? 1 : level, 0.1);
        hit.connect(out);
        var playing = stroke.modes.length + 1;

        function ring(source, last, peak, rise, seconds) {
            var fade = context.createGain();
            fade.gain.setValueAtTime(0, at);
            fade.gain.linearRampToValueAtTime(peak, at + rise);
            fade.gain.exponentialRampToValueAtTime(peak / 1000, at + rise + seconds);
            last.connect(fade).connect(hit);
            source.stop(at + rise + seconds);
            source.onended = function () {
                fade.disconnect();
                if (!--playing) hit.disconnect();
            };
        }

        stroke.modes.forEach(function (mode) {
            var voice = context.createOscillator();
            voice.frequency.setValueAtTime(mode[0] * stroke.slack, at);
            voice.frequency.setTargetAtTime(mode[0], at, stroke.settle);
            voice.start(at);
            // The lowest mode keeps its level and the ones above it follow the brightness.
            ring(voice, voice, mode[1] * (mode === stroke.modes[0] ? 1 : bright), stroke.rise, mode[2]);
        });

        var tap = stroke.tap;
        var skin = context.createBufferSource();
        var band = context.createBiquadFilter();
        skin.buffer = grain;
        band.type = 'bandpass';
        band.frequency.value = tap[0] * bright;
        band.Q.value = tap[1];
        skin.connect(band);
        skin.start(at, Math.random() * (GRAIN_SECONDS - 0.1));
        ring(skin, band, tap[2] * bright, 0.0003, tap[3]);
    }

    // Seconds between scheduling a sound and hearing it. Bluetooth can add a quarter second.
    function latency() {
        return Math.min(0.3, context ? context.outputLatency || context.baseLatency || 0 : 0);
    }

    window.Strokes = {
        // Browsers only allow this from a click or a key press.
        wake: function () {
            if (!context) build();
            return context.resume();
        },
        play: function (name) {
            if (!context) return;
            if (context.state === 'running') return sound(name, context.currentTime + 0.005, 1);
            // The first press of a visit finds the sound still waking. It is played when
            // that takes a moment, and dropped when it takes long enough to seem unrelated.
            // Only the newest press is kept, or several would sound as one.
            var asked = waking = performance.now();
            context.resume().then(function () {
                if (asked === waking && performance.now() - asked < 250) sound(name, context.currentTime + 0.005, 1);
            }, function () { /* not allowed yet */ });
        },
        // Heard at time `ms` on the performance.now() clock. Sounds queued on a suspended
        // context would all burst out when it wakes, so those are dropped.
        playAt: function (name, ms, level) {
            if (!context || context.state !== 'running') return;
            var wait = (ms - performance.now()) / 1000 - latency();
            sound(name, context.currentTime + Math.max(0.005, wait), level);
        },
        latency: latency
    };
})();
