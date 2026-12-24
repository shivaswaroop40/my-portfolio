// A side-address broadcast microphone in a U-shaped yoke on a weighted desk stand.
export default function microphone(THREE, kit) {
    const group = new THREE.Group();
    const v = (x, y) => new THREE.Vector2(x, y);
    const lathe = (points, material, segments = 72) => new THREE.Mesh(new THREE.LatheGeometry(points, segments), material);

    const satin = new THREE.MeshPhysicalMaterial({ color: 0x565a60, metalness: 0.9, roughness: 0.33, clearcoat: 0.25, clearcoatRoughness: 0.5 });
    const stand = new THREE.MeshPhysicalMaterial({ color: 0x2c2e32, metalness: 0.6, roughness: 0.5, roughnessMap: grit(THREE) });
    const chrome = new THREE.MeshStandardMaterial({ color: 0xa4a7ab, metalness: 1, roughness: 0.17 });
    const band = new THREE.MeshPhysicalMaterial({ color: 0xc23a1f, metalness: 0.15, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.25 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.9 });
    const weave = weaveTexture(THREE);
    const mesh = new THREE.MeshStandardMaterial({
        color: 0xf2f2f0, map: weave.color, metalnessMap: weave.height, metalness: 1,
        bumpMap: weave.height, bumpScale: 2.2, roughness: 0.36
    });

    const foot = lathe([v(0, 0), v(0.268, 0), v(0.272, 0.003), v(0.272, 0.012), v(0, 0.012)], rubber);
    const base = lathe([
        v(0, 0.01), v(0.268, 0.01), v(0.275, 0.013), v(0.279, 0.02), v(0.279, 0.042), v(0.276, 0.05), v(0.268, 0.056),
        v(0.2, 0.063), v(0.08, 0.07), v(0.06, 0.074), v(0.046, 0.083), v(0.04, 0.095), v(0, 0.095)
    ], stand, 96);
    const collar = lathe([v(0, 0.09), v(0.034, 0.09), v(0.036, 0.093), v(0.036, 0.113), v(0.034, 0.116), v(0, 0.116)], chrome, 48);
    const stem = lathe([v(0.022, 0.1), v(0.022, 0.2)], chrome, 32);
    const nut = lathe([v(0, 0.17), v(0.034, 0.17), v(0.038, 0.174), v(0.038, 0.2), v(0.034, 0.206), v(0, 0.206)], stand, 48);

    const pivotY = 0.47;
    const outer = 0.232, inner = 0.212, arcY = 0.435, armTop = pivotY + 0.026;
    const u = new THREE.Shape();
    u.moveTo(-outer, armTop);
    u.lineTo(-outer, arcY);
    u.absarc(0, arcY, outer, Math.PI, Math.PI * 2, false);
    u.lineTo(outer, armTop);
    u.lineTo(inner, armTop);
    u.lineTo(inner, arcY);
    u.absarc(0, arcY, inner, 0, -Math.PI, true);
    u.lineTo(-inner, armTop);
    u.closePath();
    const yokeGeometry = new THREE.ExtrudeGeometry(u, { depth: 0.044, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 3, curveSegments: 48 });
    yokeGeometry.translate(0, 0, -0.022);
    const yoke = new THREE.Mesh(yokeGeometry, stand);
    group.add(foot, base, collar, stem, nut, yoke);

    for (const side of [-1, 1]) {
        const cap = lathe([v(0, 0), v(0.036, 0), v(0.036, 0.005), v(0.033, 0.024), v(0.028, 0.029), v(0, 0.03)], satin, 40);
        cap.rotation.z = -side * Math.PI / 2;
        cap.position.set(side * (outer + 0.003), pivotY, 0);
        const screw = lathe([v(0, 0), v(0.016, 0), v(0.014, 0.004), v(0, 0.005)], chrome, 24);
        screw.rotation.z = cap.rotation.z;
        screw.position.set(side * (outer + 0.032), pivotY, 0);
        const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.052, 32), stand);
        ear.rotation.z = Math.PI / 2;
        ear.position.set(side * (outer - 0.012), pivotY, 0);
        const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.08, 24), chrome);
        axle.rotation.z = Math.PI / 2;
        axle.position.set(side * 0.185, pivotY, 0);
        group.add(cap, screw, ear, axle);
    }

    // The head is modelled around the pivot, then tilted back as one piece.
    const head = new THREE.Group();
    head.position.y = pivotY;
    head.rotation.x = -0.12;
    const r = 0.158, grille = 0.163;
    const body = lathe([
        v(0, -0.165), v(0.1, -0.165), v(0.128, -0.16), v(0.146, -0.147), v(0.155, -0.128), v(r, -0.105),
        v(r, -0.062), v(0.155, -0.06), v(0.155, -0.056), v(r, -0.054), v(r, 0.084), v(0.156, 0.088), v(0.14, 0.09)
    ], satin, 96);
    const stripe = lathe([v(0.15, 0.088), v(0.16, 0.089), v(0.163, 0.092), v(0.163, 0.119), v(0.16, 0.122), v(0.15, 0.123)], band, 96);
    const lowerRing = lathe(ringProfile(v, grille, 0.123, 0.012), chrome, 96);
    const upperRing = lathe(ringProfile(v, grille, 0.292, 0.016), chrome, 96);

    const wall = new THREE.CylinderGeometry(grille, grille, 0.165, 96, 1, true);
    const tile = 0.108;
    const around = Math.round(2 * Math.PI * grille / tile);
    wall.attributes.uv.array.forEach((value, i, uv) => { uv[i] = i % 2 ? value * 0.165 / tile : value * around; });
    const wire = new THREE.Mesh(wall, mesh);
    wire.position.y = 0.213;

    // Flat azimuthal uv keeps the weave even across the dome instead of pinching at the pole.
    const domeGeometry = new THREE.SphereGeometry(grille, 96, 40, 0, Math.PI * 2, 0, Math.PI / 2);
    const p = domeGeometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const polar = Math.acos(Math.min(1, p.getY(i) / grille));
        const turn = Math.atan2(p.getZ(i), p.getX(i));
        domeGeometry.attributes.uv.setXY(i, Math.cos(turn) * polar * grille / tile, Math.sin(turn) * polar * grille / tile);
    }
    const dome = new THREE.Mesh(domeGeometry, mesh);
    dome.position.y = 0.3;
    head.add(body, stripe, lowerRing, upperRing, wire, dome);

    const dial = lathe([v(0, 0), v(0.03, 0), v(0.03, 0.012), v(0.026, 0.018), v(0.024, 0.017), v(0, 0.016)], chrome, 40);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0, 0.015, r - 0.004);
    const dialSeat = lathe([v(0, 0), v(0.037, 0), v(0.036, 0.004), v(0, 0.004)], rubber, 40);
    dialSeat.rotation.x = Math.PI / 2;
    dialSeat.position.set(0, 0.015, r - 0.004);
    const notch = new THREE.Mesh(new kit.RoundedBoxGeometry(0.004, 0.016, 0.004, 2, 0.0015), rubber);
    notch.position.set(0, 0.026, r + 0.012);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.006, 16, 10), band);
    lamp.position.set(0, 0.063, r);
    head.add(dial, dialSeat, notch, lamp);
    group.add(head);

    group.traverse(part => { if (part.isMesh) { part.castShadow = true; part.receiveShadow = true; } });
    return group;
}

