import { THREE, kit, createStudio } from '/things/studio.js';

const stage = document.querySelector('.still');
const canvas = stage.querySelector('.still-canvas');
const links = [...stage.querySelectorAll('.thing')];
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

const ELEVATION = THREE.MathUtils.degToRad(31);
const FOV = 16;
const LABEL_PX = 58;
const REST_YAW = -0.45;
const AWAKE_MS = 2500;
const SIZE = 1.15;
const CELL_PX = 225;

// Wide screens: one arrangement on the table, [x, z, size]. The drum, the laptop and the
// coffee are the big ones. Narrow screens fall back to an even grid.
const WIDE = {
    blocks: [-2.7, -3.6, 1.25], books: [-0.3, -3.9, 1.1], laptop: [2.3, -3.2, 1.7],
    mridangam: [-1.9, 0.2, 1.6], camera: [2.9, 0.9, 1.15],
    flask: [-2.8, 3.8, 1.05], tumbler: [-0.2, 3.7, 1.45], microphone: [2.1, 4.1, 1.15]
};

// Where he stands on each thing, in the thing's own space. Missing ones use the top centre.
const PERCH = {
    mridangam: [0.3, 0.54, 0],
    laptop: [0, 0.774, -0.475],
    camera: [0.23, 0.61, -0.08],
    books: [0, 0.53, 0],
    microphone: [0, 0.93, -0.055],
    flask: [0, 0.962, 0],
    blocks: [-0.317, 0.813, -0.053]
};

let studio;
try {
    studio = createStudio(canvas);
} catch (error) {
    // No WebGL: the plain list of links stays as it is.
}
const reveal = () => {
    document.documentElement.classList.remove('is-loading');
    // The browser went to #contact while the page was still short. Go again now.
    const section = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (section) section.scrollIntoView();
};
if (studio) start(studio).then(reveal, reveal);
else reveal();

function standIn(THREE) {
    const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 48, 32),
        new THREE.MeshStandardMaterial({ color: 0xcdbfa8, roughness: 0.7 })
    );
    ball.position.y = 0.42;
    ball.castShadow = true;
    return new THREE.Group().add(ball);
}

