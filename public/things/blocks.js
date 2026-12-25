// Beech toy blocks, a few of them painted, stacked into a half-built gate tower.
export default function blocks(THREE, kit) {
    const group = new THREE.Group();
    const build = new THREE.Group();
    build.scale.setScalar(1.12);
    build.position.set(-0.008, 0, -0.06);
    group.add(build);

    let seed = 23;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const between = (a, b) => a + rand() * (b - a);

    const canvasTexture = (size, paint, srgb) => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        paint(canvas.getContext('2d'), size);
        const texture = new THREE.CanvasTexture(canvas);
        if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = 8;
        return texture;
    };

    // Along the grain: u runs with the fibres. Every stroke wraps, so the tile has no seam.
    const longGrain = canvasTexture(1024, (pen, size) => {
        pen.fillStyle = '#c99869';
        pen.fillRect(0, 0, size, size);
        const line = (y, width, style, sway, phase) => {
            pen.strokeStyle = style;
            pen.lineWidth = width;
            for (const wrap of [-size, 0, size]) {
                pen.beginPath();
                for (let x = -8; x <= size + 8; x += 8) {
                    const t = x / size * Math.PI * 2;
                    pen.lineTo(x, y + wrap + sway * (Math.sin(t + phase) + 0.35 * Math.sin(t * 3 + phase * 2.3)));
                }
                pen.stroke();
            }
        };
        for (let i = 0; i < 46; i++) {
            const tone = rand() < 0.5 ? '168,112,66' : '236,200,152';
            line(rand() * size, between(10, 46), `rgba(${tone},${between(0.07, 0.22)})`, between(5, 14), 1 + rand() * 0.6);
        }
        for (let y = 0; y < size; y += between(14, 52)) line(y, between(1.2, 3), `rgba(140,86,48,${between(0.12, 0.34)})`, 9, 1.3);
        for (let i = 0; i < 420; i++) line(rand() * size, between(0.5, 1.4), `rgba(${rand() < 0.6 ? '128,78,44' : '246,216,172'},${between(0.04, 0.13)})`, 9, 1.3);
        // The short dark ray flecks are what separates beech from any other pale wood.
        pen.lineCap = 'round';
        for (let i = 0; i < 5200; i++) {
            const x = rand() * size, y = rand() * size, length = between(5, 24);
            pen.strokeStyle = `rgba(112,64,34,${between(0.14, 0.46)})`;
            pen.lineWidth = between(0.9, 2.3);
            for (const wrap of [0, -size]) {
                pen.beginPath();
                pen.moveTo(x + wrap, y);
                pen.lineTo(x + wrap + length, y + between(-0.6, 0.6));
                pen.stroke();
            }
        }
    }, true);

    // Across the grain: growth rings around a pith outside the block, crossed by fine rays.
    const endGrain = canvasTexture(1024, (pen, size) => {
        pen.fillStyle = '#bd8c5c';
        pen.fillRect(0, 0, size, size);
        const cx = size * 0.3, cy = size * 1.35;
        for (let r = size * 0.3; r < size * 1.6;) {
            const gap = between(20, 52);
            for (let k = 0; k < 7; k++) {
                pen.beginPath();
                pen.arc(cx, cy, r + gap * k / 7, 0, Math.PI * 2);
                pen.strokeStyle = `rgba(104,62,32,${0.03 + 0.2 * (k / 7) ** 3})`;
                pen.lineWidth = gap / 6;
                pen.stroke();
            }
            r += gap;
        }
        for (let i = 0; i < 1500; i++) {
            const a = -Math.PI * rand(), r = between(0.3, 1.5) * size, length = between(20, 150);
            pen.beginPath();
            pen.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
            pen.lineTo(cx + Math.cos(a) * (r + length), cy + Math.sin(a) * (r + length));
            pen.strokeStyle = `rgba(${rand() < 0.6 ? '232,190,140' : '96,56,30'},${between(0.08, 0.3)})`;
            pen.lineWidth = between(0.8, 2);
            pen.stroke();
        }
        for (let i = 0; i < 9000; i++) {
            pen.fillStyle = `rgba(80,44,22,${between(0.08, 0.3)})`;
            pen.fillRect(rand() * size, rand() * size, 1.6, 1.6);
        }
    }, true);

    // R: soft blotches for uneven paint and handling. G: fine grit that decides where paint has chipped.
    const wear = canvasTexture(512, (pen, size) => {
        pen.fillStyle = 'rgb(128,128,0)';
        pen.fillRect(0, 0, size, size);
        const blob = (r, colour, alpha) => {
            const x = rand() * size, y = rand() * size;
            for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
                if (x + dx < -r || x + dx > size + r || y + dy < -r || y + dy > size + r) continue;
                const glow = pen.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
                glow.addColorStop(0, `rgba(${colour},${alpha})`);
                glow.addColorStop(1, `rgba(${colour},0)`);
                pen.fillStyle = glow;
                pen.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
            }
        };
        for (let i = 0; i < 260; i++) blob(between(24, 90), rand() < 0.5 ? '20,20,0' : '236,236,0', 0.22);
        for (let i = 0; i < 1500; i++) blob(between(4, 20), rand() < 0.5 ? '128,0,0' : '128,255,0', 0.42);
    });

    // Average neighbouring facets weighted by area, so bevels roll smoothly while big faces stay flat.
    const smooth = (source, flatness) => {
        const geometry = source.index ? source.toNonIndexed() : source;
        const p = geometry.attributes.position;
        const facets = [], shared = new Map(), keys = [];
        const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
        for (let i = 0; i < p.count; i += 3) {
            a.fromBufferAttribute(p, i);
            b.fromBufferAttribute(p, i + 1).sub(a);
            c.fromBufferAttribute(p, i + 2).sub(a);
            const area = b.cross(c).length();
            const facet = { normal: b.clone().normalize(), area };
            facets.push(facet);
            for (let k = 0; k < 3; k++) {
                const key = [p.getX(i + k), p.getY(i + k), p.getZ(i + k)].map(v => Math.round(v * 2e4)).join();
                keys.push(key);
                if (!shared.has(key)) shared.set(key, []);
                shared.get(key).push(facet);
            }
        }
        const normals = new Float32Array(p.count * 3), edges = new Float32Array(p.count);
        const sum = new THREE.Vector3();
        for (let i = 0; i < p.count; i++) {
            const own = facets[Math.floor(i / 3)];
            sum.set(0, 0, 0);
            for (const other of shared.get(keys[i])) if (other.normal.dot(own.normal) > 0.8) sum.addScaledVector(other.normal, other.area);
            if (sum.lengthSq() < 1e-20) sum.copy(own.normal);
            sum.normalize().toArray(normals, i * 3);
            edges[i] = Math.min(1, (1 - flatness(sum, p.getX(i), p.getY(i))) * 3.4);
        }
        const out = new THREE.BufferGeometry();
        out.setAttribute('position', p);
        out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
        out.setAttribute('edge', new THREE.BufferAttribute(edges, 1));
        return out;
    };

    const BEVEL = 0.0095;
    // True arcs, because the bevel folds over itself wherever a corner is tighter than BEVEL.
    const outline = (shape, points, r) => {
        points.forEach((point, i) => {
            const here = new THREE.Vector2(...point);
            const before = new THREE.Vector2(...points.at(i - 1)).sub(here).normalize();
            const after = new THREE.Vector2(...points[(i + 1) % points.length]).sub(here).normalize();
            const half = Math.acos(before.dot(after)) / 2;
            const centre = before.clone().add(after).setLength(r / Math.sin(half)).add(here);
            const start = Math.atan2(before.x, -before.y), end = Math.atan2(-after.x, after.y);
            shape.absarc(centre.x, centre.y, r, start, end, false);
        });
        shape.closePath();
        return shape;
    };
    const extrude = (shape, depth, curveSegments) => new THREE.ExtrudeGeometry(shape, {
        depth: depth - BEVEL * 2, bevelEnabled: true, bevelSize: BEVEL, bevelThickness: BEVEL,
        bevelOffset: -BEVEL, bevelSegments: 4, curveSegments
    }).translate(0, 0, BEVEL - depth / 2);

    const boxFlat = n => Math.max(Math.abs(n.x), Math.abs(n.y), Math.abs(n.z));
    // All shapes are centred on their own middle. `half` and `kind` describe them to the occlusion shader.
    const box = (w, h, d) => ({
        geometry: smooth(new kit.RoundedBoxGeometry(w, h, d, 4, BEVEL), boxFlat),
        half: [w / 2, h / 2, d / 2], kind: 0
    });
    const cylinder = (r, h) => {
        const profile = [new THREE.Vector2(0, -h / 2)];
        for (const end of [-1, 1]) for (let k = 0; k <= 5; k++) {
            const a = (end < 0 ? k - 5 : k) / 5 * Math.PI / 2;
            profile.push(new THREE.Vector2(r - BEVEL + Math.cos(a) * BEVEL, end * (h / 2 - BEVEL) + Math.sin(a) * BEVEL));
        }
        profile.push(new THREE.Vector2(0, h / 2));
        return {
            geometry: smooth(new THREE.LatheGeometry(profile, 80), n => Math.max(Math.abs(n.y), Math.hypot(n.x, n.z))),
            half: [r, h / 2, r], kind: 1
        };
    };
    const roof = (w, h, d) => {
        const tilt = new THREE.Vector2(h, w / 2).normalize();
        return {
            geometry: smooth(extrude(outline(new THREE.Shape(), [[-w / 2, -h / 2], [w / 2, -h / 2], [0, h / 2]], 0.0115), d, 6),
                n => Math.max(Math.abs(n.z), -n.y, Math.abs(n.x) * tilt.x + n.y * tilt.y)),
            half: [w / 2, h / 2, d / 2], kind: 2
        };
    };
    const arch = (w, h, d, r, rise) => {
        const floor = -h / 2, spring = floor + rise, e = 0.016;
        const shape = new THREE.Shape();
        shape.moveTo(-w / 2 + e, floor);
        shape.lineTo(-r - e, floor);
        shape.quadraticCurveTo(-r, floor, -r, floor + e);
        // No lineTo first: absarc draws it, and a duplicate point there tears the bevel.
        shape.absarc(0, spring, r, Math.PI, 0, true);
        shape.lineTo(r, floor + e);
        shape.quadraticCurveTo(r, floor, r + e, floor);
        shape.lineTo(w / 2 - e, floor);
        shape.quadraticCurveTo(w / 2, floor, w / 2, floor + e);
        shape.lineTo(w / 2, h / 2 - e);
        shape.quadraticCurveTo(w / 2, h / 2, w / 2 - e, h / 2);
        shape.lineTo(-w / 2 + e, h / 2);
        shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - e);
        shape.lineTo(-w / 2, floor + e);
        shape.quadraticCurveTo(-w / 2, floor, -w / 2 + e, floor);
        return {
            geometry: smooth(extrude(shape, d, 22), (n, x, y) => {
                const opening = Math.abs(x) < r + 0.004 && y < spring + r + 0.004 && y > floor + e;
                return Math.max(Math.abs(n.z), opening ? Math.hypot(n.x, n.y) : Math.max(Math.abs(n.x), Math.abs(n.y)));
            }),
            half: [w / 2, h / 2, d / 2], kind: 3, opening: [r, spring]
        };
    };

    const BEECH = null, MUSTARD = 0x5b2a45, TERRACOTTA = 0x8c3f20, BLUE = 0x14524f;
    const CUBE = 0.2, ROD = 0.088;
    const archway = arch(0.54, 0.26, CUBE, 0.145, 0.025);
    const lintel = 0.26, deck = lintel + 0.066;
    const spin = (x, y, z) => new THREE.Euler(x, y, z, 'YXZ');
    const set = [
        { ...archway, at: [-0.14, 0.13, 0], turn: spin(0, 0, 0), grain: 'x', paint: BEECH, tint: 0xffffff },
        { ...box(0.58, 0.066, CUBE), at: [-0.134, lintel + 0.033, 0.004], turn: spin(0, 0.022, 0), grain: 'x', paint: MUSTARD },
        { ...box(CUBE, CUBE, CUBE), at: [-0.285, deck + CUBE / 2, 0.002], turn: spin(0, -0.07, 0), grain: 'y', paint: BLUE },
        { ...cylinder(ROD, CUBE), at: [0.03, deck + CUBE / 2, 0.004], turn: spin(0, 0.6, 0), grain: 'y', paint: BEECH, tint: 0xf3dcc6 },
        { ...box(CUBE, CUBE, CUBE), at: [-0.276, deck + CUBE * 1.5, 0.006], turn: spin(0, 0.2, 0), grain: 'x', paint: BEECH, tint: 0xffe9d8 },
        { ...roof(0.25, 0.125, CUBE), at: [0.034, deck + CUBE + 0.0625, 0.004], turn: spin(0, 0.09, 0), grain: 'z', paint: TERRACOTTA },
        { ...cylinder(ROD, CUBE), at: [0.33, ROD, 0.1], turn: spin(Math.PI / 2, 0.62, 0.9), grain: 'y', paint: BEECH, tint: 0xe9cdb4 }
    ];

    // The studio's ambient light has no occlusion, which makes stacked things float. Each block
    // therefore knows where all the others are and darkens towards the joints and the ground.
    const place = set.map(({ at, turn }) => new THREE.Matrix4().makeRotationFromEuler(turn).setPosition(...at));
    const shared = {
        uLong: { value: longGrain }, uEnd: { value: endGrain }, uWear: { value: wear },
        uInto: { value: place.map(m => m.clone().invert()) },
        uHalf: { value: set.map(({ half, kind }) => new THREE.Vector4(...half, kind)) },
        uOpening: { value: new THREE.Vector2(...archway.opening) }
    };
    const toGrain = {
        x: new THREE.Matrix3().set(1, 0, 0, 0, 1, 0, 0, 0, 1),
        y: new THREE.Matrix3().set(0, 1, 0, 1, 0, 0, 0, 0, 1),
        z: new THREE.Matrix3().set(0, 0, 1, 0, 1, 0, 1, 0, 0)
    };

    const vertexHead = `
        attribute float edge;
        uniform mat4 uPlace;
        uniform mat3 uGrain;
        varying vec3 vGrainPos, vGrainDir, vBuildPos, vBuildDir;
        varying float vEdge;
        void main() {
            vGrainPos = uGrain * position;
            vGrainDir = uGrain * normal;
            vBuildPos = (uPlace * vec4(position, 1.0)).xyz;
            vBuildDir = mat3(uPlace) * normal;
            vEdge = edge;`;
    const fragmentHead = `
        uniform sampler2D uLong, uEnd, uWear;
        uniform mat4 uInto[${set.length}];
        uniform vec4 uHalf[${set.length}];
        uniform vec2 uOpening;
        uniform vec3 uPaint, uTint, uShift;
        uniform float uPainted;
        varying vec3 vGrainPos, vGrainDir, vBuildPos, vBuildDir;
        varying float vEdge;
        float blockHeight, blockRough;

        float gapTo(vec3 p) {
            float nearest = p.y;
            for (int i = 0; i < ${set.length}; i++) {
                vec3 q = (uInto[i] * vec4(p, 1.0)).xyz;
                vec3 h = uHalf[i].xyz;
                float d;
                if (uHalf[i].w == 1.0) {
                    vec2 e = vec2(length(q.xz) - h.x, abs(q.y) - h.y);
                    d = min(max(e.x, e.y), 0.0) + length(max(e, 0.0));
                } else {
                    vec3 e = abs(q) - h;
                    d = min(max(e.x, max(e.y, e.z)), 0.0) + length(max(e, 0.0));
                    if (uHalf[i].w == 2.0) d = max(d, dot(vec2(abs(q.x), q.y - h.y), normalize(vec2(2.0 * h.y, h.x))));
                    if (uHalf[i].w == 3.0) {
                        vec2 o = vec2(q.x, max(q.y - uOpening.y, 0.0));
                        d = max(d, uOpening.x - length(o));
                    }
                }
                nearest = min(nearest, d);
            }
            return nearest;
        }
        float openness() {
            vec3 n = normalize(vBuildDir);
            float shade = 0.0, weight = 1.0;
            for (int i = 1; i <= 5; i++) {
                float reach = 0.007 * pow(1.9, float(i));
                shade += weight * clamp((reach - gapTo(vBuildPos + n * reach)) / reach, 0.0, 1.0);
                weight *= 0.82;
            }
            return mix(0.24, 1.0, clamp(1.0 - shade * 0.3, 0.0, 1.0));
        }
        void main() {`;
    const surface = `
        vec3 side = pow(abs(normalize(vGrainDir)), vec3(8.0));
        side /= side.x + side.y + side.z;
        vec3 g = vGrainPos + uShift;
        vec3 wood = side.x * texture2D(uEnd, vGrainPos.yz * 2.9 + 0.5).rgb
                  + side.y * texture2D(uLong, g.xz * 1.75).rgb
                  + side.z * texture2D(uLong, g.xy * 1.75 + 0.37).rgb;
        vec2 blotch = side.x * texture2D(uWear, g.yz * 2.3).rg
                    + side.y * texture2D(uWear, g.xz * 2.3).rg
                    + side.z * texture2D(uWear, g.xy * 2.3 + 0.5).rg;
        float fibre = dot(wood, vec3(0.333));
        // Fingers polish and darken the corners of bare wood.
        vec3 bare = wood * uTint * (0.9 + 0.2 * blotch.r) * (1.0 - 0.13 * vEdge);
        vec3 coat = uPaint * (0.76 + 0.48 * blotch.r) * (0.72 + 0.6 * fibre);
        coat = mix(coat, coat * 1.25 + 0.015, vEdge * 0.5);
        float kept = uPainted * (1.0 - smoothstep(0.9, 0.96, vEdge * 0.55 + blotch.g * 0.72 + (blotch.r - 0.5) * 0.7));
        diffuseColor.rgb = mix(bare * mix(1.0, 0.9, uPainted), coat, kept);
        blockHeight = fibre * mix(0.0016, 0.0007, kept) + kept * 0.0009;
        blockRough = mix(0.62 - 0.12 * vEdge, 0.4, kept) + (blotch.r - 0.5) * 0.16;`;

    set.forEach(({ geometry, grain, paint, tint = 0xffffff }, i) => {
        const painted = paint !== BEECH;
        const own = {
            uPlace: { value: place[i] },
            uGrain: { value: toGrain[grain] },
            uPaint: { value: new THREE.Color(paint ?? 0xffffff) },
            uTint: { value: new THREE.Color(tint) },
            uShift: { value: new THREE.Vector3(rand(), rand(), rand()) },
            uPainted: { value: painted ? 1 : 0 }
        };
        const material = new THREE.MeshStandardMaterial({ envMapIntensity: 0.9 });
        material.customProgramCacheKey = () => 'toy-blocks';
        material.onBeforeCompile = shader => {
            Object.assign(shader.uniforms, shared, own);
            shader.vertexShader = shader.vertexShader.replace('void main() {', vertexHead);
            shader.fragmentShader = shader.fragmentShader
                .replace('void main() {', fragmentHead)
                .replace('#include <map_fragment>', surface)
                .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = blockRough;')
                .replace('#include <normal_fragment_maps>', `
                    vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
                    vec3 rx = cross(py, normal), ry = cross(normal, px);
                    float det = dot(px, rx);
                    normal = normalize(abs(det) * normal - sign(det) * (dFdx(blockHeight) * rx + dFdy(blockHeight) * ry));`)
                .replace('#include <aomap_fragment>', `
                    float open = openness();
                    // Light reaching a joint has bounced off warm wood, so the shade is warm too.
                    reflectedLight.indirectDiffuse *= pow(vec3(open), vec3(0.85, 1.0, 1.12));
                    reflectedLight.indirectSpecular *= open * open;`);
        };
        const mesh = new THREE.Mesh(geometry, material);
        mesh.applyMatrix4(place[i]);
        build.add(mesh);
    });

    group.traverse(part => { if (part.isMesh) { part.castShadow = true; part.receiveShadow = true; } });
    return group;
}
