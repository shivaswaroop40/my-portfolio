(function () {
    'use strict';

    if (!window.ResizeObserver || !document.body.animate) return;

    var WIDTH = 14;
    var HEIGHT = 16;
    var LAND_MS = 90;

    var PALETTE = {
        h: '#2A1D1F', H: '#4A3436', s: '#D09468', d: '#A9714B', e: '#0D0E16', m: '#F0BCA0',
        c: '#8F5D3B', C: '#653F2B', t: '#CDBB9C', T: '#B3A083', k: '#3A3340'
    };

    // Every frame faces right.
    var HEAD = [
        '....HHHHHH....',
        '...HhhhhhhH...',
        '...hhhhssss...',
        '...hhssssss...',
        '...dssesses...',
        '...hhssssss...',
        '...hhhhmmhh...',
        '....hhhhhh....'
    ];
    var STANCE = [
        '...cccsscc....',
        '..ccccCcccc...',
        '..CcccCcccC...',
        '..s.ccCcc.s...',
        '..s.ttttt.s...',
        '....ttTtt.....',
        '....tt.tt.....',
        '....kkkkkk....'
    ];
    var FRAMES = {
        idle: HEAD.concat(STANCE),
        blink: HEAD.slice(0, 4).concat('...dssdssds...', HEAD.slice(5), STANCE),
        run0: HEAD.concat([
            '...cccsscc....',
            '..ccccCcccc...',
            '.sCcccCccCss..',
            '.s..ccCcc.....',
            '....tttttt....',
            '..TTTt..ttt...',
            '.kTT.....ttk..',
            '.kk.......kk..'
        ]),
        run1: HEAD.concat([
            '...cccsscc....',
            '...cccCccc....',
            '...CccCccC....',
            '...sccCccss...',
            '....ttttt.....',
            '...TTttt......',
            '..kTT.tt......',
            '..k...kkk.....'
        ]),
        run2: HEAD.concat([
            '...cccsscc....',
            '..ccccCcccc...',
            '..CcccCccCs...',
            '..ssccCcc.s...',
            '....TTTttt....',
            '..tttT..TTT...',
            '.ktt.....TTk..',
            '.kk.......kk..'
        ]),
        run3: HEAD.concat([
            '...cccsscc....',
            '...cccCccc....',
            '...CccCccC....',
            '...sccCccss...',
            '....TTTtt.....',
            '...ttTTT......',
            '..ktt.TT......',
            '..k...kkk.....'
        ]),
        rise: HEAD.concat([
            '..scccsscc.s..',
            '..sCccCcccCs..',
            '..CcccCcccC...',
            '....ccCcc.....',
            '....tttttt....',
            '...TTT.tttk...',
            '..kTT...tkk...',
            '..kk..........'
        ]),
        fall: HEAD.concat([
            '.s.cccsscc.s..',
            '.sCcccCcccCs..',
            '..CcccCcccC...',
            '....ccCcc.....',
            '....ttttt.....',
            '...ttt.ttt....',
            '...TT...tt....',
            '...kkk..kkk...'
        ]),
        land: ['..............', '..............', '..............'].concat(HEAD, [
            '..cccccssccc..',
            '.sCcccCccccCs.',
            '.s.tttttttt.s.',
            '..tttT..Tttt..',
            '..kkk....kkk..'
        ])
    };
    var RUN = ['run0', 'run1', 'run2', 'run3'];

    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    var canvas = document.createElement('canvas');
    canvas.className = 'shiv';
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    canvas.setAttribute('aria-hidden', 'true');
    var pen = canvas.getContext('2d');
    var facingLeft = false;

    function draw(name) {
        pen.setTransform(facingLeft ? -1 : 1, 0, 0, 1, facingLeft ? WIDTH : 0, 0);
        pen.clearRect(0, 0, WIDTH, HEIGHT);
        FRAMES[name].forEach(function (row, y) {
            for (var x = 0; x < WIDTH; x++) {
                if (row[x] === '.') continue;
                pen.fillStyle = PALETTE[row[x]];
                pen.fillRect(x, y, 1, 1);
            }
        });
    }

    // x, y are where his feet are, in the coordinates of the canvas's parent.
    function place(x, y) {
        canvas.style.translate = Math.round(x - canvas.offsetWidth / 2) + 'px ' +
            Math.round(y - canvas.offsetHeight) + 'px';
    }

    function blinkWhile(isIdle) {
        setInterval(function () {
            if (!isIdle() || reduced.matches) return;
            draw('blink');
            setTimeout(function () { if (isIdle()) draw('idle'); }, 160);
        }, 3200);
    }

    var desk = document.querySelector('.still');
    if (desk) onDesk(); else onTrail();

    // Home page: he hops between the things on the table and dives into the one you pick.
    // still.js draws the things and tells each link where its top is (data-perch).
    function onDesk() {
        var DWELL_MS = 100;
        var DIVE_MS = 280;
        var CLICK_MAX_MS = 1000;

        var actor = {
            mode: 'idle',    // idle | jump | land | dive
            at: desk.querySelector('[data-home]'),
            heading: null,   // the element the current jump ends on
            x: 0,
            y: 0,
            from: null,
            to: null,
            lift: 0,
            since: 0,
            duration: 0,
            target: null     // { el, onArrive }
        };
        var raf = 0;
        var dwell = 0;
        var overdue = 0;

        function box(el) {
            var own = el.getBoundingClientRect();
            var stage = desk.getBoundingClientRect();
            return { left: own.left - stage.left, top: own.top - stage.top, width: own.width, height: own.height };
        }

        function perch(el) {
            var at = (el.getAttribute('data-perch') || '50 0').split(' ');
            var b = box(el);
            return { x: b.left + b.width * at[0] / 100, y: b.top + b.height * at[1] / 100 };
        }

        function stand() {
            cancelAnimationFrame(raf);
            raf = 0;
            clearTimeout(overdue);
            actor.mode = 'idle';
            actor.target = null;
            var spot = perch(actor.at);
            actor.x = spot.x;
            actor.y = spot.y;
            canvas.style.rotate = '';
            canvas.style.scale = '';
            canvas.style.opacity = '';
            draw('idle');
            place(actor.x, actor.y);
        }

        function jump(now) {
            actor.heading = actor.target.el;
            actor.from = { x: actor.x, y: actor.y };
            actor.to = perch(actor.heading);
            var distance = Math.hypot(actor.to.x - actor.from.x, actor.to.y - actor.from.y);
            actor.duration = Math.min(actor.target.onArrive ? 300 : 440, 180 + distance * 0.45);
            actor.lift = 36 + distance * 0.12;
            actor.since = now;
            actor.mode = 'jump';
            if (actor.to.x !== actor.from.x) facingLeft = actor.to.x < actor.from.x;
        }

        function land(now) {
            actor.mode = 'land';
            actor.since = now;
            actor.at.dispatchEvent(new CustomEvent('shiv-land'));
            canvas.animate({ transform: ['translateY(4px)', 'none'] }, { duration: LAND_MS * 2, easing: 'ease-out' });
        }

        function dive(now) {
            actor.mode = 'dive';
            actor.since = now;
            var into = (actor.at.getAttribute('data-heart') || '50 50').split(' ');
            var b = box(actor.at);
            actor.from = { x: actor.x, y: actor.y };
            actor.to = { x: b.left + b.width * into[0] / 100, y: b.top + b.height * into[1] / 100 };
            actor.at.dispatchEvent(new CustomEvent('shiv-dive'));
        }

        function finish() {
            var target = actor.target;
            if (!target || !target.onArrive) return;
            var onArrive = target.onArrive;
            target.onArrive = null;
            clearTimeout(overdue);
            onArrive();
            // A same-page link leaves him inside the thing; let him climb back out.
            setTimeout(stand, 600);
        }

        function tick(now) {
            raf = 0;
            var elapsed = Math.max(0, now - actor.since);
            if (actor.mode === 'jump') {
                var t = Math.min(1, elapsed / actor.duration);
                var dy = actor.to.y - actor.from.y;
                actor.x = actor.from.x + (actor.to.x - actor.from.x) * t;
                actor.y = actor.from.y + dy * t - 4 * actor.lift * t * (1 - t);
                draw(dy < 4 * actor.lift * (1 - 2 * t) ? 'rise' : 'fall');
                place(actor.x, actor.y);
                if (t === 1) {
                    actor.at = actor.heading;
                    if (actor.target.el !== actor.at) jump(now);
                    else if (actor.target.onArrive) dive(now);
                    else land(now);
                }
            } else if (actor.mode === 'land') {
                draw('land');
                if (elapsed >= LAND_MS) {
                    if (actor.target.el !== actor.at) jump(now);
                    else if (actor.target.onArrive) dive(now);
                    else return stand();
                }
            } else if (actor.mode === 'dive') {
                var d = Math.min(1, elapsed / DIVE_MS);
                var hop = Math.min(1, d / 0.35);
                var sink = Math.max(0, (d - 0.35) / 0.65);
                canvas.style.rotate = sink > 0 ? '180deg' : '';
                canvas.style.scale = String(1 - 0.6 * sink);
                canvas.style.opacity = String(1 - Math.max(0, (sink - 0.5) * 2));
                draw(sink > 0 ? 'fall' : 'rise');
                place(
                    actor.from.x + (actor.to.x - actor.from.x) * sink,
                    actor.from.y - 26 * hop + (actor.to.y - actor.from.y + 26 + canvas.offsetHeight / 2) * sink
                );
                if (d === 1) return finish();
            }
            raf = requestAnimationFrame(tick);
        }

        function go(el, onArrive) {
            if (actor.mode === 'dive') return;
            var now = performance.now();
            clearTimeout(dwell);
            clearTimeout(overdue);
            actor.target = { el: el, onArrive: onArrive };
            // Frames stop in a hidden tab; the link still has to open.
            if (onArrive) overdue = setTimeout(finish, CLICK_MAX_MS);
            // Asked onto the thing he already stands on, he hops on the spot, so every
            // visit to a thing gets a landing and its stroke.
            if (actor.mode === 'idle') {
                if (actor.at === el && onArrive) dive(now);
                else jump(now);
            }
            if (!raf) raf = requestAnimationFrame(tick);
        }

        function wander(el) {
            if (reduced.matches) return;
            if (actor.target && (actor.target.onArrive || actor.target.el === el)) return;
            go(el, null);
        }

        var seenX, seenY;
        var passedOver = null;
        addEventListener('pointermove', function (event) {
            seenX = event.screenX;
            seenY = event.screenY;
        }, { passive: true });

        Array.prototype.forEach.call(desk.querySelectorAll('.thing'), function (el) {
            el.addEventListener('pointerenter', function (event) {
                if (event.pointerType !== 'mouse') return;
                // A thing that scrolls under a resting mouse was not pointed at.
                if (event.screenX === seenX && event.screenY === seenY) {
                    passedOver = el;
                    return;
                }
                clearTimeout(dwell);
                dwell = setTimeout(wander, DWELL_MS, el);
            });
            // Until the mouse really moves on it.
            el.addEventListener('pointermove', function (event) {
                if (passedOver !== el || event.pointerType !== 'mouse') return;
                if (event.screenX === seenX && event.screenY === seenY) return;
                passedOver = null;
                clearTimeout(dwell);
                dwell = setTimeout(wander, DWELL_MS, el);
            });
            el.addEventListener('pointerleave', function () {
                passedOver = null;
                clearTimeout(dwell);
            });
            el.addEventListener('focus', function () {
                if (el.matches(':focus-visible')) wander(el);
            });
        });

        // A finger has no hover, so he follows the thing under it, also during a scroll.
        var touched = null;
        function follow(event) {
            var finger = event.touches[0];
            var under = finger && document.elementFromPoint(finger.clientX, finger.clientY);
            var el = under && under.closest ? under.closest('.thing') : null;
            if (el === touched) return;
            touched = el;
            if (el && desk.contains(el)) wander(el);
        }
        desk.addEventListener('touchstart', follow, { passive: true });
        desk.addEventListener('touchmove', follow, { passive: true });
        desk.addEventListener('touchend', function () { touched = null; }, { passive: true });
        desk.addEventListener('touchcancel', function () { touched = null; }, { passive: true });

        desk.addEventListener('click', function (event) {
            var el = event.target.closest('.thing');
            if (!el || reduced.matches) return;
            if (!el.href) return wander(el);
            if (event.defaultPrevented || event.button !== 0 ||
                event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            go(el, function () { location.assign(el.href); });
        });

        window.addEventListener('pageshow', function (event) {
            if (event.persisted) stand();
        });

        blinkWhile(function () { return actor.mode === 'idle'; });

        desk.appendChild(canvas);
        stand();
        new ResizeObserver(function () {
            if (actor.mode === 'idle') stand();
        }).observe(desk);
        desk.addEventListener('still-layout', function () {
            if (actor.mode === 'idle') stand();
        });
        // The web font arrives late and moves everything under him.
        if (document.fonts) document.fonts.ready.then(function () {
            if (actor.mode === 'idle') stand();
        });
    }

    // Every other page: a line runs along the bottom with a stop per heading, and he walks
    // it as far as you have read.
    function onTrail() {
        var DROP_MS = 420;
        var DROP_FROM = 240;

        var trail = document.createElement('div');
        trail.className = 'trail';
        trail.setAttribute('aria-hidden', 'true');
        var marks = Array.prototype.map.call(
            document.querySelectorAll('main .section-title, main .entry h3'),
            function (heading) {
                var dot = document.createElement('span');
                dot.className = 'trail-stop';
                trail.appendChild(dot);
                return { heading: heading, dot: dot, at: 0 };
            }
        );
        var end = document.createElement('span');
        end.className = 'trail-stop trail-end';
        trail.appendChild(end);
        trail.appendChild(canvas);
        document.documentElement.classList.add('has-trail');
        document.body.appendChild(trail);

        var mode = reduced.matches ? 'idle' : 'drop';   // drop | land | run | idle
        var since = performance.now();
        var x = 0;
        var goal = 0;
        var cheered = false;
        var raf = 0;

        function floor() { return trail.offsetHeight - 16; }

        function read() {
            var room = document.documentElement.scrollHeight - window.innerHeight;
            return room > 0 ? Math.min(1, Math.max(0, window.scrollY / room)) : 0;
        }

        function span() {
            var start = trail.offsetWidth - end.offsetLeft - end.offsetWidth + 8 + canvas.offsetWidth / 2;
            return { start: start, length: end.offsetLeft + end.offsetWidth / 2 - start };
        }

        // A heading's stop sits where he will be when that heading is a third of the way down the screen.
        function survey() {
            var room = document.documentElement.scrollHeight - window.innerHeight;
            var line = span();
            marks.forEach(function (mark) {
                var top = mark.heading.getBoundingClientRect().top + window.scrollY - window.innerHeight / 3;
                mark.at = room > 0 ? Math.min(1, Math.max(0, top / room)) : 0;
                mark.dot.style.left = line.start + line.length * mark.at + 'px';
            });
        }

        function aim() {
            var line = span();
            var progress = read();
            goal = line.start + line.length * progress;
            marks.forEach(function (mark) {
                mark.dot.classList.toggle('is-passed', progress >= mark.at);
            });
            if (progress < 0.9) cheered = false;
        }

        function tick(now) {
            raf = 0;
            if (mode === 'drop') {
                var t = Math.min(1, (now - since) / DROP_MS);
                draw('fall');
                place(x, floor() - DROP_FROM * (1 - t * t));
                if (t === 1) { mode = 'land'; since = now; }
            } else if (mode === 'land') {
                draw('land');
                place(x, floor());
                if (now - since >= LAND_MS) mode = 'run';
            } else {
                var gap = goal - x;
                if (Math.abs(gap) < 0.5) {
                    x = goal;
                    mode = 'idle';
                    draw('idle');
                    place(x, floor());
                    if (read() > 0.995 && !cheered) {
                        cheered = true;
                        draw('rise');
                        canvas.animate(
                            { transform: ['none', 'translateY(-16px)', 'none'] },
                            { duration: 380, easing: 'ease-out' }
                        ).onfinish = function () { if (mode === 'idle') draw('idle'); };
                    }
                    return;
                }
                mode = 'run';
                facingLeft = gap < 0;
                x += (gap < 0 ? -1 : 1) * Math.min(Math.abs(gap), Math.max(1.5, Math.abs(gap) * 0.2));
                draw(RUN[Math.floor(now / 70) % RUN.length]);
                place(x, floor());
            }
            raf = requestAnimationFrame(tick);
        }

        function follow() {
            aim();
            if (reduced.matches) {
                x = goal;
                draw('idle');
                place(x, floor());
            } else if (!raf) {
                raf = requestAnimationFrame(tick);
            }
        }

        survey();
        aim();
        x = goal;
        follow();
        window.addEventListener('scroll', follow, { passive: true });
        new ResizeObserver(function () { survey(); follow(); }).observe(document.body);
        blinkWhile(function () { return mode === 'idle'; });
    }
})();
