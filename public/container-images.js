// The slide strip scrolls natively. This adds the buttons, the arrow keys and the counter.
(function () {
    'use strict';
    var strip = document.getElementById('deck-strip');
    if (!strip) return;
    var prev = document.getElementById('deck-prev');
    var next = document.getElementById('deck-next');
    var count = document.getElementById('deck-count');
    var total = strip.children.length;
    var calm = window.matchMedia('(prefers-reduced-motion: reduce)');

    function current() {
        return Math.min(total - 1, Math.max(0, Math.round(strip.scrollLeft / strip.clientWidth)));
    }
    // Where the strip is heading. A smooth scroll is still near the old slide when the next press comes.
    var target = 0;
    var idle = 0;
    var pressed = -Infinity;
    function show(index) {
        pressed = performance.now();
        target = Math.min(total - 1, Math.max(0, index));
        strip.scrollTo({ left: target * strip.clientWidth, behavior: calm.matches ? 'auto' : 'smooth' });
    }
    function update() {
        var at = current();
        var words = (at + 1) + ' / ' + total;
        if (count.textContent !== words) count.textContent = words;
        // Not the disabled property: that would drop keyboard focus from the button just pressed.
        prev.setAttribute('aria-disabled', at === 0 ? 'true' : 'false');
        next.setAttribute('aria-disabled', at === total - 1 ? 'true' : 'false');
        if (settles) return;
        clearTimeout(idle);
        idle = setTimeout(sync, 250);
    }
    // A press already knows where it is going. Only a swipe or a drag needs reading back.
    function sync() { if (performance.now() - pressed > 600) target = current(); }
    // Safari before 26 has no scrollend, so there a quiet moment stands in for it.
    var settles = 'onscrollend' in window;
    if (settles) strip.addEventListener('scrollend', sync);

    prev.addEventListener('click', function () { show(target - 1); });
    next.addEventListener('click', function () { show(target + 1); });
    strip.addEventListener('keydown', function (event) {
        var to = { ArrowLeft: target - 1, ArrowRight: target + 1, Home: 0, End: total - 1 }[event.key];
        if (to === undefined) return;
        event.preventDefault();
        show(to);
    });
    strip.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
})();

