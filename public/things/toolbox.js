// A red steel cantilever toolbox pulled open: trays fanned out front and back on their
// links, rear lid up, a tape measure, spanner and screwdriver lying in the top trays.
export default function toolbox(THREE, kit) {
    const group = new THREE.Group();
    // The box is built square to the axes, then turned so the fan of trays shows from the front.
    const box = new THREE.Group();
    box.rotation.y = -0.2;
    group.add(box);

    const LONG = 0.82, WALL = 0.007;
    let seed = 53;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const between = (a, b) => a + rand() * (b - a);

    const add = (parent, geometry, material, x = 0, y = 0, z = 0) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        parent.add(mesh);
        return mesh;
    };
    const block = (w, h, d, r = 0.003, segments = 1) => new kit.RoundedBoxGeometry(w, h, d, segments, r);

    const surface = (w, h, fill) => {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const pen = canvas.getContext('2d');
        pen.fillStyle = fill;
        pen.fillRect(0, 0, w, h);
        return pen;
    };
    const texture = (pen, srgb = false) => {
        const map = new THREE.CanvasTexture(pen.canvas);
        if (srgb) map.colorSpace = THREE.SRGBColorSpace;
        map.wrapS = map.wrapT = THREE.RepeatWrapping;
        map.anisotropy = 8;
        return map;
    };
    const glow = (pen, x, y, r, rgb, alpha) => {
        const g = pen.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(${rgb},${alpha})`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        pen.fillStyle = g;
        pen.fillRect(x - r, y - r, r * 2, r * 2);
    };

    // ExtrudeGeometry shades every facet flat; average neighbours so bevels and curves reflect smoothly.
    const smooth = (geometry, degrees = 42) => {
        const p = geometry.attributes.position, n = geometry.attributes.normal;
        const limit = Math.cos(THREE.MathUtils.degToRad(degrees));
        const shared = new Map(), keys = [], normals = [];
        for (let i = 0; i < p.count; i++) {
            const key = [p.getX(i), p.getY(i), p.getZ(i)].map(c => Math.round(c * 1e5)).join();
            keys.push(key);
            normals.push(new THREE.Vector3().fromBufferAttribute(n, i));
            if (!shared.has(key)) shared.set(key, []);
            shared.get(key).push(normals[i]);
        }
        const sum = new THREE.Vector3();
        for (let i = 0; i < p.count; i++) {
            if (Math.abs(normals[i].z) > 0.999) continue;
            sum.set(0, 0, 0);
            for (const other of shared.get(keys[i])) if (other.dot(normals[i]) > limit) sum.add(other);
            sum.normalize();
            n.setXYZ(i, sum.x, sum.y, sum.z);
        }
        return geometry;
    };
    const extrude = (shape, depth, bevel, curveSegments = 12) => smooth(new THREE.ExtrudeGeometry(shape, {
        depth: depth - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel,
        bevelOffset: -bevel, bevelSegments: 3, curveSegments
    })).translate(0, 0, bevel - depth / 2);
    const roundRect = (w, h, r) => {
        const s = new THREE.Shape(), x = w / 2, y = h / 2;
        const [a, b, c, d] = Array.isArray(r) ? r : [r, r, r, r];
        s.absarc(x - a, y - a, a, 0, Math.PI / 2);
        s.absarc(-x + b, y - b, b, Math.PI / 2, Math.PI);
        s.absarc(-x + c, -y + c, c, Math.PI, Math.PI * 1.5);
        s.absarc(x - d, -y + d, d, Math.PI * 1.5, Math.PI * 2);
        s.closePath();
        return s;
    };

    // Enamel knocked off down to steel. One packed map drives gloss (R), roughness (G) and
    // metalness (B), so a chip goes dull and metallic exactly where its colour changes.
    const enamel = (w, h, { chips, inset = 12, scale = 1, scratches = 14, grime = 0.35 }) => {
        const colour = surface(w, h, '#7d0e0a');
        const packed = surface(w, h, 'rgb(225,66,0)');
        const height = surface(w, h, '#c0c0c0');
        for (let i = 0; i < 26; i++) {
            glow(colour, rand() * w, rand() * h, between(0.2, 0.9) * h, rand() < 0.5 ? '62,5,4' : '172,34,22', between(0.05, 0.13));
            glow(packed, rand() * w, rand() * h, between(0.2, 0.7) * h, '120,130,0', between(0.08, 0.3));
        }
        // Broad, faint dents, so highlights wander the way they do on pressed sheet.
        for (let i = 0; i < 18; i++) glow(height, rand() * w, rand() * h, between(0.25, 0.8) * h, rand() < 0.5 ? '120,120,120' : '255,255,255', between(0.08, 0.3));
        const dirt = colour.createLinearGradient(0, 0, 0, h);
        dirt.addColorStop(0, 'rgba(30,14,8,0)');
        dirt.addColorStop(0.6, 'rgba(30,14,8,0)');
        dirt.addColorStop(1, `rgba(30,14,8,${grime})`);
        colour.fillStyle = dirt;
        colour.fillRect(0, 0, w, h);

        for (let i = 0; i < scratches; i++) {
            const x = rand() * w, y = rand() * h, angle = between(-0.5, 0.5) + (rand() < 0.25 ? 1.4 : 0), reach = between(12, 90) * scale;
            const deep = rand() < 0.3;
            for (const [pen, style, width] of [[colour, deep ? 'rgba(150,140,132,0.8)' : 'rgba(214,92,76,0.45)', deep ? 1.4 : 1], [packed, deep ? 'rgba(20,110,200,0.8)' : 'rgba(60,150,0,0.6)', 1.6]]) {
                pen.strokeStyle = style;
                pen.lineWidth = width * scale;
                pen.beginPath();
                pen.moveTo(x, y);
                pen.quadraticCurveTo(x + Math.cos(angle) * reach * 0.5, y + Math.sin(angle) * reach * 0.5 + 3, x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
                pen.stroke();
            }
        }

        const chip = (x, y, r) => {
            const outline = [];
            const count = 9, stretch = between(0.8, 2), lean = rand() < 0.5;
            for (let i = 0; i < count; i++) {
                const a = i / count * Math.PI * 2, reach = r * between(0.55, 1.15);
                outline.push([Math.cos(a) * reach * (lean ? stretch : 1), Math.sin(a) * reach * (lean ? 1 : stretch)]);
            }
            const blot = (pen, style, grow, dx = 0, dy = 0) => {
                pen.fillStyle = style;
                pen.beginPath();
                outline.forEach(([px, py], i) => pen[i ? 'lineTo' : 'moveTo'](x + px * grow + dx, y + py * grow + dy));
                pen.closePath();
                pen.fill();
            };
            const rusty = rand() < 0.35;
            const tone = Math.round(between(118, 158));
            blot(colour, 'rgba(48,10,8,0.9)', 1.22);
            blot(colour, rusty ? '#6b4029' : `rgb(${tone},${tone - 4},${tone - 10})`, 0.95, 0.4, 0.6);
            if (rusty) glow(colour, x, y, r * 2.4, '92,44,18', 0.4);
            blot(packed, rusty ? 'rgb(0,200,90)' : 'rgb(0,112,235)', 1.02);
            blot(height, '#505050', 1.05);
        };
        // Knocks land in the same few places over the years, and the rest of the edge just rubs.
        const round = w * 2 + h * 2;
        const knocks = Array.from({ length: Math.ceil(chips / 9) }, () => rand() * round);
        for (let i = 0; i < chips; i++) {
            const struck = rand() < 0.7;
            const inward = inset * rand() ** (struck ? 1.8 : 6);
            const side = struck ? (knocks[Math.floor(rand() * knocks.length)] + between(-1, 1) * rand() * h * 0.35 + round) % round : rand() * round;
            const r = (1 + rand() ** 5 * (struck ? 11 : 4)) * scale;
            const [x, y] = side < w ? [side, inward] : side < w * 2 ? [side - w, h - inward]
                : side < w * 2 + h ? [inward, side - w * 2] : [w - inward, side - w * 2 - h];
            chip(x, y, r);
            if (r > 5 * scale) for (let k = 0; k < 4; k++) chip(x + between(-3, 3) * r, y + between(-1, 1) * r, r * between(0.15, 0.4));
        }
        for (let i = 0; i < chips / 14; i++) chip(rand() * w, rand() * h, between(1, 3.4) * scale);

        const orm = texture(packed);
        return new THREE.MeshPhysicalMaterial({
            map: texture(colour, true), roughnessMap: orm, metalnessMap: orm, clearcoatMap: orm,
            bumpMap: texture(height), bumpScale: 1.4, roughness: 1, metalness: 1,
            clearcoat: 1, clearcoatRoughness: 0.14, envMapIntensity: 0.95
        });
    };
    const paint = {
        bodySide: enamel(1024, 256, { chips: 110, grime: 0.5 }),
        bodyEnd: enamel(512, 256, { chips: 62, grime: 0.5 }),
        traySide: enamel(1024, 128, { chips: 74, inset: 8, grime: 0.25 }),
        trayEnd: enamel(256, 128, { chips: 26, inset: 8, grime: 0.25 }),
        lid: enamel(1024, 256, { chips: 90, scratches: 30, grime: 0.15 }),
        floor: enamel(1024, 256, { chips: 60, scratches: 90, grime: 0.3 }),
        rim: enamel(2048, 32, { chips: 150, inset: 30, scale: 0.9, scratches: 8, grime: 0 })
    };
    paint.floor.color.set(0xa89c94);

    const brushed = (() => {
        const pen = surface(256, 256, 'rgb(0,120,255)');
        for (let i = 0; i < 700; i++) {
            pen.fillStyle = `rgba(0,${Math.round(between(60, 200))},255,0.35)`;
            pen.fillRect(rand() * 256 - 60, rand() * 256, between(40, 220), 1);
        }
        for (let i = 0; i < 24; i++) glow(pen, rand() * 256, rand() * 256, between(10, 46), '0,210,235', 0.5);
        return texture(pen);
    })();
    const metal = (color, roughness, polished = false) => new THREE.MeshPhysicalMaterial({
        color, metalness: 1, roughness, roughnessMap: brushed,
        ...(polished && kit.chrome ? { envMap: kit.chrome, envMapIntensity: 1.25 } : {})
    });
    const tube = metal(0xb4b2ac, 0.46, true);
    const zinc = metal(0xa9a8a2, 0.85);
    const vanadium = metal(0xa3a29d, 0.5, true);
    const dark = new THREE.MeshStandardMaterial({ color: 0x1b1a19, roughness: 0.62 });

    // Sheet-steel tray: four thin walls, a floor, and the top edge rolled over into a bead.
    const tray = (y, z, height, depth, side, end) => {
        const t = new THREE.Group();
        t.position.set(0, y, z);
        for (const s of [-1, 1]) {
            add(t, block(LONG, height, WALL), side, 0, height / 2, s * (depth - WALL) / 2);
            const wall = add(t, block(depth, height, WALL), end, s * (LONG - WALL) / 2, height / 2, 0);
            wall.rotation.y = Math.PI / 2;
        }
        const bottom = add(t, block(LONG - 0.004, depth - 0.004, WALL), paint.floor, 0, WALL / 2 + 0.001, 0);
        bottom.rotation.x = -Math.PI / 2;
        const edge = roundRect(LONG, depth, 0.008).getSpacedPoints(190).slice(0, -1).map(p => new THREE.Vector3(p.x, 0, p.y));
        add(t, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge, true), 190, 0.0068, 6, true), paint.rim, 0, height, 0);
        box.add(t);
        return t;
    };

    const BODY = 0.37, HALF = BODY / 2, bodyH = 0.225, midH = 0.095, topH = 0.1;
    const step = { z: 0.145, y: 0.142 };
    const mid = { y: 0.25, z: 0.215 };
    const top = { y: mid.y + step.y, z: mid.z + step.z };

    const body = tray(0.012, 0, bodyH, BODY, paint.bodySide, paint.bodyEnd);
    // Pressed stiffening swages along the body, and the folded foot it stands on.
    for (const s of [-1, 1]) {
        for (const y of [0.07, 0.145]) {
            const bead = add(body, new THREE.CapsuleGeometry(0.009, LONG - 0.13, 6, 14).rotateZ(Math.PI / 2), paint.rim, 0, y, s * (HALF - 0.003));
            bead.scale.z = 0.7;
        }
        add(box, block(LONG - 0.03, 0.02, 0.03, 0.004), dark, 0, 0.01, s * (HALF - 0.03));
    }
    const tops = {};
    for (const s of [-1, 1]) {
        tray(mid.y, s * mid.z, midH, HALF, paint.traySide, paint.trayEnd);
        tops[s] = tray(top.y, s * top.z, topH, HALF, paint.traySide, paint.trayEnd);
        for (const x of [-0.14, 0.17]) add(tops[s], block(0.004, topH * 0.8, HALF - 0.014, 0.0015), paint.trayEnd, x, topH * 0.42, 0);
    }

    // The links: two parallel flat straps a side at each end, riveted through all three tiers.
    const rivet = new THREE.LatheGeometry([[0, 0.0065], [0.004, 0.006], [0.0075, 0.004], [0.0095, 0.001], [0.0095, -0.003]].map(([r, h]) => new THREE.Vector2(r, h)).reverse(), 20).rotateZ(-Math.PI / 2);
    const washer = new THREE.CylinderGeometry(0.0125, 0.0125, 0.002, 24).rotateZ(Math.PI / 2);
    const reach = Math.hypot(step.z, step.y) * 2;
    const strap = (() => {
        const s = roundRect(reach + 0.026, 0.024, 0.0119);
        return extrude(s, 0.005, 0.0012, 6).rotateY(Math.PI / 2);
    })();
    for (const end of [-1, 1]) for (const s of [-1, 1]) for (const offset of [-0.047, 0.043]) {
        const z0 = s * (mid.z - step.z + offset), y0 = mid.y + 0.05 - step.y;
        const x = end * (LONG / 2 + (offset < 0 ? 0.0045 : 0.0095));
        const link = add(box, strap, zinc, x, y0 + step.y, z0 + s * step.z);
        link.rotation.x = -s * Math.atan2(step.y, step.z);
        for (let k = 0; k < 3; k++) {
            const y = y0 + k * step.y, z = z0 + s * k * step.z;
            add(box, washer, tube, x + end * 0.003, y, z);
            add(box, rivet, tube, x + end * 0.004, y, z).rotation.y = end < 0 ? Math.PI : 0;
        }
    }

    // Carry handles: one bent steel tube per half, meeting in the hand when the box is shut.
    const bent = (points, r) => {
        const path = new THREE.CurvePath();
        let from = points[0];
        for (let i = 1; i < points.length - 1; i++) {
            const a = points[i].clone().add(points[i - 1].clone().sub(points[i]).setLength(r));
            const b = points[i].clone().add(points[i + 1].clone().sub(points[i]).setLength(r));
            path.add(new THREE.LineCurve3(from, a));
            path.add(new THREE.QuadraticBezierCurve3(a, points[i], b));
            from = b;
        }
        path.add(new THREE.LineCurve3(from, points[points.length - 1]));
        return path;
    };
    const v = (x, y, z) => new THREE.Vector3(x, y, z);
    for (const s of [-1, 1]) {
        const x = LONG / 2 + 0.024, foot = s * (top.z - 0.035), crest = s * (top.z - 0.075);
        const y0 = top.y + 0.025, y1 = top.y + topH + 0.125;
        add(box, new THREE.TubeGeometry(bent([v(-x, y0, foot), v(-x, y1, crest), v(x, y1, crest), v(x, y0, foot)], 0.05), 96, 0.0115, 12), tube);
        for (const end of [-1, 1]) {
            add(box, new THREE.SphereGeometry(0.0117, 14, 10), tube, end * x, y0, foot);
            const saddle = add(box, block(0.012, 0.03, 0.044, 0.004), zinc, end * (LONG / 2 + 0.016), y0 + 0.028, foot - s * 0.007);
            saddle.rotation.x = -s * 0.2;
        }
    }

    // Rear lid, hinged on the outer edge of the back tray and leaning against its stop.
    const lid = new THREE.Group();
    lid.position.set(0, top.y + topH + 0.006, -top.z - HALF / 2 - 0.006);
    lid.rotation.x = -0.24;
    const LID = 0.205;
    add(lid, block(LONG + 0.012, LID, WALL), paint.lid, 0, LID / 2 + 0.006, 0);
    add(lid, block(LONG + 0.012, 0.01, 0.026, 0.0035), paint.rim, 0, LID + 0.004, 0.0095);
    for (const s of [-1, 1]) add(lid, block(0.007, LID, 0.024, 0.003), paint.trayEnd, s * (LONG / 2 + 0.003), LID / 2 + 0.006, 0.009);
    add(lid, new THREE.CylinderGeometry(0.0055, 0.0055, LONG - 0.03, 12).rotateZ(Math.PI / 2), zinc, 0, 0.001, 0.004);
    for (let i = 0; i < 9; i++) add(lid, new THREE.CylinderGeometry(0.008, 0.008, 0.045, 14).rotateZ(Math.PI / 2), paint.trayEnd, -0.34 + i * 0.085, 0.001, 0.004);
    box.add(lid);

    // Hasp and staple on the front tray.
    add(tops[1], block(0.06, 0.05, 0.005, 0.002), zinc, 0, 0.06, HALF / 2 + 0.002);
    add(tops[1], new THREE.TorusGeometry(0.013, 0.0035, 8, 20, Math.PI).rotateZ(-Math.PI / 2), tube, 0, 0.06, HALF / 2 + 0.006).rotation.y = -Math.PI / 2;
    for (const s of [-1, 1]) for (const y of [0.045, 0.075]) add(tops[1], rivet, tube, s * 0.022, y, HALF / 2 + 0.003).rotation.set(0, -Math.PI / 2, 0);

    // Combination spanner, lying along x with the open jaw at +x.
    const spanner = (length, material) => {
        const g = new THREE.Group(), R = length * 0.085, half = length / 2;
        const thick = length * 0.036;
        const jaw = new THREE.Shape(), gap = 0.58, from = Math.asin(gap);
        jaw.absarc(0, 0, R, from, Math.PI * 2 - from);
        jaw.lineTo(R * 0.72, -R * gap);
        jaw.lineTo(-R * 0.1, -R * gap);
        jaw.quadraticCurveTo(-R * 0.62, 0, -R * 0.1, R * gap);
        jaw.lineTo(R * 0.72, R * gap);
        jaw.closePath();
        add(g, extrude(jaw, thick * 1.25, 0.003, 32), material, half - R, 0, 0).rotation.z = 0.26;
        const ring = new THREE.Shape().absarc(0, 0, R * 0.86, 0, Math.PI * 2);
        const hole = new THREE.Path();
        for (let i = 0; i <= 24; i++) {
            const a = -i / 24 * Math.PI * 2, r = R * (i % 2 ? 0.52 : 0.6);
            hole[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
        }
        ring.holes.push(hole);
        add(g, extrude(ring, thick * 1.4, 0.0025, 24), material, -half + R, 0, 0);
        const shank = new THREE.Shape(), a = R * 0.4, b = R * 0.52, x0 = -half + R * 1.7, x1 = half - R * 1.75;
        shank.moveTo(x0, a);
        shank.quadraticCurveTo(0, a * 0.95, x1 - R * 0.5, b);
        shank.lineTo(x1 + R * 0.2, b * 1.4);
        shank.lineTo(x1 + R * 0.2, -b * 1.4);
        shank.lineTo(x1 - R * 0.5, -b);
        shank.quadraticCurveTo(0, -a * 0.95, x0, -a);
        shank.closePath();
        add(g, extrude(shank, thick, 0.003), material);
        for (const s of [-1, 1]) add(g, block(length * 0.42, R * 0.4, 0.002, 0.0009), zinc, -length * 0.02, 0, s * thick / 2);
        return g;
    };

    // Screwdriver along +y: blade tip at the origin, wooden handle at the top.
    const wood = (() => {
        const pen = surface(256, 512, '#b8763a');
        for (let i = 0; i < 260; i++) {
            const x = rand() * 256, sway = between(-7, 7);
            pen.strokeStyle = rand() < 0.65 ? `rgba(84,42,16,${between(0.06, 0.34)})` : `rgba(226,166,100,${between(0.08, 0.3)})`;
            pen.lineWidth = between(0.6, 2.8);
            pen.beginPath();
            pen.moveTo(x, 0);
            pen.bezierCurveTo(x + sway, 170, x - sway, 340, x + sway * 0.4, 512);
            pen.stroke();
        }
        for (let i = 0; i < 16; i++) glow(pen, rand() * 256, rand() * 512, between(14, 60), '46,24,12', between(0.08, 0.3));
        return texture(pen, true);
    })();
    const driver = (() => {
        const g = new THREE.Group();
        const lathe = (points, n = 40) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);
        add(g, new THREE.CylinderGeometry(0.0075, 0.0075, 0.19, 20), vanadium, 0, 0.125, 0);
        const tip = add(g, new THREE.CylinderGeometry(0.0095, 0.011, 0.045, 4, 1).rotateY(Math.PI / 4), vanadium, 0, 0.022, 0);
        tip.scale.z = 0.35;
        add(g, lathe([[0.008, 0.2], [0.0165, 0.2], [0.0175, 0.203], [0.0175, 0.232], [0.0165, 0.235], [0.01, 0.235]]), new THREE.MeshPhysicalMaterial({ color: 0xb58c45, metalness: 1, roughness: 0.55, roughnessMap: brushed }));
        const profile = new THREE.SplineCurve([[0.0165, 0.234], [0.0175, 0.245], [0.021, 0.262], [0.0275, 0.29], [0.031, 0.325], [0.0305, 0.36], [0.0275, 0.385], [0.019, 0.4], [0.008, 0.4045], [0.0002, 0.405]].map(([r, y]) => new THREE.Vector2(r, y)));
        const grip = new THREE.LatheGeometry(profile.getPoints(28), 48);
        // Shallow planed flutes round the belly, fading out towards both ends.
        const p = grip.attributes.position;
        for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x);
            const fade = THREE.MathUtils.smoothstep(p.getY(i), 0.262, 0.295) * (1 - THREE.MathUtils.smoothstep(p.getY(i), 0.36, 0.388));
            const k = 1 - 0.1 * fade * Math.max(0, Math.cos(a * 6)) ** 2;
            p.setX(i, x * k);
            p.setZ(i, z * k);
        }
        grip.computeVertexNormals();
        add(g, grip, new THREE.MeshPhysicalMaterial({ map: wood, bumpMap: wood, bumpScale: 0.5, roughness: 0.5, clearcoat: 0.45, clearcoatRoughness: 0.3 }));
        return g;
    })();

    // Pocket tape: rubber-edged case, printed side plate, a little blade showing at the mouth.
    const tape = (() => {
        const g = new THREE.Group(), w = 0.158, h = 0.146, d = 0.078;
        const yellow = new THREE.MeshPhysicalMaterial({ color: 0xe2a012, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.35 });
        add(g, extrude(roundRect(w, h, [0.05, 0.05, 0.02, 0.012]), d, 0.009, 14), dark, 0, h / 2, 0);
        add(g, extrude(roundRect(w - 0.028, h - 0.028, [0.04, 0.04, 0.014, 0.008]), d + 0.007, 0.004, 14), yellow, 0, h / 2, 0);
        const print = surface(256, 256, '#d9d6cd');
        for (let i = 0; i < 40; i++) glow(print, rand() * 256, rand() * 256, between(8, 40), '110,96,80', 0.14);
        print.fillStyle = '#1d1c1b';
        print.textAlign = 'center';
        print.font = 'bold 120px Helvetica, Arial, sans-serif';
        print.fillText('5m', 128, 156);
        print.font = 'bold 24px Helvetica, Arial, sans-serif';
        print.fillText('19 mm', 128, 200);
        print.fillRect(64, 42, 128, 6);
        const face = new THREE.MeshPhysicalMaterial({ map: texture(print, true), roughness: 0.4, clearcoat: 0.3 });
        for (const s of [-1, 1]) {
            const disc = add(g, new THREE.CircleGeometry(0.044, 48), face, -0.004, h / 2 + 0.002, s * (d / 2 + 0.0048));
            if (s < 0) disc.rotation.y = Math.PI;
            add(g, new THREE.TorusGeometry(0.0445, 0.0025, 8, 48), dark, -0.004, h / 2 + 0.002, s * (d / 2 + 0.0038));
        }
        add(g, block(0.034, 0.012, 0.03, 0.005, 3), dark, 0.055, h - 0.022, 0).rotation.z = -0.8;
        add(g, block(0.03, 0.002, 0.044, 0.0009), yellow, w / 2 + 0.008, 0.02, 0);
        add(g, block(0.0025, 0.026, 0.044, 0.001), tube, w / 2 + 0.023, 0.012, 0);
        return g;
    })();

    const floor = top.y + WALL + 0.002;
    tape.position.set(-0.275, floor + 0.052, top.z + 0.002);
    tape.rotation.set(-0.1, 0.1, 0);
    box.add(tape);

    const big = spanner(0.44, vanadium);
    big.position.set(0.235, floor + 0.105, top.z + 0.04);
    big.rotation.set(-0.35, 0, 0.33);
    box.add(big);

    driver.position.set(-0.1, floor + 0.012, -top.z + 0.03);
    driver.rotation.set(-0.12, 0, -0.95);
    box.add(driver);

    // Loose odds and ends, so the trays look used rather than staged.
    const small = spanner(0.27, zinc);
    small.position.set(0.02, floor + 0.05, -top.z - 0.02);
    small.rotation.set(-0.5, 0, 2.75);
    box.add(small);
    const socket = r => extrude((() => {
        const s = new THREE.Shape().absarc(0, 0, r, 0, Math.PI * 2);
        const hex = new THREE.Path();
        for (let i = 0; i <= 6; i++) hex[i ? 'lineTo' : 'moveTo'](Math.cos(-i * Math.PI / 3) * r * 0.72, Math.sin(-i * Math.PI / 3) * r * 0.72);
        s.holes.push(hex);
        return s;
    })(), 0.11, 0.002).rotateX(-Math.PI / 2);
    [0.027, 0.024, 0.021, 0.018].forEach((r, i) => add(box, socket(r), vanadium, -0.36 + i * 0.056, floor + 0.06, -top.z + 0.03));

    const roll = (r0, r1, w) => new THREE.LatheGeometry([[r0, 0], [r1 - 0.002, 0], [r1, 0.002], [r1, w - 0.002], [r1 - 0.002, w], [r0, w], [r0, 0]].map(([r, y]) => new THREE.Vector2(r, y)), 48);
    const reel = new THREE.Group();
    add(reel, roll(0.036, 0.058, 0.034), new THREE.MeshPhysicalMaterial({ color: 0x15161a, roughness: 0.36, clearcoat: 0.3 }));
    add(reel, roll(0.0325, 0.0362, 0.035), new THREE.MeshStandardMaterial({ color: 0xb9a27c, roughness: 0.9 }));
    reel.position.set(0.27, mid.y + 0.062, -mid.z - 0.02);
    reel.rotation.set(0.62, 0, 0);
    box.add(reel);

    group.traverse(part => { if (part.isMesh) { part.castShadow = true; part.receiveShadow = true; } });
    return group;
}
