// "Keep the tala", the game at /tala and on the 404 page. The pixel Shiv plays a phrase
// over one eight-count cycle and the visitor plays it back over the next, on a mridangam
// drawn with three.js or, without WebGL, on four flat pads.
//
// Every moment is a time on the performance.now() clock, worked out when a round is
// planned. The frame loop only compares that plan with the time, so nothing drifts.
(function () {
    'use strict';

    var root = document.getElementById('tala');
    if (!root) return;

    var COUNTS = 8;
    var LIVES = 3;
    var MAX_SCORE = 99999;
    var FIRST_STROKES = 4;
    var MAX_STROKES = 8;
    var FIRST_BPM = 80;
    var BPM_STEP = 6;
    var MAX_BPM = 132;

    var PERFECT_MS = 80;
    var GOOD_MS = 160;
    var EARLY_MS = 240;
    var LATE_MS = 300;
    var POINTS = { perfect: 100, good: 60, early: 25, late: 25 };
    var STREAK_STEP = 8;
    var MAX_TIMES = 4;

    var QUEUE_MS = 150;
    var STALL_MS = 1000;
    var IDLE_ROUNDS = 3;
    var LIT_MS = 150;
    var WINDUP_MS = 110;
    var DRUM_WAIT_MS = 4000;

    // How the game feels, in one place. The numbers are starting points: change one at a
    // time, and double or halve it first. A switch set to false turns that part off.
    // None of these touch the windows or the points above, so the leaderboard is unaffected.
    var FEEL = {
        gradedHits: true,       // a press looks different on the drum by how well it landed
        lateHints: true,        // practice gets clearer each time it is failed
        turnCue: true,          // the drum dims while he plays, and a stray press gets a word
        endings: true,          // he closes the run with three strokes before the score card
        chime: true,            // a soft note for a clean round
        hintNamesAfterTries: 1, // failed practice rounds before the names stay on the track
        hintPadsAfterTries: 2,  // and before the next head to play is outlined
        hintLeadMs: 400,
        strayWordMs: 900,
        tooEarlyAheadMs: 600,
        frameGraceMs: 60,       // a press stamped in time still counts if its frame ran late
        bubbleMs: 900,
        overHoldMs: 700,
        endingLevel: 0.7,
        chimeLevel: 0.5,
        countUpMs: 800,
        cardHoldMs: 900,        // how long the score card ignores Enter after it appears
        coarseCentrePx: 84      // the centre zone of a head under a thumb, 68 under a mouse
    };

    var STROKE_NAMES = ['tha', 'dhi', 'thom', 'nam'];
    // Left to right as the heads sit on screen, so each hand plays the side it is on.
    var KEYS = { d: 'thom', f: 'tha', j: 'dhi', k: 'nam' };
    var CODES = { KeyD: 'thom', KeyF: 'tha', KeyJ: 'dhi', KeyK: 'nam' };

    // Where the strokes of a phrase fall, in half counts from the start of the cycle.
    // Nothing falls after count 7: the next round is planned in the gap that leaves.
    var RHYTHMS = {
        4: [[0, 2, 4, 6], [0, 2, 4, 8], [0, 4, 6, 8]],
        5: [[0, 2, 4, 6, 8], [0, 2, 4, 8, 10], [0, 4, 6, 8, 12]],
        6: [[0, 2, 4, 6, 8, 10], [0, 2, 4, 8, 10, 12], [0, 2, 6, 8, 10, 12]],
        7: [[0, 2, 4, 6, 8, 10, 12], [0, 2, 3, 4, 8, 10, 12], [0, 2, 4, 6, 8, 9, 10]],
        8: [[0, 2, 3, 4, 6, 8, 10, 12], [0, 2, 4, 6, 8, 9, 10, 12], [0, 2, 4, 5, 6, 8, 10, 12]]
    };

    // --- The page --------------------------------------------------------------

    // A right hand held up, palm out. The finger being counted is picked out in red.
    var FINGERS = { index: [9.2, 6.4], middle: [13, 4.4], ring: [16.8, 5.6], little: [20.6, 9] };
    function hand(counted) {
        return '<rect x="9.2" y="15" width="14.4" height="13" rx="4.5"/>' +
            '<path d="M4.4 15.2c1-1 2.6-.8 3.4.2l5.2 6 1 5-3.4 1-6.6-9.4c-.6-1-.5-2 .4-2.8z"/>' +
            Object.keys(FINGERS).map(function (name) {
                var at = FINGERS[name];
                return '<rect' + (name === counted ? ' class="is-counted"' : '') + ' x="' + at[0] + '" y="' + at[1] +
                    '" width="3" height="' + (18 - at[1]) + '" rx="1.5"/>';
            }).join('');
    }
    // One palm landing on the other.
    var CLAP = '<g opacity="0.5" transform="translate(-1.5 9.5) scale(0.72) rotate(-24 16 16)">' + hand() + '</g>' +
        '<g transform="translate(8.5 6) scale(0.76) rotate(-24 16 16)">' + hand() + '</g>' +
        '<path class="is-counted" d="M4.6 5.6 6.4 8.4M10.2 2.6l.6 3.4M1.4 10.6l3.2 1.2"/>';
    // The hand from the side, turned palm up.
    var WAVE = '<path d="M4 24.4c0-1.4 1.2-2 2.6-2H14l3.4-3.2c1.6-1.4 3.800.2 2.700 2l-.8 1.2H25a3 3 0 0 1 0 6H16C10 28.4 4 27 4 24.4z"/>' +
        '<path class="is-counted" d="M5 15.5C7 7 17 4.4 24 10M24.6 5v5.6h-5.6"/>';
    var CLAP_COUNT = { word: 'clap', mark: CLAP, arms: 'clap' };
    var WAVE_COUNT = { word: 'wave', mark: WAVE, arms: 'wave' };
    // Adi tala: a clap and three fingers, then clap, wave, clap, wave.
    var ADI_TALA = [
        CLAP_COUNT,
        { word: 'little', mark: hand('little'), arms: 'little' },
        { word: 'ring', mark: hand('ring'), arms: 'ring' },
        { word: 'middle', mark: hand('middle'), arms: 'middle' },
        CLAP_COUNT, WAVE_COUNT, CLAP_COUNT, WAVE_COUNT
    ];

    var INVITATION = 'I play mine, you play yours.';

    function padMarkup(name, key) {
        return '<button type="button" class="tala-pad" data-stroke="' + name + '" aria-keyshortcuts="' + key + '">' +
            '<span class="tala-label"><span class="tala-skin">' + name + '</span><kbd>' + key + '</kbd></span></button>';
    }

    root.innerHTML =
        '<section class="tala-game" id="tala-game" aria-labelledby="tala-title">' +
            '<button type="button" class="tala-sound" id="tala-sound" aria-pressed="true" hidden>Sound on</button>' +
            '<div class="tala-say">' +
                '<p class="tala-status" id="tala-status">' + INVITATION + '</p>' +
                '<div class="tala-action">' +
                    '<button type="button" class="tala-button" id="tala-start">Start</button>' +
                    '<p class="tala-verdict" id="tala-verdict" aria-hidden="true"></p>' +
                '</div>' +
            '</div>' +
            '<div class="tala-stage is-tuning" id="tala-stage">' +
                '<dl class="tala-hud">' +
                    '<div><dt>Round</dt><dd id="tala-round">1</dd></div>' +
                    '<div><dt>Score</dt><dd id="tala-score">0</dd></div>' +
                    '<div><dt>Streak</dt><dd id="tala-times">x1</dd></div>' +
                    '<div><dt>Misses</dt><dd><span id="tala-strikes" class="tala-strikes" role="img" aria-label="0 of 3"><i></i><i></i><i></i></span></dd></div>' +
                '</dl>' +
                '<canvas class="tala-drum" id="tala-drum" aria-hidden="true"></canvas>' +
                '<div class="tala-player" aria-hidden="true">' +
                    '<canvas id="tala-shiv" width="36" height="24"></canvas>' +
                    '<span class="tala-bubble" id="tala-bubble"></span>' +
                '</div>' +
                '<div class="tala-pads" id="tala-pads" role="group" aria-label="The drum" tabindex="-1">' +
                    padMarkup('thom', 'D') + padMarkup('tha', 'F') + padMarkup('dhi', 'J') + padMarkup('nam', 'K') +
                '</div>' +
                '<div class="tala-over" id="tala-over" tabindex="-1" role="group" hidden>' +
                    '<p class="tala-result"><span class="tala-final" id="tala-final"></span> <span class="tala-best" id="tala-best"></span></p>' +
                    '<p class="tala-note tala-recap" id="tala-recap"></p>' +
                    '<form class="tala-form" id="tala-form" novalidate>' +
                        '<label for="tala-name">Name for the leaderboard</label>' +
                        '<div class="tala-row">' +
                            '<input type="text" id="tala-name" maxlength="12" autocomplete="nickname" autocapitalize="characters" spellcheck="false" aria-describedby="tala-note">' +
                            '<button type="submit" class="tala-button" id="tala-submit">Submit</button>' +
                        '</div>' +
                    '</form>' +
                    '<p class="tala-note" id="tala-note" role="status"></p>' +
                    '<button type="button" class="tala-copy" id="tala-copy">Copy result</button>' +
                    '<p class="tala-note tala-copied" id="tala-copied" role="status"></p>' +
                '</div>' +
            '</div>' +
            // One or the other shows here: the choice of game, or the cycle while it runs.
            '<div class="tala-under">' +
                '<div class="tala-setup">' +
                    '<fieldset class="tala-switch" id="tala-switch"><legend class="tala-live">What to play</legend>' +
                        '<label><input type="radio" name="tala-kind" value="daily" checked><span>Today’s phrase</span></label>' +
                        '<label><input type="radio" name="tala-kind" value="free"><span>Free play</span></label>' +
                    '</fieldset>' +
                    '<p class="tala-what">Tap the drum to hear it. Then copy each phrase after I play it. <span class="tala-mirror-note">The mirror shows the drum’s other head. </span>' +
                        'Round one is practice, after that three misses end it.</p>' +
                '</div>' +
                '<div class="tala-track" id="tala-track" aria-hidden="true">' +
                    '<p class="tala-caption">Adi tala, 8&nbsp;counts</p>' +
                    '<div class="tala-cycle">' +
                        '<div class="tala-slots" id="tala-slots"></div>' +
                        '<span class="tala-marker" id="tala-marker" hidden></span>' +
                        '<div class="tala-counts" id="tala-counts">' + ADI_TALA.map(function (count, i) {
                            return '<span class="tala-count" title="' + count.word + '"><svg viewBox="0 0 32 32">' + count.mark + '</svg><small>' + (i + 1) + '</small></span>';
                        }).join('') + '</div>' +
                    '</div>' +
                '</div>' +
            '</div>' +
            '<p class="tala-live" id="tala-live" aria-live="polite"></p>' +
        '</section>' +
        '<aside class="tala-board" aria-labelledby="tala-board-title">' +
            '<h2 id="tala-board-title">Leaderboard</h2>' +
            '<div class="tala-tabs" id="tala-tabs" role="tablist" aria-labelledby="tala-board-title">' +
                '<button type="button" role="tab" id="tala-tab-today" aria-controls="tala-panel" aria-selected="true">Today</button>' +
                '<button type="button" role="tab" id="tala-tab-all" aria-controls="tala-panel" aria-selected="false" tabindex="-1">All time</button>' +
            '</div>' +
            '<div id="tala-panel" role="tabpanel" aria-labelledby="tala-tab-today">' +
                '<ol id="tala-scores"></ol>' +
                '<p class="tala-board-note" id="tala-board-note">Tuning up.</p>' +
            '</div>' +
            '<p class="tala-board-note" id="tala-local" hidden></p>' +
        '</aside>';

    function $(id) { return document.getElementById('tala-' + id); }

    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    var stage = $('stage');
    var pads = {};
    root.querySelectorAll('.tala-pad').forEach(function (pad) {
        pads[pad.getAttribute('data-stroke')] = pad;
    });

    // Private mode can refuse storage, so the page also remembers for itself.
    var memory = {};
    var stored = true;
    function recall(key) {
        try {
            var value = localStorage.getItem(key);
            if (value !== null) return value;
        } catch (error) { /* private mode */ }
        return key in memory ? memory[key] : null;
    }
    function remember(key, value) {
        memory[key] = value;
        try { localStorage.setItem(key, value); } catch (error) { stored = false; }
    }

    // --- The player -----------------------------------------------------------

    var PALETTE = {
        h: '#2A1D1F', H: '#4A3436', s: '#D09468', d: '#A9714B', e: '#0D0E16', m: '#F0BCA0',
        c: '#8F5D3B', C: '#653F2B', t: '#CDBB9C', T: '#B3A083',
        q: '#C99B62', Q: '#7A3F1C', r: '#F3E6CB', k: '#2A1D1F', w: '#FFFBF3', a: '#B4472B'
    };

    // Rows of a 36x24 canvas, keyed by how far down they start. His right hand, and the
    // treble head, are on the left.
    var BODY = { 9: [
        '..............cccssccc..............',
        '............ccccccCccccc............',
        '...........cccccccCcccccc...........',
        '...........cCcccccCccccCc...........',
        '............ccccccCccccc............',
        '............cQQQQQQQQQQc............',
        '.........rqqqqqqqqqqqqqqqqr.........',
        '.......krrQQQQQQQQQQQQQQQQrrr.......',
        '.......kkrqqqqqqqqqqqqqqqqrrr.......',
        '.......krrQQQQQQQQQQQQQQQQrrr.......',
        '.......ttrqqqqqqqqqqqqqqqqrtt.......',
        '.....tttttttQQQQQQQQQQQQttttttt.....',
        '....tttttTTTTtttttttttttTTTTtttt....',
        '....tttTTTssssTtttttttTssssTTTtt....',
        '.....TTTTTTTTTTTTTTTTTTTTTTTTTT.....'
    ] };
    var HEAD = { 1: [
        '...............HHHHHH...............',
        '..............HhhhhhhH..............',
        '..............hhhhssss..............',
        '..............hhssssss..............',
        '..............dssesses..............',
        '..............hhssssss..............',
        '..............hhhhmmhh..............',
        '...............hhhhhh...............'
    ] };
    var FACES = {
        blink: { 5: ['..............dssdssds..............'] },
        joy: {
            4: ['..............hhsesses..............', '..............dsessess..............'],
            7: ['..............hhhwwwwh..............']
        },
        wince: {
            4: ['..............hhesssse..............', '..............dssessed..............'],
            7: ['..............hhhhddhh..............']
        }
    };
    // His right arm. The left one is the same rows in a mirror.
    var ARMS = {
        rest: { 10: [
            '..........cc........................',
            '........cccc........................',
            '.......cccC.........................',
            '......cccC..........................',
            '......ss............................',
            '.....ss.............................',
            '.....ss.............................'
        ] },
        up: { 6: [
            '..s.s...............................',
            '..sss...............................',
            '..sss...............................',
            '...ss...............................',
            '....ss....cc........................',
            '....cccccccc........................',
            '.....ccccC..........................',
            '......ccC...........................'
        ] },
        hit: { 10: [
            '..........cc........................',
            '........cccc........................',
            '.......cccC.........................',
            '...a..ccC...........................',
            '....ass.............................',
            '.....ss.............................',
            '..aa.sss............................',
            '.....sss............................',
            '..aa.ss.............................',
            '....a...............................',
            '...a................................'
        ] },
        joy: { 1: [
            '.....s.s............................',
            '.....sss............................',
            '.....sss............................',
            '......ss............................',
            '......ss............................',
            '......ccc...........................',
            '.......ccc..........................',
            '........ccc.........................',
            '.........ccc........................',
            '..........cc........................'
        ] },
        clap: { 10: [
            '...........c........................',
            '..........cCsss.....................',
            '..........ccCssss...................',
            '...........ccCsss...................'
        ] },
        wave: { 8: [
            '..a...a.............................',
            '.a...a..............................',
            '...........c........................',
            '..ssssssccc.........................',
            '...ssssccC..........................'
        ] },
        little: { 5: [
            '....a...............................',
            '....a...............................',
            '....ssss............................',
            '....ssss............................',
            '.....ss.............................',
            '.....cc....c........................',
            '......cccccc........................',
            '.......ccC..........................'
        ] },
        ring: { 5: [
            '.....a..............................',
            '.....a..............................',
            '....ssss............................',
            '....ssss............................',
            '.....ss.............................',
            '.....cc....c........................',
            '......cccccc........................',
            '.......ccC..........................'
        ] },
        middle: { 5: [
            '......a.............................',
            '......a.............................',
            '....ssss............................',
            '....ssss............................',
            '.....ss.............................',
            '.....cc....c........................',
            '......cccccc........................',
            '.......ccC..........................'
        ] }
    };
    // Each frame: his right arm, his left arm, his face, and how far his head leans.
    var FRAMES = {
        rest: ['rest', 'rest'],
        blink: ['rest', 'rest', 'blink'],
        rightUp: ['up', 'rest', null, -1],
        rightHit: ['hit', 'rest', null, -1],
        leftUp: ['rest', 'up', null, 1],
        leftHit: ['rest', 'hit', null, 1],
        joy: ['joy', 'joy', 'joy'],
        wince: ['rest', 'rest', 'wince', -1],
        clap: ['clap', 'clap'],
        wave: ['wave', 'rest'],
        little: ['little', 'rest'],
        ring: ['ring', 'rest'],
        middle: ['middle', 'rest']
    };
    // The low strokes belong to the left hand and the bright ones to the right.
    var HAND_OF = { tha: 'left', thom: 'left', dhi: 'right', nam: 'right' };

    var player = (function () {
        var WIDTH = 36;
        var HEIGHT = 24;
        var pen = $('shiv').getContext('2d');
        var acting = null;     // the frame that outranks keeping time
        var actingUntil = 0;
        var drawn = '';

        function layer(parts, dx, dy, mirrored) {
            Object.keys(parts).forEach(function (top) {
                parts[top].forEach(function (row, i) {
                    for (var x = 0; x < WIDTH; x++) {
                        if (row[x] === '.') continue;
                        pen.fillStyle = PALETTE[row[x]];
                        pen.fillRect((mirrored ? WIDTH - 1 - x : x) + dx, +top + i + dy, 1, 1);
                    }
                });
            });
        }

        function draw(name, nod, sway) {
            var frame = FRAMES[name];
            var lean = reduced.matches ? 0 : (frame[3] || 0) + (sway || 0);
            var dip = nod && !reduced.matches ? 1 : 0;
            var key = [name, lean, dip].join();
            if (key === drawn) return;
            drawn = key;
            pen.clearRect(0, 0, WIDTH, HEIGHT);
            layer(BODY, 0, 0);
            layer(HEAD, lean, dip);
            if (frame[2]) layer(FACES[frame[2]], lean, dip);
            layer(ARMS[frame[0]], 0, 0);
            layer(ARMS[frame[1]], 0, 0, true);
        }

        // Between rounds he sways and blinks. Frames of the round itself come from keepTime.
        var tick = 0;
        setInterval(function () {
            if (mode === 'playing' || reduced.matches || document.hidden) return;
            if (performance.now() < actingUntil) return;
            tick++;
            draw(tick % 5 === 4 ? 'blink' : 'rest', false, [0, 1, 0, -1][tick % 4]);
        }, 700);

        return {
            act: function (name, ms) {
                acting = name;
                actingUntil = performance.now() + ms;
                draw(name);
                setTimeout(function () {
                    if (mode !== 'playing' && performance.now() >= actingUntil) draw('rest');
                }, ms + 5);
            },
            // Called every frame of a round: `into` is how far into the count we are, `arms`
            // the hand sign for it, or false while he is the one drumming.
            keepTime: function (into, arms) {
                if (mode !== 'playing') return;
                if (performance.now() < actingUntil) return draw(acting);
                draw(arms && into < 0.7 ? arms : 'rest', into < 0.35);
            },
            rest: function () {
                actingUntil = 0;
                draw('rest');
            }
        };
    })();

    // --- The drum --------------------------------------------------------------

    // The two heads of a mridangam face away from each other, so no one view shows both.
    // The drum is turned to show the treble head, and a round mirror behind it shows the
    // bass head. Centre of a head: dhi and tha. Edge of a head: nam and thom.
    //
    // The pads are the hit zones: once the drum is up they become clear circles laid over
    // the two heads, so keyboard, touch and screen readers use the same four buttons as ever.
    var drum = null;           // { strike(name) } once it is on the page
    var bringing = null;
    var settle = null;
    var settled = new Promise(function (resolve) {
        settle = function () {
            stage.classList.remove('is-tuning');
            resolve();
        };
    });

    function bringDrum() {
        if (bringing) return bringing;
        var probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) {
            settle();
        } else {
            var lose = probe.getExtension('WEBGL_lose_context');
            if (lose) lose.loseContext();
            Promise.all([import('/things/studio.js'), import('/things/mridangam.js')]).then(function (modules) {
                if (!stage.classList.contains('is-tuning')) return;
                drum = setUpDrum(modules[0], modules[1].default);
            }).catch(function (error) {
                console.warn('The drum could not be drawn, so here are flat pads.', error);
                flatten();
            }).then(settle);
        }
        bringing = settled;
        return bringing;
    }

    function flatten() {
        drum = null;
        stage.classList.remove('is-live');
        root.classList.remove('has-drum');
        STROKE_NAMES.forEach(function (name) { pads[name].removeAttribute('style'); });
    }

    function setUpDrum(studioModule, makeMridangam) {
        var THREE = studioModule.THREE;
        var canvas = $('drum');
        // The mridangam's own measurements, in its own space: it lies along x, treble at +x.
        var AXIS_Y = 0.3;
        var HEADS = {
            treble: { x: 0.58, radius: 0.166, out: 1 },
            bass: { x: -0.572, radius: 0.192, out: -1 }
        };
        var STRIKES = {
            dhi: { head: 'treble' }, nam: { head: 'treble', isEdge: true },
            tha: { head: 'bass' }, thom: { head: 'bass', isEdge: true }
        };
        var MIRROR_SHARE = 0.74;   // how much of the mirror the bass head fills
        // `half` and `tall` are how much must fit, from the centre to the side and to the top.
        // `edge` is where on the rim an edge stroke lands, as an angle from straight up.
        var STAGINGS = {
            wide: {
                half: 1.12, tall: 0.5, table: -0.1, yaw: -1.08, lookY: 0.33, edge: -0.6,
                drum: [0.4, 0, -0.05], mirror: [-0.29, 0, -0.45], mirrorRadius: 0.32, mirrorY: 0.42
            },
            narrow: {
                half: 0.76, tall: 0.66, table: 0, yaw: -1.25, lookY: 0.4, edge: -0.2,
                drum: [0.21, 0, 0], mirror: [-0.42, 0, -0.35], mirrorRadius: 0.31, mirrorY: 0.46
            }
        };

        var studio = studioModule.createStudio(canvas);
        var renderer = studio.renderer;
        var scene = studio.scene;
        studioModule.fitShadow(studio.sun, 1);
        var camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);

        function fade(color, strength) {
            var sheet = document.createElement('canvas');
            sheet.width = sheet.height = 256;
            var pen = sheet.getContext('2d');
            var glow = pen.createRadialGradient(128, 128, 0, 128, 128, 128);
            glow.addColorStop(0, 'rgba(' + color + ',' + strength + ')');
            glow.addColorStop(0.5, 'rgba(' + color + ',' + strength + ')');
            glow.addColorStop(1, 'rgba(' + color + ',0)');
            pen.fillStyle = glow;
            pen.fillRect(0, 0, 256, 256);
            var texture = new THREE.CanvasTexture(sheet);
            texture.colorSpace = THREE.SRGBColorSpace;
            var patch = new THREE.Mesh(
                new THREE.PlaneGeometry(1, 1),
                new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false })
            );
            patch.rotation.x = -Math.PI / 2;
            scene.add(patch);
            return patch;
        }
        var table = fade('232,220,200', 1);
        table.position.y = -0.002;
        table.renderOrder = -2;
        var underDrum = fade('74,48,24', 0.36);
        var underMirror = fade('74,48,24', 0.3);
        underDrum.position.y = underMirror.position.y = 0.004;

        var pivot = new THREE.Group();
        var model = makeMridangam(THREE, studioModule.kit);
        pivot.add(model);
        scene.add(pivot);

        // The skins come as flat discs. Swap in ones with enough rings to bend.
        function bendable(head) {
            var skin = null;
            model.traverse(function (part) {
                if (skin || !part.isMesh) return;
                part.geometry.computeBoundingBox();
                var box = part.geometry.boundingBox;
                // Before the drum is laid over, its length runs along y.
                if (box.max.y - box.min.y < 1e-4 && Math.sign(box.min.y) === head.out) skin = part;
            });
            if (!skin) return null;
            var y = skin.geometry.boundingBox.min.y;
            var radius = skin.geometry.boundingBox.max.x;
            var points = [];
            for (var i = 0; i <= 14; i++) points.push(new THREE.Vector2(Math.max(0.0001, radius * (1 - i / 14)), y));
            if (head.out < 0) points.reverse();
            skin.geometry.dispose();
            skin.geometry = new THREE.LatheGeometry(points, 64);
            return { skin: skin, y: y, radius: radius };
        }

        var glowMap = (function () {
            var sheet = document.createElement('canvas');
            sheet.width = sheet.height = 256;
            var pen = sheet.getContext('2d');
            var ring = pen.createRadialGradient(128, 128, 0, 128, 128, 128);
            ring.addColorStop(0, 'rgba(255,240,205,0)');
            ring.addColorStop(0.6, 'rgba(255,226,160,0.15)');
            ring.addColorStop(0.8, 'rgba(255,214,130,1)');
            ring.addColorStop(0.88, 'rgba(214,92,44,1)');
            ring.addColorStop(1, 'rgba(180,71,43,0)');
            pen.fillStyle = ring;
            pen.fillRect(0, 0, 256, 256);
            var texture = new THREE.CanvasTexture(sheet);
            texture.colorSpace = THREE.SRGBColorSpace;
            return texture;
        })();
        var DUST = 16;
        // How a stroke shows on the head: how bright the ring is, how far it spreads, how
        // much dust it throws, how hard the drum is pushed and how long it all lasts.
        var HITS = {
            call: { ring: 1, reach: 1, dust: 1, kick: 1, roll: 1, ms: 420 },
            perfect: { ring: 1, reach: 1.3, dust: 1, kick: 1.2, roll: 1, ms: 520 },
            good: { ring: 0.8, reach: 1, dust: 0.5, kick: 1, roll: 1, ms: 420 },
            off: { ring: 0.45, reach: 0.6, dust: 0, kick: 0.6, roll: 0.6, ms: 420 },
            wrong: { ring: 0, reach: 0, dust: 0, kick: 0.5, roll: 1.6, ms: 420 }
        };
        HITS.early = HITS.late = HITS.stray = HITS.off;
        var strikes = {};
        STROKE_NAMES.forEach(function (name) {
            var plan = STRIKES[name];
            var head = HEADS[plan.head];
            var ring = new THREE.Mesh(
                new THREE.PlaneGeometry(1, 1),
                new THREE.MeshBasicMaterial({ map: glowMap, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })
            );
            ring.rotation.y = Math.PI / 2;
            var specks = new THREE.BufferGeometry();
            specks.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DUST * 3), 3));
            var dust = new THREE.Points(specks, new THREE.PointsMaterial({
                color: 0xb98a5e, size: 0.02, transparent: true, depthWrite: false, toneMapped: false
            }));
            dust.frustumCulled = false;
            var flights = [];
            for (var i = 0; i < DUST; i++) {
                var angle = (i + Math.random() * 0.6) / DUST * Math.PI * 2;
                var speed = 0.55 + Math.random() * 0.55;
                flights.push([head.out * (0.15 + Math.random() * 0.4), Math.cos(angle) * speed, Math.sin(angle) * speed]);
            }
            // The bass head faces away, so its strikes are for the mirror's camera only.
            // Seen direct, they would glow out from behind the drum.
            if (plan.head === 'bass') {
                ring.layers.set(1);
                dust.layers.set(1);
            }
            pivot.add(ring, dust);
            strikes[name] = {
                head: head, isEdge: plan.isEdge, ring: ring, dust: dust, flights: flights, at: -Infinity, hit: HITS.call
            };
        });
        Object.keys(HEADS).forEach(function (key) {
            HEADS[key].bend = bendable(HEADS[key]);
            HEADS[key].dent = HEADS[key].dentSpeed = 0;
        });

        // The mirror. What it shows is a second camera's view, turned left to right.
        var glass = new THREE.WebGLRenderTarget(768, 768, { type: THREE.HalfFloatType, samples: 4 });
        glass.texture.wrapS = THREE.RepeatWrapping;
        glass.texture.repeat.x = -1;
        glass.texture.offset.x = 1;
        var glassCamera = new THREE.PerspectiveCamera(20, 1, 0.05, 60);
        glassCamera.layers.enable(1);
        var glassSky = new THREE.Color(0xe6dccb);
        var mirror = new THREE.Group();
        var brass = new THREE.MeshStandardMaterial({ color: 0xc08a3e, metalness: 1, roughness: 0.28, envMap: studioModule.kit.chrome, envMapIntensity: 1.3 });
        var wood = new THREE.MeshStandardMaterial({ color: 0x6e4326, roughness: 0.55 });
        var pane = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.MeshBasicMaterial({ map: glass.texture }));
        var frameRing = new THREE.Mesh(new THREE.TorusGeometry(1.03, 0.055, 24, 120), brass);
        var back = new THREE.Mesh(new THREE.CylinderGeometry(1.03, 1.03, 0.06, 96), wood);
        back.rotation.x = Math.PI / 2;
        back.position.z = -0.05;
        var foot = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.5, 0.1, 64), wood);
        foot.scale.z = 0.7;
        var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1, 32), brass);
        mirror.add(pane, frameRing, back, foot, neck);
        mirror.children.forEach(function (part) { part.castShadow = part !== pane; });
        scene.add(mirror);

        var width = 0;
        var height = 0;
        var kick = 0, kickSpeed = 0, roll = 0, rollSpeed = 0;
        var staging = null;

        function onScreen(world) {
            var at = world.clone().project(camera);
            return { x: (at.x + 1) / 2 * width, y: (1 - at.y) / 2 * height };
        }
        // Where a point of the drum shows up: straight on, or by way of the mirror.
        function seen(local, head) {
            var world = pivot.localToWorld(local.clone());
            if (head === HEADS.treble) return onScreen(world);
            var at = world.project(glassCamera);
            return onScreen(pane.localToWorld(new THREE.Vector3(-at.x, at.y, 0)));
        }

        function layout() {
            width = stage.clientWidth;
            height = canvas.clientHeight;
            if (!width || !height) return;
            staging = width >= 600 ? STAGINGS.wide : STAGINGS.narrow;
            renderer.setSize(width, height, false);

            pivot.position.fromArray(staging.drum);
            pivot.rotation.set(0, staging.yaw, 0);
            pivot.updateMatrixWorld(true);
            STROKE_NAMES.forEach(function (name) {
                var strike = strikes[name];
                var reach = strike.isEdge ? strike.head.radius * 0.8 : 0;
                strike.ring.position.set(
                    strike.head.x + strike.head.out * 0.03,
                    AXIS_Y + Math.cos(staging.edge) * reach,
                    Math.sin(staging.edge) * reach * strike.head.out
                );
                strike.dust.position.copy(strike.ring.position);
            });
            var radius = staging.mirrorRadius;
            mirror.scale.setScalar(radius);
            mirror.position.set(staging.mirror[0], staging.mirrorY, staging.mirror[2]);
            mirror.rotation.y = 0.12;
            mirror.updateMatrixWorld(true);
            // The stand is as tall as it has to be to reach the table.
            var drop = staging.mirrorY / radius;
            foot.position.y = 0.05 - drop;
            neck.scale.y = drop - 1.12;
            neck.position.y = -(drop + 1.02) / 2;
            table.position.x = staging.table;
            table.scale.set(staging.half * 1.9, 1.35, 1);
            underDrum.position.set(staging.drum[0], 0.004, staging.drum[2]);
            underDrum.rotation.z = staging.yaw;
            underDrum.scale.set(1.35, 0.72, 1);
            underMirror.position.set(staging.mirror[0], 0.004, staging.mirror[2]);
            underMirror.scale.set(radius * 1.7, radius * 1.2, 1);

            camera.aspect = width / height;
            var elevation = 0.24;
            var half = Math.max(staging.half, staging.tall * camera.aspect);
            var distance = half / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
            var target = new THREE.Vector3(0, staging.lookY, 0);
            camera.position.set(0, target.y + distance * Math.sin(elevation), distance * Math.cos(elevation));
            camera.lookAt(target);
            camera.updateProjectionMatrix();
            camera.updateMatrixWorld(true);

            var bass = pivot.localToWorld(new THREE.Vector3(HEADS.bass.x, AXIS_Y, 0));
            var away = 1.7;
            glassCamera.position.copy(pivot.localToWorld(new THREE.Vector3(HEADS.bass.x - away, AXIS_Y + 0.5, -0.45)));
            glassCamera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(HEADS.bass.radius / MIRROR_SHARE / glassCamera.position.distanceTo(bass)));
            glassCamera.lookAt(bass);
            glassCamera.updateProjectionMatrix();
            glassCamera.updateMatrixWorld(true);

            placePads();
            stir();
        }

        function placePads() {
            ['treble', 'bass'].forEach(function (key) {
                var head = HEADS[key];
                var middle = seen(new THREE.Vector3(head.x, AXIS_Y, 0), head);
                var top = seen(new THREE.Vector3(head.x, AXIS_Y + head.radius, 0), head);
                var size = Math.hypot(top.x - middle.x, top.y - middle.y) * 2;
                // Neither pair of zones may cross into the other's half.
                var spare = 2 * Math.min(middle.x, width - middle.x, Math.abs(middle.x - divide()));
                STROKE_NAMES.filter(function (name) { return strikes[name].head === head; }).forEach(function (name) {
                    var across = strikes[name].isEdge
                        ? Math.max(196, size * 1.3)
                        : Math.max(coarse.matches ? FEEL.coarseCentrePx : 68, size * 0.52);
                    var style = pads[name].style;
                    style.width = Math.min(across, strikes[name].isEdge ? spare : across) + 'px';
                    style.height = across + 'px';
                    style.left = middle.x + 'px';
                    style.top = middle.y + 'px';
                    if (!strikes[name].isEdge) return;
                    var hit = seen(strikes[name].ring.position, head);
                    var out = 1.32;
                    style.setProperty('--label-x', (hit.x - middle.x) * out + 'px');
                    style.setProperty('--label-y', (hit.y - middle.y) * out + 'px');
                });
            });
        }
        // The line between the two pairs of zones.
        function divide() {
            var bass = seen(new THREE.Vector3(HEADS.bass.x, AXIS_Y, 0), HEADS.bass);
            var treble = seen(new THREE.Vector3(HEADS.treble.x, AXIS_Y, 0), HEADS.treble);
            return (bass.x + treble.x) / 2;
        }

        function bend(head, depth) {
            if (!head.bend) return;
            var spots = head.bend.skin.geometry.attributes.position;
            for (var i = 0; i < spots.count; i++) {
                var r = Math.hypot(spots.getX(i), spots.getZ(i)) / head.bend.radius;
                spots.setY(i, head.bend.y - head.out * depth * (1 - r * r));
            }
            spots.needsUpdate = true;
            head.bend.skin.geometry.computeVertexNormals();
        }

        var STILL_MS = 200;
        var awakeUntil = 0;
        var raf = 0;
        var last = 0;

        function render() {
            scene.background = glassSky;
            mirror.visible = false;
            renderer.setRenderTarget(glass);
            renderer.render(scene, glassCamera);
            scene.background = null;
            mirror.visible = true;
            renderer.setRenderTarget(null);
            renderer.render(scene, camera);
        }

        // In short steps: the heads are stiff enough that one long frame would fling them.
        function settleSprings(seconds) {
            for (var left = seconds; left > 0; left -= 0.004) {
                var dt = Math.min(0.004, left);
                kickSpeed += (-420 * kick - 17 * kickSpeed) * dt;
                kick += kickSpeed * dt;
                rollSpeed += (-380 * roll - 15 * rollSpeed) * dt;
                roll += rollSpeed * dt;
                [HEADS.treble, HEADS.bass].forEach(function (head) {
                    head.dentSpeed += (-2600 * head.dent - 26 * head.dentSpeed) * dt;
                    head.dent += head.dentSpeed * dt;
                });
            }
        }

        // Draws only while something is moving, then stops.
        function frame(now) {
            raf = 0;
            settleSprings(Math.min(0.05, Math.max(0, (now - last) / 1000)));
            last = now;
            pivot.position.fromArray(staging.drum);
            pivot.translateX(kick);
            pivot.rotation.z = roll;
            Object.keys(HEADS).forEach(function (key) {
                bend(HEADS[key], HEADS[key].dent);
            });
            STROKE_NAMES.forEach(function (name) {
                var strike = strikes[name];
                var hit = strike.hit;
                // With reduced motion the ring does not spread: it shows in place and fades.
                var still = reduced.matches;
                var t = (now - strike.at) / (still ? STILL_MS : hit.ms);
                var showing = t >= 0 && t < 1;
                strike.ring.visible = showing && hit.ring > 0;
                strike.dust.visible = showing && hit.dust > 0 && !still;
                if (!showing) return;
                var grown = still ? 0.55 : 1 - (1 - t) * (1 - t);
                strike.ring.scale.setScalar(strike.head.radius * (0.7 + (strike.head === HEADS.bass ? 1 : 1.7) * hit.reach * grown));
                strike.ring.material.opacity = hit.ring * (1 - t * t);
                strike.dust.material.opacity = 1 - t;
                strike.dust.geometry.setDrawRange(0, Math.round(DUST * hit.dust));
                var specks = strike.dust.geometry.attributes.position;
                strike.flights.forEach(function (flight, i) {
                    var far = grown * 0.36;
                    specks.setXYZ(i, flight[0] * far, flight[1] * far - 0.1 * t * t, flight[2] * far);
                });
                specks.needsUpdate = true;
            });
            render();
            if (now < awakeUntil) raf = requestAnimationFrame(frame);
        }

        function stir() {
            awakeUntil = performance.now() + 900;
            if (raf) return;
            last = performance.now();
            raf = requestAnimationFrame(frame);
        }

        stage.classList.add('is-live');
        root.classList.add('has-drum');
        layout();
        // Draw the strike marks once, unseen, so the first stroke does not wait for a shader.
        STROKE_NAMES.forEach(function (name) { strikes[name].ring.material.opacity = strikes[name].dust.material.opacity = 0; });
        render();

        new ResizeObserver(function () {
            if (drum && (stage.clientWidth !== width || canvas.clientHeight !== height)) layout();
        }).observe(stage);
        canvas.addEventListener('webglcontextlost', flatten);

        return {
            strike: function (name, kind) {
                var strike = strikes[name];
                var hit = strike.hit = HITS[kind] || HITS.call;
                strike.at = performance.now();
                if (!reduced.matches) {
                    strike.head.dentSpeed = 1.5 * hit.kick;
                    kickSpeed = -strike.head.out * 0.42 * hit.kick;
                    rollSpeed = (strike.isEdge ? 1 : 0.6) * -strike.head.out * 0.75 * hit.roll;
                }
                stir();
            }
        };
    }

    // --- State ----------------------------------------------------------------

    var mode = 'ready';      // ready | playing | paused | ending | over
    var game = null;         // see newGame
    var round = null;        // see planRound
    var next = null;         // the round after this one, planned once this one is judged
    var cues = [];           // sounds not yet handed to the audio clock: { at, name, level }
    var raf = 0;
    var lastFrame = 0;
    var soundOn = recall('sound') !== 'off';

    var coarse = window.matchMedia('(pointer: coarse)');

    // `tries` counts failed practice rounds. `tally` and `off` cover scored rounds only.
    function newGame(day) {
        return {
            day: day, level: 0, attempt: 0, score: 0, streak: 0, strikes: 0, idle: 0, tries: 0,
            tally: { perfect: 0, good: 0, early: 0, late: 0, wrong: 0, missed: 0 },
            offSum: 0, offCount: 0, bestBefore: 0
        };
    }

    // Rounds take turns: a little faster, then one more stroke. Past eight strokes only the
    // tempo is left to raise.
    function strokesAt(level) {
        return Math.min(MAX_STROKES, FIRST_STROKES + Math.floor(level / 2));
    }
    function beatAt(level) {
        var faster = level - (strokesAt(level) - FIRST_STROKES);
        return 60000 / Math.min(MAX_BPM, FIRST_BPM + BPM_STEP * faster);
    }

    // Today's phrases come from the date, the level and how often that level has been tried,
    // so everyone who gets as far hears the same ones. `day` is null in free play.
    function chooser(level) {
        if (!game.day) return Math.random;
        var seed = 2166136261;
        (game.day + '/' + level + '/' + game.attempt).split('').forEach(function (letter) {
            seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619);
        });
        // mulberry32
        return function () {
            seed = seed + 0x6D2B79F5 | 0;
            var mixed = Math.imul(seed ^ seed >>> 15, 1 | seed);
            mixed = mixed + Math.imul(mixed ^ mixed >>> 7, 61 | mixed) ^ mixed;
            return ((mixed ^ mixed >>> 14) >>> 0) / 4294967296;
        };
    }

    // Pass the slots of an earlier round to hear the same phrase again.
    function planRound(callAt, level, again) {
        var strokes = strokesAt(level);
        var beat = beatAt(level);
        var rhythms = RHYTHMS[strokes];
        var random = chooser(level);
        var halves = level === 0 ? rhythms[0] : rhythms[Math.floor(random() * rhythms.length)];
        var answerAt = callAt + COUNTS * beat;
        var slots = [];
        halves.forEach(function (half, i) {
            var before = i ? (half - halves[i - 1]) * beat / 2 : Infinity;
            var choices = STROKE_NAMES.filter(function (name) {
                return i < 2 || name !== slots[i - 1].name || name !== slots[i - 2].name;
            });
            slots.push({
                name: again ? again[i].name : choices[Math.floor(random() * choices.length)],
                half: half,
                callAt: callAt + half * beat / 2,
                due: answerAt + half * beat / 2,
                // Shorter after a close stroke, so the two cannot be played in swapped order.
                early: Math.min(EARLY_MS, before * 0.4),
                windup: false,
                shown: false,
                judged: false,
                verdict: '',
                cued: false,
                el: null
            });
        });
        var plan = {
            level: level, beat: beat, slots: slots,
            callAt: callAt, answerAt: answerAt, endAt: answerAt + COUNTS * beat,
            clean: true, closing: false, hidden: false, scoreBefore: 0, streakBefore: 0, tallyBefore: '',
            // Whether the visitor played in their own turn, and whether they played in his.
            touched: false, jumped: false,
            keepNames: FEEL.lateHints && level === 0 && game.tries >= FEEL.hintNamesAfterTries,
            cuePads: FEEL.lateHints && level === 0 && game.tries >= FEEL.hintPadsAfterTries
        };
        for (var count = 0; count < COUNTS * 2; count++) {
            cues.push({ at: callAt + count * beat, name: 'talam', level: count % COUNTS ? 0.6 : 1.3 });
        }
        slots.forEach(function (slot) { cues.push({ at: slot.callAt, name: slot.name, level: 1 }); });
        cues.sort(function (a, b) { return a.at - b.at; });
        return plan;
    }

    // --- Drawing the round ----------------------------------------------------

    function text(el, value) { if (el.textContent !== value) el.textContent = value; }
    function announce(value) { $('live').textContent = value; }

    function showNumbers() {
        text($('round'), String(game.level + 1));
        text($('score'), String(game.score));
        text($('times'), 'x' + times());
        $('strikes').setAttribute('aria-label', game.strikes + ' of ' + LIVES);
        Array.prototype.forEach.call($('strikes').children, function (dot, i) {
            dot.classList.toggle('is-spent', i < game.strikes);
        });
    }

    function acrossTrack(counts) { return (counts + 0.5) / COUNTS * 100 + '%'; }

    function showSlots() {
        $('slots').replaceChildren.apply($('slots'), round.slots.map(function (slot) {
            slot.el = document.createElement('span');
            slot.el.className = 'tala-slot' + (slot.half % 2 ? ' is-between' : '');
            slot.el.style.left = acrossTrack(slot.half / 2);
            return slot.el;
        }));
    }

    // Plays an element's entrance again, for a word that is the same as the one before it.
    function pop(el) {
        el.classList.remove('is-pop');
        void el.offsetWidth;
        el.classList.add('is-pop');
    }

    // `kind` is 'call' for his strokes and free play, or how a visitor's press was judged.
    var LOOKS = { perfect: 'is-perfect', good: 'is-good', early: 'is-off', late: 'is-off', stray: 'is-off', wrong: 'is-wrong' };
    var litUntil = {};
    function light(name, kind) {
        var pad = pads[name];
        var look = FEEL.gradedHits ? LOOKS[kind] : '';
        pad.classList.remove('is-perfect', 'is-good', 'is-off', 'is-wrong');
        pad.classList.add('is-lit');
        if (look) pad.classList.add(look);
        if (drum) drum.strike(name, FEEL.gradedHits ? kind : 'call');
        litUntil[name] = performance.now() + LIT_MS;
        setTimeout(function () {
            if (performance.now() >= litUntil[name] - 5) pad.classList.remove('is-lit', 'is-perfect', 'is-good', 'is-off', 'is-wrong');
        }, LIT_MS);
    }

    var said = 0;
    function say(words, ms) {
        var mine = ++said;
        $('bubble').textContent = words;
        pop($('bubble'));
        setTimeout(function () {
            if (mine === said) $('bubble').textContent = '';
        }, ms || FEEL.bubbleMs);
    }

    function strike(slot) {
        slot.shown = true;
        slot.el.textContent = slot.name;
        slot.el.classList.add('is-shown');
        light(slot.name, 'call');
        say(slot.name);
        player.act(HAND_OF[slot.name] + 'Hit', 150);
    }

    function hidePhrase() {
        round.hidden = true;
        text($('bubble'), '');
        if (round.keepNames) return;
        round.slots.forEach(function (slot) {
            if (slot.judged) return;
            slot.el.textContent = '';
            slot.el.classList.remove('is-shown');
        });
    }

    function showStatus(counts) {
        var lastStroke = round.slots[round.slots.length - 1].half / 2;
        var turn = counts < COUNTS - 0.5 ? 'listen' : 'yours';
        if (FEEL.turnCue && stage.getAttribute('data-turn') !== turn) stage.setAttribute('data-turn', turn);
        if (round.closing) return;
        if (counts < 0) text($('status'), game.level === 0 && !game.tries ? 'Listen first, then your turn.' : 'Listen in ' + Math.min(4, Math.ceil(-counts)));
        else if (counts < lastStroke + 0.75) text($('status'), 'Listen');
        else if (counts < COUNTS) text($('status'), 'Your turn in ' + Math.min(4, Math.ceil(COUNTS - counts)));
        else text($('status'), 'Your turn');
    }

    function showMarker(counts) {
        var at = ((counts % COUNTS) + COUNTS) % COUNTS;
        var count = Math.floor(at);
        Array.prototype.forEach.call($('counts').children, function (mark, i) {
            mark.classList.toggle('is-now', mode === 'playing' && i === count);
        });
        player.keepTime(at - count, counts >= COUNTS && ADI_TALA[count].arms);
        if (reduced.matches) at = count;
        else if (at > COUNTS - 0.5) at -= COUNTS;
        $('marker').style.left = acrossTrack(at);
    }

    // --- Playing --------------------------------------------------------------

    function times() { return Math.min(MAX_TIMES, 1 + Math.floor(game.streak / STREAK_STEP)); }

    // Misses are free in round one, which repeats until it is clean.
    function practising() { return game.level === 0; }

    // A small mark on the track where the press really fell, early to the left.
    function mark(slot, off) {
        var tick = document.createElement('i');
        tick.className = 'tala-tick';
        tick.style.left = acrossTrack(slot.half / 2 + Math.max(-0.4, Math.min(0.4, off / round.beat)));
        $('slots').appendChild(tick);
    }

    // `off` is how far from the beat a press of the right stroke fell, in ms.
    function judge(slot, verdict, words, off) {
        var quiet = practising() && verdict === 'missed';
        slot.judged = true;
        slot.verdict = verdict;
        // The same head may already be outlined for a later stroke.
        pads[slot.name].classList.toggle('is-next', round.slots.some(function (each) {
            return !each.judged && each.cued && each.name === slot.name;
        }));
        slot.el.textContent = slot.name;
        slot.el.classList.add('is-shown', 'is-' + verdict);
        // In practice a stroke nobody played is not held against anyone.
        if (quiet) slot.el.classList.add('is-quiet');
        hushed++;
        $('verdict').textContent = words || verdict;
        $('verdict').className = 'tala-verdict is-' + (quiet ? 'hush' : verdict);
        pop($('verdict'));
        if (off !== undefined) mark(slot, off);
        if (!practising()) {
            game.tally[verdict]++;
            if (off !== undefined) {
                game.offSum += off;
                game.offCount++;
            }
        }
        if (POINTS[verdict]) {
            game.score = Math.min(MAX_SCORE, game.score + POINTS[verdict] * times());
            game.streak++;
        } else {
            round.clean = false;
            game.streak = 0;
            if (!practising()) {
                game.strikes++;
                player.act('wince', 450);
            }
        }
        showNumbers();
        if (game.strikes >= LIVES) return gameOver();
        if (round.slots.every(function (each) { return each.judged; })) closeRound();
    }

    // What to say after a failed practice round, from what went wrong in it.
    function retryWords() {
        if (!FEEL.lateHints) return 'Try again, copy me.';
        if (!round.touched) return round.jumped ? 'Wait for me, then play it back.' : 'Your turn comes after mine.';
        var wrong = round.slots.some(function (slot) { return slot.verdict === 'wrong'; });
        if (wrong) return game.tries > 1 ? 'Follow the names below.' : 'Watch which name lights up.';
        return game.tries > 1 ? 'Play when the dot gets there.' : 'Try again, copy me.';
    }

    // A clean round gets a note. A round with every stroke perfect gets two and a word.
    function celebrate(flawless) {
        player.act('joy', flawless ? 1200 : 800);
        if (flawless) say('Sabash!', 1200);
        if (!FEEL.chime || !soundOn || !window.Strokes) return;
        var at = performance.now() + 140;
        window.Strokes.playAt('sa', at, FEEL.chimeLevel);
        if (flawless) window.Strokes.playAt('pa', at + round.beat / 2, FEEL.chimeLevel);
    }

    function closeRound() {
        var practice = practising();
        var retry = practice && !round.clean;
        round.closing = true;
        if (round.clean) {
            game.level++;
            game.attempt = 0;
            game.tries = 0;
        } else if (!retry) {
            game.attempt++;
        }
        if (retry) {
            // Or a visitor could collect points here for ever.
            game.score = round.scoreBefore;
            game.streak = round.streakBefore;
            game.tries++;
            showNumbers();
            if (++game.idle >= IDLE_ROUNDS) return pause(true);
        }
        var words = retry ? retryWords() : '';
        next = planRound(round.endAt, game.level, retry && round.slots);
        var more = next.slots.length > round.slots.length;
        if (!retry) {
            words = !round.clean ? 'Not quite. Same length again.'
                : practice ? 'Got it. Misses count from here.'
                : more ? 'Got it. One more stroke now.'
                : next.beat < round.beat ? 'Got it. A little faster now.' : 'Got it. Again.';
        }
        text($('status'), words);
        announce(words + ' Score ' + game.score + ', ' + game.strikes + ' of ' + LIVES + ' misses.');
        if (round.clean) {
            celebrate(round.slots.every(function (slot) { return slot.verdict === 'perfect'; }));
        }
    }

    function closeLate(now) {
        for (var i = 0; i < round.slots.length && mode === 'playing'; i++) {
            var slot = round.slots[i];
            if (!slot.judged && now > slot.due + LATE_MS) judge(slot, 'missed', 'missed ' + slot.name);
        }
    }

    // A word for a press that could not count, gone again soon after.
    var hushed = 0;
    function hush(words) {
        var mine = ++hushed;
        $('verdict').textContent = words;
        $('verdict').className = 'tala-verdict is-hush';
        pop($('verdict'));
        setTimeout(function () {
            if (mine === hushed) $('verdict').textContent = '';
        }, FEEL.strayWordMs);
    }

    function press(name, at) {
        if (soundOn && window.Strokes) {
            window.Strokes.wake();
            window.Strokes.play(name);
        }
        light(name, mode === 'playing' ? answer(name, at) : 'call');
        if (mode === 'ready') player.act('joy', 400);
        // Outside a round the drum is there to be tried, and he names what was played.
        if (mode === 'ready' || mode === 'paused') say(name);
    }

    // Judges a press during a round and returns how it went: a verdict, or 'stray' for
    // a press that belonged to no stroke.
    function answer(name, at) {
        var ownTurn = at >= round.answerAt - EARLY_MS;
        if (ownTurn) {
            game.idle = 0;
            round.touched = true;
        } else {
            round.jumped = true;
        }
        // A press can arrive before the frame that would have closed the stroke before it.
        closeLate(at);
        if (mode !== 'playing') return 'stray';
        // The late window of one stroke can run into the next stroke, so a press goes to the
        // open slot it names before it counts as a wrong stroke on any.
        var open = round.slots.filter(function (each) {
            return !each.judged && at >= each.due - each.early && at <= each.due + LATE_MS;
        });
        var slot = open.find(function (each) { return each.name === name; }) || open[0];
        if (!slot) {
            if (!FEEL.turnCue) return 'stray';
            var ahead = round.slots.find(function (each) { return !each.judged && each.due > at; });
            if (!ownTurn) hush('wait for your turn');
            else if (ahead && ahead.due - at <= FEEL.tooEarlyAheadMs) hush('too early');
            return 'stray';
        }
        var off = at - slot.due;
        if (name !== slot.name) {
            // Very late for a stroke that has already cost a miss: do not charge twice.
            var previous = round.slots[round.slots.indexOf(slot) - 1];
            if (previous && previous.verdict && !POINTS[previous.verdict] && previous.name === name) return 'stray';
            judge(slot, 'wrong', 'that was ' + slot.name);
            return 'wrong';
        }
        var verdict = Math.abs(off) <= PERFECT_MS ? 'perfect' : Math.abs(off) <= GOOD_MS ? 'good' : off < 0 ? 'early' : 'late';
        judge(slot, verdict, verdict === 'good' ? (off < 0 ? 'good, early' : 'good, late') : '', off);
        return verdict;
    }

    function clearCues() {
        STROKE_NAMES.forEach(function (name) { pads[name].classList.remove('is-next'); });
    }

    function beginRound() {
        round.scoreBefore = game.score;
        round.streakBefore = game.streak;
        round.tallyBefore = JSON.stringify([game.tally, game.offSum, game.offCount]);
        clearCues();
        text($('bubble'), '');
        text($('verdict'), '');
        showSlots();
        showNumbers();
    }

    function frame() {
        raf = 0;
        var now = performance.now();
        // A laptop lid can stop the page without ever marking the tab hidden.
        if (now - lastFrame > STALL_MS) return pause();
        lastFrame = now;

        if (next && now >= next.callAt) {
            round = next;
            next = null;
            beginRound();
        }

        var horizon = now + QUEUE_MS + (window.Strokes ? window.Strokes.latency() * 1000 : 0);
        while (cues.length && cues[0].at <= horizon) {
            var cue = cues.shift();
            if (soundOn && window.Strokes) window.Strokes.playAt(cue.name, cue.at, cue.level);
        }

        var counts = (now - round.callAt) / round.beat;
        round.slots.forEach(function (slot) {
            if (!slot.windup && now >= slot.callAt - WINDUP_MS) {
                slot.windup = true;
                player.act(HAND_OF[slot.name] + 'Up', WINDUP_MS + 40);
            }
            if (!slot.shown && now >= slot.callAt) strike(slot);
            if (round.cuePads && !slot.cued && !slot.judged && now >= slot.due - FEEL.hintLeadMs) {
                slot.cued = true;
                pads[slot.name].classList.add('is-next');
            }
        });
        if (!round.hidden && counts >= COUNTS - 1) hidePhrase();
        showStatus(counts);
        showMarker(counts);
        // Presses carry their own time. One still waiting behind this frame must not find
        // its stroke already closed.
        closeLate(now - FEEL.frameGraceMs);
        if (mode === 'playing') raf = requestAnimationFrame(frame);
    }

    function setMode(as) {
        mode = as;
        root.setAttribute('data-mode', as);
        $('switch').disabled = as === 'playing' || as === 'ending';
    }

    // Counts him in with the last four counts of a cycle.
    function play() {
        setMode('playing');
        game.idle = 0;
        var now = performance.now();
        var beat = beatAt(game.level);
        // Far enough ahead that the first count is not cut short by the sound's own delay.
        var lead = 100 + (soundOn && window.Strokes ? window.Strokes.latency() * 1000 : 0);
        round = planRound(now + lead + 4 * beat, game.level);
        for (var count = 1; count <= 4; count++) {
            cues.unshift({ at: round.callAt - count * beat, name: 'talam', level: 0.6 });
        }
        $('start').hidden = true;
        $('over').hidden = true;
        $('marker').hidden = false;
        beginRound();
        player.rest();
        $('pads').focus({ preventScroll: true });
        // Only moves the page when the game does not fit where it is, as on a short screen.
        $('game').scrollIntoView({ block: 'nearest' });
        lastFrame = now;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(frame);
    }

    function halt(as) {
        setMode(as);
        cues = [];
        next = null;
        cancelAnimationFrame(raf);
        player.rest();
        clearCues();
        stage.removeAttribute('data-turn');
        text($('bubble'), '');
        $('marker').hidden = true;
        showMarker(0);
        $('start').hidden = false;
    }

    // The round starts over with a new phrase. Its points go back, but not its misses,
    // so leaving the tab is never the clever move.
    // `waited` is true when nobody played in their own turn for three rounds, which is not a mistake.
    function pause(waited) {
        if (mode !== 'playing') return;
        if (!round.closing) {
            var before = JSON.parse(round.tallyBefore);
            game.attempt++;
            game.score = round.scoreBefore;
            game.streak = round.streakBefore;
            // Like the misses themselves, the strokes that cost one stay counted.
            Object.keys(POINTS).forEach(function (verdict) { game.tally[verdict] = before[0][verdict]; });
            game.offSum = before[1];
            game.offCount = before[2];
        }
        halt('paused');
        showNumbers();
        $('slots').replaceChildren();
        text($('verdict'), '');
        text($('start'), 'Carry on');
        text($('status'), waited === true ? 'I’ll wait. Carry on when ready.' : 'Paused. That round starts over.');
        announce('Paused.');
    }

    document.addEventListener('visibilitychange', function () {
        if (document.hidden) pause(false);
    });

    // --- Game over and the leaderboard ----------------------------------------

    var run = 0;
    var overAt = 0;
    var boardRequest = 0;
    var boards = null;       // { today, all }, each { scores, place }; null until one arrives
    var tab = 'today';

    function best() { return parseInt(recall('tala-best'), 10) || 0; }

    function showLocalBest() {
        $('local').hidden = !best();
        text($('local'), 'Your best on this device: ' + best());
    }

    // The third miss. The track stays up so the stroke that ended it can be seen, he
    // closes with three strokes, and then the score card comes.
    function gameOver() {
        halt('ending');
        $('start').hidden = true;
        run++;
        var mine = run;
        // Kept now, not when the card comes: the tab may be closed during the ending.
        game.bestBefore = best();
        if (game.score > game.bestBefore) remember('tala-best', String(game.score));
        text($('status'), 'That’s three.');
        player.act('wince', 300);
        setTimeout(function () {
            if (run === mine && mode === 'ending') showCard();
        }, FEEL.endings ? playEnding() : FEEL.overHoldMs);
    }

    // Returns how long the ending takes, in ms.
    function playEnding() {
        var now = performance.now();
        var beat = Math.max(600, round.beat);
        var first = now + 350;
        [['tha', 0], ['dhi', 0.5], ['thom', 1]].forEach(function (step) {
            var at = first + step[1] * beat;
            // Handed to the sound shortly before it is due, so Sound off still stops it.
            // A page frozen for the Back button wakes with these overdue. They are dropped.
            setTimeout(function () {
                if (mode !== 'ending' || !soundOn || !window.Strokes || performance.now() > at + 100) return;
                window.Strokes.playAt(step[0], at, FEEL.endingLevel);
                if (step[1] === 1) window.Strokes.playAt('talam', at, 1);
            }, Math.max(0, at - now - QUEUE_MS - (window.Strokes ? window.Strokes.latency() * 1000 : 0)));
            setTimeout(function () {
                if (mode !== 'ending') return;
                light(step[0], 'call');
                player.act(HAND_OF[step[0]] + 'Hit', 150);
            }, at - now);
        });
        return 350 + beat + 450;
    }

    function recap() {
        var tally = game.tally;
        var total = Object.keys(tally).reduce(function (sum, verdict) { return sum + tally[verdict]; }, 0);
        if (!total) return '';
        var lines = tally.perfect ? [tally.perfect + ' of ' + total + ' perfect.'] : [];
        if (game.offCount >= 4) {
            var mean = Math.round(game.offSum / game.offCount / 10) * 10;
            lines.push(Math.abs(mean) < 20 ? 'On the beat.'
                : 'About ' + Math.abs(mean) + ' ms ' + (mean < 0 ? 'early.' : 'late.'));
        }
        return lines.join(' ');
    }

    // The real score is already final. Only the number on the card takes its time.
    function countUp(el, value) {
        var mine = run;
        var from = performance.now();
        if (reduced.matches || !value) return text(el, String(value));
        (function step(now) {
            if (run !== mine || mode !== 'over') return;
            var t = Math.max(0, Math.min(1, (now - from) / FEEL.countUpMs));
            text(el, String(Math.round(value * (1 - Math.pow(1 - t, 3)))));
            if (t < 1) requestAnimationFrame(step);
        })(from);
    }

    function showCard() {
        setMode('over');
        overAt = performance.now();
        $('start').hidden = false;
        var before = game.bestBefore;
        var record = game.score > before;
        // A first score is not a record yet. He thanks the visitor with joined palms.
        if (record && before) player.act('joy', 2500);
        else player.act('clap', 1500);
        showLocalBest();
        text($('verdict'), '');
        text($('status'), kept() + '.');
        text($('start'), 'Play again');
        // The card is named by the real score, not by the number still counting up.
        $('over').setAttribute('aria-label', game.score + ' points');
        countUp($('final'), game.score);
        text($('best'), record && before ? 'points, your best so far.'
            : before && !record ? 'points. Your best is ' + before + '.' : 'points.');
        text($('recap'), recap());
        $('submit').disabled = false;
        text($('submit'), 'Submit');
        text($('copied'), '');
        note('');
        $('name').value = recall('tala-name') || '';
        $('over').hidden = false;
        // Not the name field: a visitor still drumming would type their strokes into it.
        $('over').focus({ preventScroll: true });
        // On a short screen with flat pads the stage shrinks and the button can end up above the view.
        $('start').scrollIntoView({ block: 'nearest' });
        announce('Game over. ' + kept() + '. Score ' + game.score + '.');
    }

    function kept() { return 'Kept the tala for ' + game.level + (game.level === 1 ? ' round' : ' rounds'); }

    $('copy').addEventListener('click', function () {
        var line = kept() + ' on shivu.io/tala: ' + game.score.toLocaleString('en-US');
        var copied = navigator.clipboard ? navigator.clipboard.writeText(line) : Promise.reject();
        copied.then(function () {
            text($('copied'), 'Copied: ' + line);
        }, function () {
            text($('copied'), 'Could not reach the clipboard. Here it is: ' + line);
        });
    });

    function note(value, bad) {
        text($('note'), value);
        $('note').classList.toggle('is-bad', !!bad);
        if (bad) $('name').setAttribute('aria-invalid', 'true');
        else $('name').removeAttribute('aria-invalid');
    }

    function showBoard() {
        ['today', 'all'].forEach(function (name) {
            $('tab-' + name).setAttribute('aria-selected', String(name === tab));
            $('tab-' + name).tabIndex = name === tab ? 0 : -1;
        });
        $('panel').setAttribute('aria-labelledby', 'tala-tab-' + tab);
        if (!boards) return;
        var board = boards[tab];
        $('scores').replaceChildren.apply($('scores'), board.scores.slice(0, 10).map(function (entry, i) {
            var row = document.createElement('li');
            [String(i + 1), entry.name, String(entry.score)].forEach(function (value) {
                var cell = document.createElement('span');
                cell.textContent = value;
                row.appendChild(cell);
            });
            if (board.place === i + 1) {
                row.className = 'is-you';
                row.setAttribute('aria-current', 'true');
            }
            return row;
        }));
        text($('board-note'), board.scores.length ? ''
            : tab === 'today' ? 'Nobody yet today. The front row is yours.' : 'Nobody yet. The front row is yours.');
    }

    function showTab(name) {
        tab = name;
        showBoard();
    }
    $('tabs').addEventListener('click', function (event) {
        if (event.target.id === 'tala-tab-today') showTab('today');
        if (event.target.id === 'tala-tab-all') showTab('all');
    });
    $('tabs').addEventListener('keydown', function (event) {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        showTab(tab === 'today' ? 'all' : 'today');
        $('tab-' + tab).focus();
    });

    // Resolves to { status, data }; data is null unless the answer really is a board.
    function askBoard(options) {
        var abort = new AbortController();
        var timer = setTimeout(function () { abort.abort(); }, 8000);
        options.signal = abort.signal;
        options.cache = 'no-store';
        return fetch('/api/tala/scores', options).then(function (response) {
            return response.json().then(function (body) {
                var usable = response.ok && body && Array.isArray(body.scores);
                if (usable && !(body.today && Array.isArray(body.today.scores))) body.today = { scores: [] };
                return { status: response.status, data: usable ? body : null };
            });
        }).catch(function () {
            return { status: 0, data: null };
        }).then(function (answer) {
            clearTimeout(timer);
            return answer;
        });
    }

    function loadBoard() {
        var mine = ++boardRequest;
        askBoard({}).then(function (answer) {
            if (mine !== boardRequest) return;
            if (!answer.data) return text($('board-note'), 'Leaderboard is offline.');
            boards = { today: { scores: answer.data.today.scores }, all: { scores: answer.data.scores } };
            showBoard();
        });
    }

    // A board with this visitor's row found on it. No rank but the name is there: it
    // already holds a better score.
    function placed(board, name) {
        var row = board.scores.findIndex(function (entry) { return entry.name === name; }) + 1;
        return { scores: board.scores, rank: board.rank || 0, place: board.rank || row };
    }

    function verdictOn(boards, name, daily) {
        var today = boards.today;
        var all = boards.all;
        if (daily && today.rank) {
            return 'You are number ' + today.rank + ' today' + (all.rank ? ' and number ' + all.rank + ' of all time.' : '.');
        }
        if (all.rank) return 'You are number ' + all.rank + ' of all time.';
        var kept = daily && today.place ? today.scores[today.place - 1] : all.place && all.scores[all.place - 1];
        if (kept) return name + ' is still on the board with a better ' + kept.score + '.';
        return 'Not in the top ten this time.';
    }

    $('form').addEventListener('submit', function (event) {
        event.preventDefault();
        if ($('submit').disabled) return;
        var name = $('name').value.trim().toUpperCase();
        if (!/^[A-Z0-9 _-]{1,12}$/.test(name)) {
            note('1 to 12 letters, digits, spaces, _ or -, please.', true);
            $('name').focus();
            return;
        }
        remember('tala-name', name);
        $('name').value = name;
        $('submit').disabled = true;
        note('Sending.');
        var from = run;
        var mine = ++boardRequest;
        var daily = !!game.day;
        askBoard({
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            // The board needs `daily` to keep free play off today's list.
            body: JSON.stringify({ name: name, score: game.score, daily: daily, day: game.day })
        }).then(function (answer) {
            var result = answer.data && { today: placed(answer.data.today, name), all: placed(answer.data, name) };
            if (mine === boardRequest) {
                if (result) {
                    boards = result;
                    showTab(daily && result.today.place ? 'today' : 'all');
                } else if (!boards) {
                    text($('board-note'), 'Leaderboard is offline.');
                }
            }
            if (from !== run) return;
            if (result) {
                text($('submit'), 'Sent');
                note(verdictOn(result, name, daily));
                return;
            }
            $('submit').disabled = false;
            if (answer.status === 400) note('The board did not like that. Try another name.', true);
            else if (answer.status === 429) note('Too many tries. Give it a minute.');
            else note(stored ? 'Leaderboard is offline. Your best is saved on this device.' : 'Leaderboard is offline.');
        });
    });

    // --- Input ----------------------------------------------------------------

    Object.keys(pads).forEach(function (name) {
        var pad = pads[name];
        // A mouse press would focus the pad, and the next key would then ring it in blue.
        pad.addEventListener('mousedown', function (event) { event.preventDefault(); });
        pad.addEventListener('pointerdown', function (event) {
            if (event.button === 0) press(name, event.timeStamp);
        });
        // Assistive tech clicks without a pointer; a real tap was handled on the way down.
        pad.addEventListener('click', function (event) {
            if (event.detail === 0) press(name, event.timeStamp);
            else if (soundOn && window.Strokes) window.Strokes.wake();
        });
        pad.addEventListener('keydown', function (event) {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            if (!event.repeat) press(name, event.timeStamp);
        });
        // Firefox clicks a button when the space bar comes back up.
        pad.addEventListener('keyup', function (event) {
            if (event.key === ' ') event.preventDefault();
        });
    });

    document.addEventListener('keydown', function (event) {
        if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
        if (event.target === $('name')) return;
        // Space would scroll the drum out of view in the middle of a round.
        if (event.key === ' ' && !event.target.closest('button, input, a') && root.getAttribute('data-mode') === 'playing') event.preventDefault();
        // By position first, so the keys work on layouts with no Latin letters.
        var name = CODES[event.code] || KEYS[event.key.toLowerCase()];
        if (name) return press(name, event.timeStamp);
        // Enter starts, and starts again, without a trip to the button.
        // Not in the first moment of the score card, when a key meant for the game would throw the score away.
        var settled = mode !== 'over' || performance.now() - overAt > FEEL.cardHoldMs;
        if (event.key === 'Enter' && settled && !event.target.closest('button, input, a') && !$('start').hidden && !$('start').disabled) {
            event.preventDefault();
            $('start').click();
        }
    });

    $('start').addEventListener('click', function () {
        // Lets the drum sound on an iPhone whose ringer switch is off.
        if (soundOn && navigator.audioSession) navigator.audioSession.type = 'playback';
        if (soundOn && window.Strokes) window.Strokes.wake();
        if (mode !== 'paused') {
            var daily = root.querySelector('[name="tala-kind"]:checked').value === 'daily';
            game = newGame(daily ? new Date().toISOString().slice(0, 10) : null);
        }
        if (!stage.classList.contains('is-tuning')) return begin();
        text($('status'), 'Bringing out the drum.');
        $('start').disabled = true;
        // A slow connection gets the flat pads, and keeps them: swapping mid-phrase would
        // move the thing being played.
        setTimeout(settle, DRUM_WAIT_MS);
        bringDrum().then(begin);
    });

    // The sound has to be awake before the count-in is planned, or its first count is lost.
    function begin() {
        var begun = false;
        function go() {
            if (begun) return;
            begun = true;
            $('start').disabled = false;
            play();
        }
        if (!soundOn || !window.Strokes) return go();
        $('start').disabled = true;
        window.Strokes.wake().then(go, go);
        setTimeout(go, 300);
    }

    // Changing over while paused drops the paused run.
    $('switch').addEventListener('change', function () {
        if (mode !== 'paused') return;
        setMode('ready');
        game = newGame(null);
        showNumbers();
        text($('start'), 'Start');
        text($('status'), INVITATION);
    });

    if (window.Strokes) {
        var showSound = function () {
            $('sound').setAttribute('aria-pressed', String(soundOn));
            text($('sound'), soundOn ? 'Sound on' : 'Sound off');
        };
        $('sound').hidden = false;
        showSound();
        $('sound').addEventListener('click', function () {
            soundOn = !soundOn;
            remember('sound', soundOn ? 'on' : 'off');
            showSound();
            if (soundOn) window.Strokes.wake();
        });
    }

    setMode('ready');
    root.hidden = false;
    player.rest();
    showLocalBest();
    loadBoard();

    // The drum is most of a megabyte, so the page finishes first.
    function whenIdle() {
        if (window.requestIdleCallback) window.requestIdleCallback(bringDrum);
        else setTimeout(bringDrum, 1200);
    }
    if (document.readyState === 'complete') whenIdle();
    else window.addEventListener('load', whenIdle);
})();