// The walkthrough. Each scenario says what every pipeline step and every cluster rule does to one image.
(function () {
    'use strict';
    var demo = document.getElementById('ci-demo');
    if (!demo) return;

    var STEP_MS = 850;
    var STEPS = ['build', 'scan', 'sbom', 'sign', 'attest', 'verify'];
    var RULES = ['verify-signature', 'verify-sbom-attestation', 'require-digest'];
    var STAMPS = { scan: 'scanned', sbom: 'SBOM', sign: 'signed', attest: 'attested' };
    var NEVER = ['skip', 'Never ran'];
    var UNASKED = ['skip', 'Not reached'];

    // steps and rules: one [state, words] pair each, in the order of STEPS and RULES.
    var SCENARIOS = [
        {
            pick: 'Went through the pipeline',
            steps: [['done', 'Pushed'], ['done', 'Clean'], ['done', 'Written'], ['done', 'Signed by the build workflow'], ['done', 'Attested'], ['done', 'Job goes green']],
            rules: [['done', 'Yes'], ['done', 'Yes'], ['done', 'Yes. Kyverno rewrote the tag to the verified digest']],
            verdict: 'admitted',
            why: 'Signed by this repo’s workflow, with its SBOM attested. The Pod runs, and it runs the exact digest that was scanned and signed.'
        },
        {
            pick: 'Pushed as-is',
            steps: [['done', 'Pushed'], NEVER, NEVER, NEVER, NEVER, NEVER],
            rules: [['fail', 'No signature at all'], UNASKED, UNASKED],
            verdict: 'rejected',
            why: 'Same Dockerfile, same registry, but nothing vouches for it. The first rule fails and the Pod never starts. That rejection is the whole demo.'
        },
        {
            pick: 'Has a CRITICAL or HIGH finding',
            steps: [['done', 'Pushed'], ['fail', 'Finding. The job fails here'], NEVER, NEVER, NEVER, NEVER],
            rules: [['fail', 'No signature at all'], UNASKED, UNASKED],
            verdict: 'rejected',
            why: 'A vulnerable image never gets a signature, so the cluster turns it away. Scanning comes before signing because a signature means “this image passed”, and once something is in Rekor it is there forever.'
        },
        {
            pick: 'Signed by hand or by another repo',
            steps: [['done', 'Pushed'], NEVER, NEVER, ['odd', 'Signed, with someone else’s identity'], NEVER, NEVER],
            stamp: { sign: ['signed by someone else', true] },
            rules: [['fail', 'Signed, but not by this workflow'], UNASKED, UNASKED],
            verdict: 'rejected',
            why: 'A signature is not enough. Kyverno checks the Fulcio identity, so a signature from any other repo or workflow fails. A local make sign uses your own identity and fails the same way.'
        },
        {
            pick: 'Signed, but no SBOM attestation',
            steps: [['done', 'Pushed'], ['done', 'Clean'], ['done', 'Written'], ['done', 'Signed by the build workflow'], ['skip', 'Missing'], NEVER],
            rules: [['done', 'Yes'], ['fail', 'No attestation'], UNASKED],
            verdict: 'rejected',
            why: 'The signature is right, but the second rule also wants a CycloneDX attestation from the same identity. Without the list of what is inside, the image stays out.'
        }
    ];

    var picks = document.getElementById('ci-picks');
    var image = document.getElementById('ci-image');
    var imageName = document.getElementById('ci-image-name');
    var stamps = document.getElementById('ci-stamps');
    var verdict = document.getElementById('ci-verdict');
    var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    var run = 0;
    var chosen = 0;

    function row(kind, name) { return demo.querySelector('[data-' + kind + '="' + name + '"]'); }
    function set(el, state, words) {
        el.dataset.state = state;
        el.querySelector('.ci-state').textContent = words || '';
    }
    function stamp(words, odd) {
        var li = document.createElement('li');
        li.textContent = words;
        if (odd) li.className = 'is-odd';
        stamps.appendChild(li);
    }
    function clear() {
        STEPS.forEach(function (name) { set(row('step', name), 'idle'); });
        RULES.forEach(function (name) { set(row('rule', name), 'idle'); });
        stamps.textContent = '';
        verdict.textContent = '';
        delete image.dataset.verdict;
    }
    function settle(kind, name, pair, scenario) {
        set(row(kind, name), pair[0], pair[1]);
        if (kind !== 'step') return;
        var special = scenario.stamp && scenario.stamp[name];
        if (special) stamp(special[0], special[1]);
        else if (pair[0] === 'done' && STAMPS[name]) stamp(STAMPS[name]);
    }
    function conclude(scenario) {
        image.dataset.verdict = scenario.verdict;
        var word = document.createElement('p');
        word.className = 'ci-verdict-word is-' + scenario.verdict;
        word.textContent = scenario.verdict === 'admitted' ? 'Admitted' : 'Rejected';
        var why = document.createElement('p');
        why.className = 'ci-verdict-why';
        why.textContent = scenario.why;
        verdict.append(word, why);
    }

    function play(index, asked) {
        var scenario = SCENARIOS[index];
        var mine = ++run;
        chosen = index;
        Array.prototype.forEach.call(picks.children, function (button, i) {
            button.setAttribute('aria-pressed', i === index ? 'true' : 'false');
        });
        imageName.textContent = scenario.pick;
        clear();

        var beats = STEPS.map(function (name, i) { return ['step', name, scenario.steps[i]]; })
            .concat(RULES.map(function (name, i) { return ['rule', name, scenario.rules[i]]; }));

        if (calm.matches) {
            beats.forEach(function (beat) { settle(beat[0], beat[1], beat[2], scenario); });
            conclude(scenario);
            return;
        }
        var at = 0;
        (function next() {
            if (mine !== run) return;
            if (at === beats.length) {
                conclude(scenario);
                // On a phone the answer lands a screen below the buttons.
                var box = demo.getBoundingClientRect();
                var stillHere = box.bottom > 0 && box.top < window.innerHeight;
                if (asked && stillHere) verdict.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
                return;
            }
            var beat = beats[at++];
            // A step that never ran takes no time to not run.
            var quick = beat[2][0] === 'skip';
            if (!quick) set(row(beat[0], beat[1]), 'active');
            setTimeout(function () {
                if (mine !== run) return;
                settle(beat[0], beat[1], beat[2], scenario);
                next();
            }, quick ? STEP_MS / 4 : STEP_MS);
        })();
    }

    SCENARIOS.forEach(function (scenario, index) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'ci-pick';
        button.textContent = scenario.pick;
        button.addEventListener('click', function () { play(index, true); });
        picks.appendChild(button);
    });
    document.getElementById('ci-again').addEventListener('click', function () { play(chosen, true); });

    demo.hidden = false;
    document.querySelector('.ci-lanes').hidden = true;
    document.getElementById('ci-intro').textContent = 'Pick an image and watch what happens to it, first in the pipeline and then at the cluster door.';

    // It starts when it can be seen, not while it is still below the fold.
    var seen = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) return;
        seen.disconnect();
        play(0);
    }, { threshold: 0.35 });
    seen.observe(demo);
})();
