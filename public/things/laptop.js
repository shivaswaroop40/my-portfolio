// An open aluminium laptop with a terminal on screen. Front faces +z, lid hinged along the back.
export default function laptop(THREE, kit) {
    const group = new THREE.Group();
    const W = 1.14, D = 0.78, H = 0.04;

    const roundedRect = (w, d, r, cx = 0, cy = 0, Path = THREE.Shape) => {
        const x = cx - w / 2, y = cy - d / 2;
        const s = new Path();
        s.moveTo(x + r, y);
        s.lineTo(x + w - r, y);
        s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
        s.lineTo(x + w, y + d - r);
        s.absarc(x + w - r, y + d - r, r, 0, Math.PI / 2);
        s.lineTo(x + r, y + d);
        s.absarc(x + r, y + d - r, r, Math.PI / 2, Math.PI);
        s.lineTo(x, y + r);
        s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
        return s;
    };

    // ExtrudeGeometry shades every facet flat; average neighbours so rounded corners reflect smoothly.
    const smooth = (geometry, degrees = 40) => {
        const p = geometry.attributes.position, n = geometry.attributes.normal;
        const limit = Math.cos(THREE.MathUtils.degToRad(degrees));
        const shared = new Map();
        const keys = [], normals = [];
        for (let i = 0; i < p.count; i++) {
            const key = [p.getX(i), p.getY(i), p.getZ(i)].map(c => Math.round(c * 1e5)).join();
            const normal = new THREE.Vector3().fromBufferAttribute(n, i);
            keys.push(key);
            normals.push(normal);
            if (!shared.has(key)) shared.set(key, []);
            shared.get(key).push(normal);
        }
        const sum = new THREE.Vector3();
        for (let i = 0; i < p.count; i++) {
            if (Math.abs(normals[i].z) > 0.999) continue; // flat faces stay flat
            sum.set(0, 0, 0);
            for (const other of shared.get(keys[i])) if (other.dot(normals[i]) > limit) sum.add(other);
            sum.normalize();
            n.setXYZ(i, sum.x, sum.y, sum.z);
        }
        return geometry;
    };

    // A flat plate with softened edges, lying in the xz plane from y = 0 to y = h (shape y points to -z).
    const plate = (shape, h, bevel) => smooth(new THREE.ExtrudeGeometry(shape, {
        depth: h - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel,
        bevelOffset: -bevel, bevelSegments: 4, curveSegments: 14
    })).rotateX(-Math.PI / 2).translate(0, bevel, 0);

    const add = (parent, geometry, material, x = 0, y = 0, z = 0) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        parent.add(mesh);
        return mesh;
    };

    const aluminium = new THREE.MeshPhysicalMaterial({ color: 0xa9abaf, metalness: 1, roughness: 0.33 });
    const padMetal = new THREE.MeshPhysicalMaterial({ color: 0x9fa1a6, metalness: 1, roughness: 0.3 });
    const well = new THREE.MeshStandardMaterial({ color: 0x08090a, roughness: 0.75 });
    const keycap = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.52 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.9 });

    const lift = 0.007;
    const keysW = 0.98, keysD = 0.36, keysZ = -0.125;
    const padW = 0.42, padD = 0.245, padZ = 0.225;
    const deck = roundedRect(W, D, 0.05);
    deck.holes.push(roundedRect(keysW, keysD, 0.018, 0, -keysZ, THREE.Path), roundedRect(padW, padD, 0.016, 0, -padZ, THREE.Path));
    add(group, plate(deck, H, 0.007), aluminium, 0, lift);
    add(group, plate(roundedRect(W - 0.05, D - 0.05, 0.04), 0.012, 0.004), aluminium, 0, lift);
    add(group, plate(roundedRect(keysW + 0.01, keysD + 0.01, 0.018), 0.01, 0.002), well, 0, lift + H - 0.018, keysZ);
    add(group, plate(roundedRect(padW - 0.004, padD - 0.004, 0.016), 0.012, 0.0015), padMetal, 0, lift + H - 0.0145, padZ);
    for (const x of [-0.44, 0.44]) for (const z of [-0.29, 0.29]) add(group, new THREE.CylinderGeometry(0.03, 0.027, 0.01, 24), rubber, x, 0.005, z);

    // Keyboard rows as key widths in units; every row adds up to 14.5.
    const rows = [
        Array(14).fill(14.5 / 14),
        [...Array(13).fill(1), 1.5],
        [1.5, ...Array(13).fill(1)],
        [1.75, ...Array(11).fill(1), 1.75],
        [2.25, ...Array(10).fill(1), 2.25],
        [1, 1, 1, 1.25, 5, 1.25, 1, 1, 1, 1]
    ];
    const unit = (keysW - 0.022) / 14.5;
    const pitch = (keysD - 0.02) / rows.length;
    const slots = new Map();
    rows.forEach((row, r) => {
        let x = -keysW / 2 + 0.011;
        for (const units of row) {
            const w = units * unit;
            if (!slots.has(units)) slots.set(units, []);
            slots.get(units).push(new THREE.Matrix4().makeTranslation(x + w / 2, lift + H - 0.0045, keysZ - keysD / 2 + 0.01 + pitch * (r + 0.5)));
            x += w;
        }
    });
    for (const [units, places] of slots) {
        const keys = new THREE.InstancedMesh(new kit.RoundedBoxGeometry(units * unit - 0.009, 0.011, pitch - 0.009, 2, 0.004), keycap, places.length);
        places.forEach((matrix, i) => keys.setMatrixAt(i, matrix));
        group.add(keys);
    }

    const screen = document.createElement('canvas');
    screen.width = 1280;
    screen.height = 800;
    const c = screen.getContext('2d');
    const glow = c.createLinearGradient(0, 0, 1280, 800);
    glow.addColorStop(0, '#1b2233');
    glow.addColorStop(1, '#10131d');
    c.fillStyle = glow;
    c.fillRect(0, 0, 1280, 800);
    c.fillStyle = '#262d40';
    c.fillRect(0, 0, 1280, 54);
    ['#ff5f57', '#febc2e', '#28c840'].forEach((dot, i) => {
        c.fillStyle = dot;
        c.beginPath();
        c.arc(38 + i * 34, 27, 10, 0, 7);
        c.fill();
    });
    const palette = { green: '#5fc07a', blue: '#4f93ea', grey: '#8d96ae', amber: '#e5a243', pink: '#dd6d92', dim: '#626c86', white: '#dfe4f0' };
    c.font = '600 23px Menlo, Consolas, monospace';
    const cell = c.measureText('m').width;
    let row = 0;
    const print = (...runs) => {
        let column = 0;
        for (const [tint, text] of runs) {
            c.fillStyle = palette[tint];
            c.fillText(text, 36 + column * cell, 100 + row * 33);
            column += text.length;
        }
        row++;
        return column;
    };
    const prompt = (command, flags = '') => print(['green', '> '], ['blue', '~/platform '], ['white', command], ['amber', flags]);
    prompt('kubectl get pods', ' -n web');
    print(['dim', 'NAME                      READY   STATUS     AGE']);
    for (const [name, status, age] of [['api-7d9f6c-2kqzm', 'Running', '12d'], ['api-7d9f6c-x8r4t', 'Running', '12d'], ['web-5b8c4d-9lw2n', 'Running', '3h'], ['worker-66f7b9-hq5vj', 'Pending', '8s'], ['redis-0', 'Running', '41d']]) {
        print(['grey', name.padEnd(26)], ['grey', (status === 'Pending' ? '0/1' : '1/1').padEnd(8)], [status === 'Pending' ? 'amber' : 'green', status.padEnd(11)], ['dim', age]);
    }
    row += 0.5;
    prompt('git diff', ' --stat');
    print(['grey', ' charts/web/values.yaml   '], ['dim', '| 12 '], ['green', '++++++++'], ['pink', '----']);
    print(['grey', ' stacks/observability.yml '], ['dim', '| 31 '], ['green', '++++++++++++++++++'], ['pink', '---']);
    print(['grey', ' README.md                '], ['dim', '|  4 '], ['green', '++'], ['pink', '--']);
    row += 0.5;
    prompt('make plan');
    print(['blue', 'Plan: '], ['green', '3 to add'], ['grey', ', 1 to change, '], ['pink', '0 to destroy']);
    row += 0.5;
    c.fillRect(36 + prompt('') * cell, 100 + (row - 1) * 33 - 20, cell, 26);
    const display = new THREE.CanvasTexture(screen);
    display.colorSpace = THREE.SRGBColorSpace;
    display.anisotropy = 8;

    const lid = new THREE.Group();
    const LH = 0.75, LT = 0.018;
    const upright = geometry => geometry.rotateX(Math.PI / 2);
    add(lid, upright(plate(roundedRect(W, LH, 0.05), LT, 0.006)), aluminium, 0, LH / 2, -LT);
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x08090b, roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.08 });
    add(lid, upright(plate(roundedRect(W - 0.014, LH - 0.014, 0.044), 0.004, 0.0015)), glass, 0, LH / 2, -0.003);
    add(lid, new THREE.PlaneGeometry(W - 0.06, LH - 0.075), new THREE.MeshPhysicalMaterial({
        color: 0x3a3a3a, map: display, emissiveMap: display, emissive: 0xffffff, emissiveIntensity: 1.05, roughness: 0.3
    }), 0, LH / 2 + 0.006, 0.0016);
    lid.position.set(0, lift + H + 0.004, -D / 2 + 0.022);
    lid.rotation.x = -THREE.MathUtils.degToRad(15);

    const hinge = add(group, new THREE.CylinderGeometry(0.014, 0.014, W - 0.2, 24), rubber, 0, lift + H - 0.004, -D / 2 + 0.014);
    hinge.rotation.z = Math.PI / 2;

    group.add(lid);
    for (const child of group.children) child.position.z += 0.09;
    group.traverse(part => { if (part.isMesh) { part.castShadow = true; part.receiveShadow = true; } });
    return group;
}