async function start({ renderer, scene, sun }) {
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 600);

    // The table is a pool of warmer paper that fades into the page, so the things share
    // one surface. Each thing also gets a dark patch where it touches it.
    const fade = (inner, outer) => {
        const size = 256;
        const sheet = document.createElement('canvas');
        sheet.width = sheet.height = size;
        const pen = sheet.getContext('2d');
        const glow = pen.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
        glow.addColorStop(0, inner);
        glow.addColorStop(0.55, inner);
        glow.addColorStop(1, outer);
        pen.fillStyle = glow;
        pen.fillRect(0, 0, size, size);
        const texture = new THREE.CanvasTexture(sheet);
        texture.colorSpace = THREE.SRGBColorSpace;
        return texture;
    };
    const flat = map => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
    const table = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flat(fade('rgba(232,220,200,1)', 'rgba(232,220,200,0)')));
    table.rotation.x = -Math.PI / 2;
    table.position.y = -0.002;
    const contact = flat(fade('rgba(74,48,24,0.42)', 'rgba(74,48,24,0)'));

    const things = await Promise.all(links.map(async link => {
        const name = link.dataset.thing;
        const make = await import(`/things/${name}.js`).then(module => module.default, () => standIn);
        const model = make(THREE, kit);
        const pivot = new THREE.Group().add(model);
        scene.add(pivot);
        const raw = new THREE.Box3().setFromObject(model);
        const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), contact);
        blob.rotation.x = -Math.PI / 2;
        blob.position.y = 0.004;
        scene.add(blob);
        return {
            name, link, pivot, model, blob,
            rawSize: Math.max(...raw.getSize(new THREE.Vector3()).toArray()),
            bounds: new THREE.Box3(),
            perch: new THREE.Vector3(),
            heart: new THREE.Vector3(),
            screenX: 0,
            yaw: REST_YAW,
            dip: 0, dipSpeed: 0,
            squash: 0, squashSpeed: 0
        };
    }));

    table.renderOrder = -2;
    scene.add(table);

    // Compiling every shader inside the first frame freezes the page. This builds most
    // of them side by side while the plain list is still showing.
    await renderer.compileAsync(scene, camera);

    stage.classList.add('is-live');

    let width = 0;
    let height = 0;
    let pointerX = null;
    let lastStir = 0;
    let raf = 0;
    let last = 0;

    const point = new THREE.Vector3();
    function toScreen(pivot, local) {
        point.copy(local);
        pivot.localToWorld(point).project(camera);
        return { x: (point.x + 1) / 2 * width, y: (1 - point.y) / 2 * height };
    }

    function layout() {
        width = canvas.clientWidth;
        const wide = matchMedia('(min-width: 1200px)').matches;
        const columns = width >= 640 ? 3 : 2;
        const rows = Math.ceil(things.length / columns);
        const xGap = 1.75;
        // A longer lens on the grid, so far and near rows come out the same size.
        const fov = wide ? FOV : 5;
        camera.fov = fov;
        const half = wide ? 4.3 : (columns - 1) / 2 * xGap + 0.95;
        // In the grid, rows are spaced so each cell is CELL_PX tall on screen.
        const perUnit = width / (2 * half);
        // Things grow with the screen, so the row pitch has to grow with them or a
        // row covers the labels of the row above.
        const zGap = Math.max(CELL_PX, 1.8 * perUnit + LABEL_PX) / (perUnit * Math.sin(ELEVATION));
        let depth = 0;
        const size = new THREE.Vector3();
        things.forEach((thing, index) => {
            // A short last row sits in the middle.
            const spare = things.length % columns;
            const nudge = spare && index >= things.length - spare ? (columns - spare) / 2 : 0;
            const [x, z, scale] = wide ? WIDE[thing.name] : [
                (index % columns - (columns - 1) / 2 + nudge) * xGap,
                (Math.floor(index / columns) - (rows - 1) / 2) * zGap,
                SIZE
            ];
            thing.pivot.position.set(x, 0, z);
            thing.model.scale.setScalar(scale / thing.rawSize);
            thing.pivot.rotation.set(0, 0, 0);
            thing.pivot.scale.setScalar(1);
            thing.pivot.updateMatrixWorld(true);
            thing.bounds.setFromObject(thing.model);
            thing.bounds.min.sub(thing.pivot.position);
            thing.bounds.max.sub(thing.pivot.position);
            thing.bounds.getCenter(thing.heart);
            if (PERCH[thing.name]) thing.perch.fromArray(PERCH[thing.name]).multiplyScalar(thing.model.scale.x);
            else thing.perch.set(thing.heart.x, thing.bounds.max.y, thing.heart.z);
            thing.bounds.getSize(size);
            const foot = Math.max(size.x, size.z) * 1.35;
            thing.blob.scale.set(foot, foot, 1);
            thing.blob.position.set(x, 0.004, z);
            depth = Math.max(depth, Math.abs(z));
        });
        table.scale.set(half * 2, (depth + 1.9) * 2, 1);

        const tall = 2 * depth * Math.sin(ELEVATION) + 1.3 * Math.cos(ELEVATION) + 1.2;
        height = Math.round(tall * perUnit + LABEL_PX);
        canvas.style.height = height + 'px';
        renderer.setSize(width, height, false);

        camera.aspect = width / height;
        const distance = half / (Math.tan(THREE.MathUtils.degToRad(fov / 2)) * camera.aspect);
        const target = new THREE.Vector3(0, 0.1, 0.45);
        camera.position.set(0, target.y + distance * Math.sin(ELEVATION), target.z + distance * Math.cos(ELEVATION));
        camera.lookAt(target);
        // The long lens puts the camera far away. A tight depth range keeps close
        // surfaces, like the laptop screen on its lid, from fighting.
        camera.near = Math.max(0.1, distance - 15);
        camera.far = distance + 15;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();

        const shade = sun.shadow.camera;
        shade.left = -half - 2;
        shade.right = half + 2;
        shade.top = depth + 4;
        shade.bottom = -depth - 4;
        shade.near = 0.5;
        shade.far = 60;
        shade.updateProjectionMatrix();

        // Each link becomes an invisible box over its own thing, with the label hanging below.
        const top = canvas.offsetTop;
        const side = canvas.offsetLeft;
        const corner = new THREE.Vector3();
        things.forEach(thing => {
            thing.pivot.rotation.y = REST_YAW;
            thing.pivot.position.y = 0;
            thing.pivot.updateMatrixWorld(true);
            let left = Infinity, right = -Infinity, high = Infinity, low = -Infinity;
            for (let i = 0; i < 8; i++) {
                corner.set(
                    i & 1 ? thing.bounds.max.x : thing.bounds.min.x,
                    i & 2 ? thing.bounds.max.y : thing.bounds.min.y,
                    i & 4 ? thing.bounds.max.z : thing.bounds.min.z
                );
                const at = toScreen(thing.pivot, corner);
                left = Math.min(left, at.x);
                right = Math.max(right, at.x);
                high = Math.min(high, at.y);
                low = Math.max(low, at.y);
            }
            const boxWidth = wide ? Math.max(right - left, 150) : xGap * width / (2 * half) - 8;
            const boxLeft = (left + right) / 2 - boxWidth / 2;
            const boxHeight = low - high + LABEL_PX;
            const style = thing.link.style;
            style.left = side + boxLeft + 'px';
            style.top = top + high + 'px';
            style.width = boxWidth + 'px';
            style.height = boxHeight + 'px';
            // Where boxes overlap, the one whose label sits higher wins the click.
            style.zIndex = String(3000 - Math.round(high + boxHeight));
            const perch = toScreen(thing.pivot, thing.perch);
            const heart = toScreen(thing.pivot, thing.heart);
            const share = at => ((at.x - boxLeft) / boxWidth * 100).toFixed(1) + ' ' + ((at.y - high) / boxHeight * 100).toFixed(1);
            thing.link.setAttribute('data-perch', share(perch));
            thing.link.setAttribute('data-heart', share(heart));
            thing.screenX = side + (left + right) / 2;
            thing.pivot.rotation.y = thing.yaw;
        });
        stage.dispatchEvent(new CustomEvent('still-layout'));
        stir();
    }

    // Things turn a little toward the pointer, dip when he lands and gulp when he dives in.
    function frame(now) {
        raf = 0;
        const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
        last = now;
        things.forEach(thing => {
            let want = REST_YAW;
            if (!calm.matches && pointerX !== null) {
                want += THREE.MathUtils.clamp((pointerX - thing.screenX) / width, -0.5, 0.5) * 0.9;
                if (thing.link.matches(':hover, :focus-visible')) want += 0.35;
            }
            thing.yaw += (want - thing.yaw) * Math.min(1, dt * 5);
            thing.dipSpeed += (-220 * thing.dip - 16 * thing.dipSpeed) * dt;
            thing.dip += thing.dipSpeed * dt;
            thing.squashSpeed += (-260 * thing.squash - 14 * thing.squashSpeed) * dt;
            thing.squash += thing.squashSpeed * dt;
            thing.pivot.rotation.y = thing.yaw;
            thing.pivot.position.y = thing.dip;
            thing.pivot.scale.set(1 + thing.squash * 0.6, 1 - thing.squash, 1 + thing.squash * 0.6);
        });
        renderer.render(scene, camera);
        if (now - lastStir < AWAKE_MS) raf = requestAnimationFrame(frame);
    }

    function stir() {
        lastStir = performance.now();
        if (!raf) {
            last = lastStir;
            raf = requestAnimationFrame(frame);
        }
    }

    // The environment maps do not survive a lost context, so start over.
    canvas.addEventListener('webglcontextrestored', () => location.reload());
    stage.addEventListener('pointermove', event => {
        pointerX = event.clientX - stage.getBoundingClientRect().left;
        stir();
    });
    stage.addEventListener('pointerleave', () => {
        pointerX = null;
        stir();
    });
    things.forEach(thing => {
        thing.link.addEventListener('shiv-land', () => {
            thing.dipSpeed = -0.7;
            stir();
        });
        thing.link.addEventListener('shiv-dive', () => {
            thing.squashSpeed = 2.2;
            stir();
        });
        thing.link.addEventListener('focus', stir);
        thing.link.addEventListener('blur', stir);
    });

    new ResizeObserver(() => {
        if (canvas.clientWidth !== width) layout();
    }).observe(stage);
    layout();
    // The first frame uploads every texture and builds the last shaders. Drawing it here
    // keeps that pause behind the cover, with the fonts in place when it lifts.
    renderer.render(scene, camera);
    await document.fonts.ready;
}
