// A half-size solderless breadboard with a small microcontroller board, jumper wires and a few parts.
// Everything inside `board` is measured in hole pitches (2.54 mm) with y = 0 on the board's face, so
// parts land in real holes: columns sit at x = -14.5..14.5, rows at z = ±1.5..5.5, rails at ±8 and ±9.
export default function breadboard(THREE, kit) {
    const PITCH = 0.0325, MM = 1 / 2.54;
    const HALF_W = 16.15, HALF_D = 10.7, THICK = 8.5 * MM;

    const group = new THREE.Group();
    const board = new THREE.Group();
    board.scale.setScalar(PITCH);
    group.add(board);

    let seed = 53;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const jitter = amount => (rand() - 0.5) * 2 * amount;
    const vec = (x, y, z) => new THREE.Vector3(x, y, z);

    const paint = (w, h, draw, srgb = true) => {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        draw(canvas.getContext('2d'), w, h);
        const texture = new THREE.CanvasTexture(canvas);
        if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 8;
        return texture;
    };

    const add = (parent, geometry, material, x = 0, y = 0, z = 0) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        parent.add(mesh);
        return mesh;
    };
    const box = (parent, w, h, d, bevel, material, x, y, z) =>
        add(parent, new kit.RoundedBoxGeometry(w, h, d, 2, bevel), material, x, y, z);
    const lathe = (points, segments = 24) =>
        new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments);
    const scatter = (parent, geometry, material, spots) => {
        const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
        const m = new THREE.Matrix4();
        spots.forEach(([x, y, z], i) => mesh.setMatrixAt(i, m.makeTranslation(x, y, z)));
        parent.add(mesh);
        return mesh;
    };

    const std = options => new THREE.MeshStandardMaterial(options);
    const phys = options => new THREE.MeshPhysicalMaterial(options);
    const chrome = kit.chrome || null;
    const tinned = std({ color: 0xc9c9c6, metalness: 1, roughness: 0.3, envMap: chrome, envMapIntensity: 1.3 });
    const steel = std({ color: 0xb9bab9, metalness: 1, roughness: 0.32 });
    const gold = std({ color: 0xd9b25c, metalness: 1, roughness: 0.3 });
    const housing = phys({ color: 0x19191b, roughness: 0.48, clearcoat: 0.15, clearcoatRoughness: 0.5 });
    const epoxy = std({ color: 0x1c1c1e, roughness: 0.62 });

    /* ---- the plastic board ---- */

    const columns = Array.from({ length: 30 }, (_, i) => i - 14.5);
    const railColumns = Array.from({ length: 29 }, (_, i) => i - 14).filter((_, i) => i % 6 !== 5);
    const CREAM = '#dbc79f';

    const contacts = [];
    const print = paint(2048, 1357, (c, w, h) => {
        const s = w / (HALF_W * 2);
        const X = x => (x + HALF_W) * s, Z = z => (z + HALF_D) * s;
        c.fillStyle = CREAM;
        c.fillRect(0, 0, w, h);
        for (let i = 0; i < 60; i++) {
            const x = rand() * w, y = rand() * h, r = 80 + rand() * 260;
            const haze = c.createRadialGradient(x, y, 0, x, y, r);
            const tint = i % 2 ? '236,220,184' : '186,160,114';
            haze.addColorStop(0, `rgba(${tint},0.1)`);
            haze.addColorStop(1, `rgba(${tint},0)`);
            c.fillStyle = haze;
            c.fillRect(x - r, y - r, r * 2, r * 2);
        }
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        for (const side of [-1, 1]) {
            for (const [z, color, sign] of [[7.15, '#143f98', '−'], [9.85, '#c01a10', '+']]) {
                // Screen print is a little uneven, so the line is laid down in short strokes.
                c.strokeStyle = color;
                for (let x = -13.9; x < 13.9; x += 0.35) {
                    c.globalAlpha = 0.88 + rand() * 0.12;
                    c.lineWidth = s * (0.24 + rand() * 0.02);
                    c.beginPath();
                    c.moveTo(X(x), Z(side * z));
                    c.lineTo(X(x + 0.37), Z(side * z));
                    c.stroke();
                }
                c.globalAlpha = 0.95;
                c.fillStyle = color;
                c.font = `bold ${s * 1.15}px Helvetica, Arial, sans-serif`;
                for (const end of [-15.2, 15.2]) c.fillText(sign, X(end), Z(side * (z > 8 ? 9.3 : 7.7)));
            }
        }
        c.globalAlpha = 0.85;
        c.fillStyle = '#4c4335';
        c.font = `${s * 0.62}px Helvetica, Arial, sans-serif`;
        for (const end of [-15.55, 15.55]) {
            'abcde'.split('').forEach((letter, i) => c.fillText(letter, X(end), Z(5.5 - i)));
            'fghij'.split('').forEach((letter, i) => c.fillText(letter, X(end), Z(-1.5 - i)));
        }
        c.font = `${s * 0.5}px Helvetica, Arial, sans-serif`;
        columns.forEach((x, i) => {
            if (i && (i + 1) % 5) return;
            for (const z of [-6.08, 6.08]) c.fillText(String(i + 1), X(x), Z(z));
        });
        c.globalAlpha = 1;
        for (let i = 0; i < 70; i++) {
            const x = rand() * w, y = rand() * h, a = rand() * 6.3, l = 10 + rand() * 60;
            c.strokeStyle = i % 3 ? 'rgba(255,255,250,0.4)' : 'rgba(120,100,70,0.16)';
            c.lineWidth = 0.8 + rand();
            c.beginPath();
            c.moveTo(x, y);
            c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
            c.stroke();
        }
    });
    const grain = paint(256, 256, c => {
        for (let i = 0; i < 9000; i++) {
            const g = 110 + rand() * 50;
            c.fillStyle = `rgb(${g},${g},${g})`;
            c.fillRect(rand() * 256, rand() * 256, 1 + rand() * 2, 1 + rand() * 2);
        }
    }, false);
    grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
    grain.repeat.set(5, 3.3);
    const face = phys({ map: print, roughnessMap: grain, roughness: 0.95, bumpMap: grain, bumpScale: 0.15, vertexColors: true, envMapIntensity: 0.8 });
    const flank = phys({ color: CREAM, roughnessMap: grain, roughness: 1, bumpMap: grain, bumpScale: 0.25, vertexColors: true, envMapIntensity: 0.8 });

    const HOLE = 0.25, BEVEL = 0.1;
    const strip = (z0, z1, spots, y0 = -THICK) => {
        const x0 = -HALF_W + BEVEL, x1 = HALF_W - BEVEL, r = 0.18;
        z0 += BEVEL + 0.02;
        z1 -= BEVEL + 0.02;
        const shape = new THREE.Shape();
        shape.moveTo(x0 + r, z0).lineTo(x1 - r, z0).quadraticCurveTo(x1, z0, x1, z0 + r)
            .lineTo(x1, z1 - r).quadraticCurveTo(x1, z1, x1 - r, z1)
            .lineTo(x0 + r, z1).quadraticCurveTo(x0, z1, x0, z1 - r)
            .lineTo(x0, z0 + r).quadraticCurveTo(x0, z0, x0 + r, z0);
        for (const [x, z] of spots) {
            shape.holes.push(new THREE.Path().moveTo(x - HOLE, z - HOLE).lineTo(x - HOLE, z + HOLE)
                .lineTo(x + HOLE, z + HOLE).lineTo(x + HOLE, z - HOLE).lineTo(x - HOLE, z - HOLE));
        }
        const geometry = new THREE.ExtrudeGeometry(shape, {
            depth: -y0 - BEVEL * 2, bevelEnabled: true, bevelSize: BEVEL, bevelThickness: BEVEL, bevelSegments: 2, curveSegments: 4
        }).rotateX(Math.PI / 2).translate(0, -BEVEL, 0);
        const p = geometry.attributes.position, n = geometry.attributes.normal, uv = geometry.attributes.uv;
        const shade = new Float32Array(p.count * 3).fill(1);
        for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
            uv.setXY(i, (x + HALF_W) / (HALF_W * 2), 1 - (z + HALF_D) / (HALF_D * 2));
            const inside = x > x0 + 0.05 && x < x1 - 0.05 && z > z0 + 0.05 && z < z1 - 0.05;
            // The shadow map is far too coarse to darken a 1 mm hole, so its depth is baked in here.
            if (inside && Math.abs(n.getY(i)) < 0.99) {
                shade.fill(y > -0.01 ? 0.7 : y > -BEVEL - 0.01 ? 0.2 : 0.01, i * 3, i * 3 + 3);
            } else if (!inside && Math.abs(n.getY(i)) < 0.99) {
                uv.setXY(i, (x + z) / (HALF_W * 2), y / (HALF_D * 2));
                if (y < -THICK / 2) shade.set([0.74, 0.7, 0.64], i * 3);
            }
        }
        geometry.setAttribute('color', new THREE.BufferAttribute(shade, 3));
        add(board, geometry, [face, flank]);
        const clip = new THREE.PlaneGeometry(HOLE * 2, HOLE * 2).rotateX(-Math.PI / 2);
        scatter(board, clip, pit, spots.map(([x, z]) => [x, -0.62, z]));
    };
    const pit = std({ color: 0x0e0c0a, metalness: 0.3, roughness: 0.6, envMapIntensity: 0.3 });
    const grid = (xs, zs) => zs.flatMap(z => xs.map(x => [x, z]));
    strip(-HALF_D, -6.55, grid(railColumns, [-9, -8]));
    strip(-6.55, -0.6, grid(columns, [-5.5, -4.5, -3.5, -2.5, -1.5]));
    strip(0.6, 6.55, grid(columns, [1.5, 2.5, 3.5, 4.5, 5.5]));
    strip(6.55, HALF_D, grid(railColumns, [8, 9]));

    const plain = std({ color: 0xc9b48b, roughness: 0.75, envMapIntensity: 0.8 });
    const groove = std({ color: 0xa8966e, roughness: 0.7, envMapIntensity: 0.6 });
    box(board, HALF_W * 2 - 0.1, THICK - 1.2, 1.5, 0.05, groove, 0, -1.2 - (THICK - 1.2) / 2, 0);
    for (const x of [-9, 9]) box(board, 1.9, THICK * 0.62, 0.5, 0.12, plain, x, -THICK * 0.62, HALF_D + 0.1);
    box(board, 0.5, THICK * 0.62, 1.7, 0.12, plain, HALF_W + 0.1, -THICK * 0.62, 3.4);
    box(board, 0.5, THICK * 0.62, 1.7, 0.12, plain, HALF_W + 0.1, -THICK * 0.62, -3.4);

    /* ---- the microcontroller board, straddling the centre channel ---- */

    const mcu = new THREE.Group();
    const LEN = 17.6, WID = 7.1, LIFT = 1.0, PCB = 0.62;
    mcu.position.set(-6.5, LIFT, 0.5);
    mcu.rotation.z = 0.006;
    board.add(mcu);
    const pins = [-3, 3].flatMap(z => Array.from({ length: 15 }, (_, i) => [i - 7, z]));

    const mask = paint(1408, 568, (c, w, h) => {
        const s = w / LEN;
        const X = x => w / 2 + x * s, Z = z => h / 2 + z * s;
        c.fillStyle = '#03381a';
        c.fillRect(0, 0, w, h);
        c.lineCap = c.lineJoin = 'round';
        // Copper under solder mask shows as slightly lighter tracks that run in 45 degree steps.
        for (let i = 0; i < 56; i++) {
            const [px, pz] = pins[i % 30];
            const turn = -Math.sign(pz) * (0.6 + rand() * 1.3), run = jitter(3.4);
            c.strokeStyle = '#075428';
            c.lineWidth = s * (i % 7 ? 0.1 : 0.24);
            c.beginPath();
            c.moveTo(X(px), Z(pz));
            c.lineTo(X(px), Z(pz + turn * 0.5));
            c.lineTo(X(px + Math.sign(run) * Math.abs(turn) * 0.6), Z(pz + turn * 1.1));
            c.lineTo(X(px + run), Z(pz + turn * 1.1));
            c.stroke();
            c.fillStyle = '#c9b06a';
            c.beginPath();
            c.arc(X(px + run), Z(pz + turn * 1.1), s * 0.11, 0, 7);
            c.fill();
            c.fillStyle = '#0a2c1e';
            c.beginPath();
            c.arc(X(px + run), Z(pz + turn * 1.1), s * 0.05, 0, 7);
            c.fill();
        }
        for (const [px, pz] of pins) {
            c.fillStyle = '#d8bd70';
            c.beginPath();
            c.arc(X(px), Z(pz), s * 0.36, 0, 7);
            c.fill();
        }
        for (const x of [-8.2, 8.2]) for (const z of [-3, 3]) {
            c.fillStyle = '#d8bd70';
            c.beginPath();
            c.arc(X(x), Z(z), s * 0.42, 0, 7);
            c.fill();
            c.fillStyle = '#17140f';
            c.beginPath();
            c.arc(X(x), Z(z), s * 0.27, 0, 7);
            c.fill();
        }
        c.fillStyle = c.strokeStyle = '#eef2ea';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = `bold ${s * 0.4}px Helvetica, Arial, sans-serif`;
        const back = ['D12', 'D11', 'D10', 'D9', 'D8', 'D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'GND', 'RST', 'RX', 'TX'];
        const front = ['D13', '3V3', 'REF', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', '5V', 'RST', 'GND', 'VIN'];
        pins.forEach(([x, z], i) => c.fillText((z < 0 ? back : front)[i % 15], X(x), Z(z * 0.8)));
        c.lineWidth = s * 0.05;
        c.strokeRect(X(3.1), Z(-1.0), s * 1.9, s * 2);
        c.beginPath();
        c.arc(X(-2.35), Z(1.85), s * 0.1, 0, 7);
        c.fill();
    });
    const pcbTop = phys({ map: mask, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.3, envMapIntensity: 0.7 });
    const pcbEdge = std({ color: 0x3a4a20, roughness: 0.8 });
    const slabTop = PCB;
    add(mcu, new THREE.BoxGeometry(LEN, PCB, WID), [pcbEdge, pcbEdge, pcbTop, pcbEdge, pcbEdge, pcbEdge], 0, PCB / 2, 0);

    for (const z of [-3, 3]) box(mcu, 15, LIFT - 0.04, 0.98, 0.08, housing, 0, -LIFT / 2 + 0.02, z);
    scatter(mcu, new THREE.BoxGeometry(0.25, 0.75, 0.25), gold, pins.map(([x, z]) => [x, slabTop + 0.28, z]));
    const solder = lathe([[0.36, 0], [0.3, 0.07], [0.2, 0.2], [0.17, 0.34], [0, 0.36]], 14);
    scatter(mcu, solder, tinned, pins.map(([x, z]) => [x, slabTop, z]));

    const legend = (w, h, lines, ink = 'rgba(214,214,206,0.62)') => paint(w, h, c => {
        c.fillStyle = '#1c1c1e';
        c.fillRect(0, 0, w, h);
        for (let i = 0; i < 1400; i++) {
            c.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)';
            c.fillRect(rand() * w, rand() * h, 2, 2);
        }
        c.fillStyle = ink;
        c.textAlign = 'center';
        c.font = `${h / (lines.length + 2.2)}px Helvetica, Arial, sans-serif`;
        lines.forEach((line, i) => c.fillText(line, w / 2, h * (i + 1.7) / (lines.length + 1.4)));
        c.beginPath();
        c.arc(w * 0.12, h * 0.86, h * 0.045, 0, 7);
        c.fill();
    });
    const marked = (parent, w, d, y, map) =>
        add(parent, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), std({ map, roughness: 0.62 }), 0, y, 0);

    // The main chip sits at 45 degrees, as it does on a Nano.
    const chip = new THREE.Group();
    chip.position.set(-0.6, slabTop, 0);
    chip.rotation.y = Math.PI / 4;
    mcu.add(chip);
    box(chip, 2.76, 0.4, 2.76, 0.05, epoxy, 0, 0.26, 0);
    marked(chip, 2.6, 2.6, 0.463, legend(256, 256, ['MEGA328P', 'U-TH 35', '2412']));
    const legs = Array.from({ length: 8 }, (_, i) => (i - 3.5) * 0.315);
    scatter(chip, new THREE.BoxGeometry(3.5, 0.07, 0.15), tinned, legs.map(z => [0, 0.05, z]));
    scatter(chip, new THREE.BoxGeometry(0.15, 0.07, 3.5), tinned, legs.map(x => [x, 0.05, 0]));

    // USB socket: a folded steel shell, open at the end, with a dark tongue.
    const shell = new THREE.Shape();
    const rounded = (s, w, h, r) => s.moveTo(-w + r, -h).lineTo(w - r, -h).quadraticCurveTo(w, -h, w, -h + r)
        .lineTo(w, h - r).quadraticCurveTo(w, h, w - r, h).lineTo(-w + r, h).quadraticCurveTo(-w, h, -w, h - r)
        .lineTo(-w, -h + r).quadraticCurveTo(-w, -h, -w + r, -h);
    rounded(shell, 1.5, 0.68, 0.22);
    shell.holes.push(rounded(new THREE.Path(), 1.38, 0.56, 0.16));
    const usb = add(mcu, new THREE.ExtrudeGeometry(shell, { depth: 3.3, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 6 }), steel, -9.5, slabTop + 0.72, 0);
    usb.rotation.y = Math.PI / 2;
    box(mcu, 0.2, 1.2, 2.8, 0.04, epoxy, -6.4, slabTop + 0.7, 0);
    box(mcu, 2.4, 0.22, 1.9, 0.04, housing, -7.9, slabTop + 0.76, 0);

    // Reset button, crystal, regulator, indicator lamps and a scatter of chip resistors and capacitors.
    box(mcu, 1.5, 0.75, 1.3, 0.06, steel, 4.05, slabTop + 0.38, 0);
    add(mcu, lathe([[0.42, 0], [0.42, 0.3], [0.37, 0.36], [0, 0.37]]), std({ color: 0xe8e2d4, roughness: 0.5 }), 4.05, slabTop + 0.75, 0);
    box(mcu, 1.25, 0.36, 0.55, 0.1, steel, 2.0, slabTop + 0.19, 1.25);
    box(mcu, 1.2, 0.5, 0.75, 0.05, epoxy, -4.7, slabTop + 0.27, 1.0);
    scatter(mcu, new THREE.BoxGeometry(0.2, 0.07, 1.25), tinned, [-5.05, -4.7, -4.35].map(x => [x, slabTop + 0.05, 1.0]));
    const parts = [[-4.9, -1.1], [-4.2, -1.1], [-3.5, 1.6], [-3.5, -1.5], [1.9, -1.4], [2.5, -1.4], [1.6, 0.2], [2.2, 0.2], [5.7, -1.1], [6.3, -1.1]];
    scatter(mcu, new kit.RoundedBoxGeometry(0.32, 0.24, 0.62, 1, 0.03), tinned, parts.map(([x, z]) => [x, slabTop + 0.12, z]));
    const ceramic = scatter(mcu, new THREE.BoxGeometry(0.33, 0.25, 0.36), std({ roughness: 0.5 }), parts.map(([x, z]) => [x, slabTop + 0.13, z]));
    parts.forEach((_, i) => ceramic.setColorAt(i, new THREE.Color(i % 3 ? 0x9a7a55 : 0x1d1d20)));
    const lamp = (x, z, color, glow) => box(mcu, 0.32, 0.26, 0.6, 0.05, std({ color, emissive: color, emissiveIntensity: glow, roughness: 0.3 }), x, slabTop + 0.14, z);
    lamp(5.9, 0.5, 0x7dff9a, 0.9);
    lamp(6.6, 0.5, 0xf2e9cf, 0);
    lamp(7.3, 0.5, 0xf2e9cf, 0);

    /* ---- wires and components pushed into the board ---- */

    // A lead that drops into two holes, with small bend radii at the shoulders.
    const staple = (a, b, y, r, material, radial = 8) => {
        const path = new THREE.CurvePath();
        const flat = b.clone().sub(a).setY(0).normalize();
        const bend = Math.min(0.28, y * 0.7);
        const a1 = vec(a.x, y - bend, a.z), a2 = vec(a.x, y, a.z), a3 = a2.clone().addScaledVector(flat, bend);
        const b1 = vec(b.x, y - bend, b.z), b2 = vec(b.x, y, b.z), b3 = b2.clone().addScaledVector(flat, -bend);
        path.add(new THREE.LineCurve3(vec(a.x, -0.5, a.z), a1));
        path.add(new THREE.QuadraticBezierCurve3(a1, a2, a3));
        path.add(new THREE.LineCurve3(a3, b3));
        path.add(new THREE.QuadraticBezierCurve3(b3, b2, b1));
        path.add(new THREE.LineCurve3(b1, vec(b.x, -0.5, b.z)));
        return add(board, new THREE.TubeGeometry(path, 56, r, radial), material);
    };

    const COLORS = { red: 0xa80f0a, black: 0x141416, yellow: 0xd99a06, green: 0x12692a, blue: 0x0f429a, orange: 0xcc4a08 };
    const sleeve = Object.fromEntries(Object.entries(COLORS).map(([name, color]) =>
        [name, phys({ color, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4 })]));

    // Stiff hook-up wire, cut to length and lying flat.
    const link = (color, x0, z0, x1, z1) => staple(vec(x0, 0, z0), vec(x1, 0, z1), 0.42, 0.24, sleeve[color], 10);
    link('blue', 4.5, 5.5, 4.0, 9);
    link('black', 12.5, 5.5, 12, 8);
    link('yellow', 5.5, -1.5, 9.5, -1.5);
    link('green', 6.5, -4.5, 6.5, 1.5);

    // Flexible jumpers: a moulded housing at each end and a wire that springs up out of it.
    const TALL = 14 * MM;
    const plug = (x, z, lean) => {
        contacts.push([x, z, 0.5, 0.5, 0.55]);
        const p = new THREE.Group();
        p.position.set(x, 0, z);
        p.rotation.set(lean.z * 0.11 + jitter(0.03), jitter(0.12), -lean.x * 0.11 + jitter(0.03));
        board.add(p);
        add(p, new THREE.BoxGeometry(0.25, 0.8, 0.25), gold, 0, -0.1, 0);
        box(p, 0.96, TALL, 0.96, 0.09, housing, 0, 0.1 + TALL / 2, 0);
        box(p, 0.34, 1.0, 0.06, 0.02, epoxy, 0, 0.1 + TALL * 0.55, 0.47);
        p.updateMatrix();
        return { top: vec(0, 0.08 + TALL, 0).applyMatrix4(p.matrix), up: vec(0, 1, 0).transformDirection(p.matrix) };
    };
    const jumper = (color, x0, z0, x1, z1, height, sway = 0) => {
        const dir = vec(x1 - x0, 0, z1 - z0).normalize();
        const side = vec(-dir.z, 0, dir.x);
        const a = plug(x0, z0, dir), b = plug(x1, z1, dir.clone().negate());
        const spring = (end, reach) => end.top.clone().addScaledVector(end.up, reach).addScaledVector(side, sway * 1.4);
        const curve = new THREE.CubicBezierCurve3(
            a.top.clone().addScaledVector(a.up, -0.25), spring(a, height * (1.35 + jitter(0.12))),
            spring(b, height * (1.35 + jitter(0.12))), b.top.clone().addScaledVector(b.up, -0.25)
        );
        add(board, new THREE.TubeGeometry(curve, 64, 0.3, 10), sleeve[color]);
    };
    jumper('red', 0.5, 5.5, 14, 9, 4.6, -0.6);
    jumper('orange', -4.5, -4.5, 9.5, -3.5, 7.2, -0.8);
    jumper('blue', -7.5, -3.5, 5.5, -5.5, 5.4, 1.2);
    jumper('green', -9.5, -4.5, 13.5, -4.5, 8.4, 1.6);
    jumper('black', -11.5, -4.5, -7, -8, 3.6, 0.6);

    const LED_R = 2.5 * MM;
    const led = (x, z, color, glow, lift, tilt) => {
        contacts.push([x + 0.5, z, 0.6, 0.6, 0.35]);
        const bulb = new THREE.Group();
        bulb.position.set(x + 0.5, lift, z);
        bulb.rotation.set(tilt, 0, tilt * 0.6);
        board.add(bulb);
        const arc = Array.from({ length: 9 }, (_, i) => [Math.cos(i / 8 * Math.PI / 2) * LED_R, 2.4 + Math.sin(i / 8 * Math.PI / 2) * LED_R]);
        arc[8][0] = 0;
        const lens = phys({ color, emissive: color, emissiveIntensity: glow, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.86 });
        const dome = add(bulb, lathe([[0, 0], [1.14, 0], [1.16, 0.05], [1.16, 0.36], [1.13, 0.4], [LED_R, 0.42], ...arc], 32), lens);
        dome.renderOrder = 1;
        box(bulb, 0.5, 1.5, 0.16, 0.04, tinned, -0.28, 1.1, 0);
        box(bulb, 0.24, 1.2, 0.16, 0.04, tinned, 0.42, 0.9, 0);
        for (const s of [-0.5, 0.5]) {
            const leg = new THREE.CatmullRomCurve3([vec(x + 0.5 + s, -0.5, z), vec(x + 0.5 + s, lift * 0.5, z), bulb.position.clone().add(vec(s, 0.2, 0))]);
            add(board, new THREE.TubeGeometry(leg, 10, 0.1, 6), tinned);
        }
    };
    led(8.5, 2.5, 0xc00a06, 0.3, 2.3, 0.06);
    led(12.5, 1.5, 0x0f8a26, 0.15, 1.8, -0.05);

    const resistor = (x0, z0, x1, z1, bands, body = '#d9bd8c') => {
        const y = 0.56;
        contacts.push([(x0 + x1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0) > 1 ? 1.1 : 0.2, Math.abs(z1 - z0) > 1 ? 1.1 : 0.2, 0.5]);
        staple(vec(x0, 0, z0), vec(x1, 0, z1), y, 0.11, tinned);
        const profile = [[0.1, -1.26], [0.3, -1.24], [0.44, -1.14], [0.48, -0.98], [0.46, -0.8], [0.385, -0.66], [0.375, 0], [0.385, 0.66], [0.46, 0.8], [0.48, 0.98], [0.44, 1.14], [0.3, 1.24], [0.1, 1.26]];
        const geometry = lathe(profile, 20);
        const p = geometry.attributes.position, uv = geometry.attributes.uv;
        for (let i = 0; i < p.count; i++) uv.setY(i, (p.getY(i) + 1.26) / 2.52);
        const map = paint(8, 256, (c, w, h) => {
            c.fillStyle = body;
            c.fillRect(0, 0, w, h);
            [0.1, 0.34, 0.48, 0.86].forEach((at, i) => {
                c.fillStyle = bands[i];
                c.fillRect(0, h * at - 9, w, i === 3 || i === 0 ? 19 : 17);
            });
        });
        const mesh = add(board, geometry, phys({ map, roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.3 }), (x0 + x1) / 2, y, (z0 + z1) / 2);
        mesh.quaternion.setFromUnitVectors(vec(0, 1, 0), vec(x1 - x0, 0, z1 - z0).normalize());
    };
    resistor(8.5, 4.5, 12.5, 4.5, ['#d2691e', '#d2691e', '#6b3a1e', '#b8923a']);
    resistor(9.5, -5.5, 10, -9, ['#6b3a1e', '#151515', '#d2691e', '#b8923a']);
    resistor(4.5, 3.5, 7.5, 3.5, ['#c9b21f', '#6a3a8a', '#c0281e', '#b8923a'], '#8fb4c4');

    // Soft contact shadows, too fine for the shared shadow map, are printed onto the plastic last.
    contacts.push([-6.5, 0.5, 8.2, 3.3, 0.7]);
    const pen = print.image.getContext('2d');
    const scale = print.image.width / (HALF_W * 2);
    pen.setTransform(scale, 0, 0, scale, HALF_W * scale, HALF_D * scale);
    pen.globalAlpha = 1;
    for (const [x, z, w, d, strength] of contacts) {
        pen.fillStyle = `rgba(62,42,16,${strength / 7})`;
        for (let grow = 0.05; grow < 1.1; grow += 0.1) {
            pen.beginPath();
            pen.roundRect(x - w - grow, z - d - grow, (w + grow) * 2, (d + grow) * 2, grow);
            pen.fill();
        }
    }

    board.position.y = THICK * PITCH;
    group.traverse(part => { if (part.isMesh) { part.castShadow = true; part.receiveShadow = true; } });
    return group;
}