function ringProfile(v, radius, y, height) {
    return [v(radius - 0.006, y), v(radius + 0.003, y + 0.001), v(radius + 0.006, y + height * 0.3), v(radius + 0.006, y + height * 0.7), v(radius + 0.003, y + height - 0.001), v(radius - 0.006, y + height)];
}

// A plain weave drawn at 45 degrees; the tile repeats because its side is a whole number of wire diagonals.
function weaveTexture(THREE) {
    const size = 512, diagonals = 4, pitch = size / (diagonals * Math.SQRT2), width = pitch * 0.62;
    const draw = (dark, edge, mid, colorSpace) => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const c = canvas.getContext('2d');
        c.fillStyle = dark;
        c.fillRect(0, 0, size, size);
        c.rotate(Math.PI / 4);
        const strand = (i, j, over) => {
            const x = i * pitch, y = j * pitch;
            const length = over ? pitch * 1.3 : pitch * 1.02;
            const across = (i + j) % 2 === 0;
            const horizontal = across === over;
            const g = horizontal ? c.createLinearGradient(0, y - width / 2, 0, y + width / 2) : c.createLinearGradient(x - width / 2, 0, x + width / 2, 0);
            g.addColorStop(0, edge); g.addColorStop(0.5, mid); g.addColorStop(1, edge);
            c.fillStyle = g;
            c.globalAlpha = over ? 1 : 0.65;
            if (horizontal) c.fillRect(x - length / 2, y - width / 2, length, width);
            else c.fillRect(x - width / 2, y - length / 2, width, length);
        };
        for (const over of [false, true])
            for (let i = -1; i < diagonals * 2 + 2; i++)
                for (let j = -diagonals - 2; j < diagonals + 2; j++) strand(i, j, over);
        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = 8;
        texture.colorSpace = colorSpace;
        return texture;
    };
    return { color: draw('#08090a', '#8d8f92', '#ffffff', THREE.SRGBColorSpace), height: draw('#000', '#777', '#fff', THREE.NoColorSpace) };
}

function grit(THREE) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const c = canvas.getContext('2d');
    let seed = 5;
    for (let i = 0; i < 128 * 128; i++) {
        seed = seed * 16807 % 2147483647;
        const tone = 195 + seed % 60;
        c.fillStyle = `rgb(${tone},${tone},${tone})`;
        c.fillRect(i % 128, i / 128 | 0, 1, 1);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(5, 2);
    return texture;
}
