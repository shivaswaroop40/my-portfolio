// A compact rangefinder film camera. Lens faces +z; the viewfinder is top right seen from the front.
export default function camera(THREE, kit) {
    const group = new THREE.Group();
    const W = 1.08, D = 0.27, bodyTop = 0.46, lensX = 0.03, lensY = 0.265;
    let seed = 31;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    const canvasTexture = (w, h, paint, srgb = true) => {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        paint(canvas.getContext('2d'));
        const texture = new THREE.CanvasTexture(canvas);
        if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = 8;
        return texture;
    };

    // ExtrudeGeometry shades every facet flat; average neighbours so the rounded ends reflect smoothly.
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

    const extrude = (shape, depth, bevel) => smooth(new THREE.ExtrudeGeometry(shape, {
        depth: depth - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel,
        bevelOffset: -bevel, bevelSegments: 4, curveSegments: 20
    })).translate(0, 0, bevel);

    const pill = (w, d, r) => {
        const s = new THREE.Shape();
        const x = w / 2 - r, y = d / 2 - r;
        s.absarc(x, -y, r, -Math.PI / 2, 0);
        s.absarc(x, y, r, 0, Math.PI / 2);
        s.absarc(-x, y, r, Math.PI / 2, Math.PI);
        s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5);
        s.closePath();
        return s;
    };

    const gear = (r, teeth, cut, bore = 0) => {
        const points = [];
        for (let i = 0; i < teeth * 4; i++) {
            const a = i / (teeth * 4) * Math.PI * 2;
            const reach = i % 4 < 2 ? r : r - cut;
            points.push(new THREE.Vector2(Math.cos(a) * reach, Math.sin(a) * reach));
        }
        const shape = new THREE.Shape(points);
        if (bore) shape.holes.push(new THREE.Path().absarc(0, 0, bore, 0, Math.PI * 2, true));
        return shape;
    };

    const add = (parent, geometry, material, x = 0, y = 0, z = 0) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        parent.add(mesh);
        return mesh;
    };

    const chrome = new THREE.MeshPhysicalMaterial({ color: 0xaeada8, metalness: 1, roughness: 0.27 });
    const bright = new THREE.MeshPhysicalMaterial({ color: 0xc2c1bc, metalness: 1, roughness: 0.14 });
    const black = new THREE.MeshPhysicalMaterial({ color: 0x141416, metalness: 0.4, roughness: 0.42 });
    const windowGlass = new THREE.MeshPhysicalMaterial({ color: 0x0b1420, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03 });

    const pebble = canvasTexture(512, 512, c => {
        c.fillStyle = '#777';
        c.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 5200; i++) {
            const x = rand() * 512, y = rand() * 512, r = 3 + rand() * 4;
            const bump = c.createRadialGradient(x, y, 0, x, y, r);
            bump.addColorStop(0, '#d8d8d8');
            bump.addColorStop(0.6, '#8a8a8a');
            bump.addColorStop(1, 'rgba(40,40,40,0)');
            c.fillStyle = bump;
            c.fillRect(x - r, y - r, r * 2, r * 2);
        }
    }, false);
    pebble.repeat.set(3.4, 3.4);
    const leather = new THREE.MeshStandardMaterial({ color: 0x2a2826, map: pebble, bumpMap: pebble, bumpScale: 2.2, roughness: 0.66 });

    const slab = (w, d, r, h, bevel) => extrude(pill(w, d, r), h, bevel).rotateX(-Math.PI / 2);
    add(group, slab(W, D, 0.125, 0.06, 0.012), chrome);
    add(group, slab(W - 0.012, D - 0.012, 0.119, bodyTop - 0.04, 0.002), leather, 0, 0.05);
    add(group, slab(W, D, 0.125, 0.15, 0.014), chrome, 0, bodyTop);
    const deck = bodyTop + 0.15;

    // Range and view windows, each a black frame with recessed glass.
    const front = D / 2;
    const peep = (x, y, w, h, material) => {
        add(group, new kit.RoundedBoxGeometry(w + 0.024, h + 0.024, 0.02, 3, 0.008), black, x, y, front);
        add(group, new kit.RoundedBoxGeometry(w, h, 0.012, 3, 0.005), material, x, y, front + 0.006);
    };
    const windowY = bodyTop + 0.082;
    const frosted = new THREE.MeshPhysicalMaterial({ color: 0xc9d2d0, roughness: 0.5, clearcoat: 0.6 });
    peep(0.37, windowY, 0.125, 0.07, windowGlass);
    peep(0.175, windowY, 0.1, 0.045, frosted);
    peep(0.03, windowY, 0.04, 0.036, windowGlass);

    // Eyepiece on the back, behind the view window.
    add(group, new THREE.CylinderGeometry(0.04, 0.043, 0.02, 40).rotateX(-Math.PI / 2), black, 0.37, windowY, -front - 0.004);
    add(group, new THREE.CylinderGeometry(0.026, 0.026, 0.004, 32).rotateX(-Math.PI / 2), windowGlass, 0.37, windowY, -front - 0.0135);

    // Top plate, left to right from the front: advance lever, shutter button, speed dial, shoe, rewind crank.
    const knob = (parent, x, y, z, r, h, teeth, material) => add(parent, extrude(gear(r, teeth, r * 0.06), h, 0.004).rotateX(-Math.PI / 2), material, x, y, z);
    const disc = (x, y, z, r, h, material) => add(group, new THREE.LatheGeometry([
        [0.0001, 0], [r, 0], [r, h - 0.005], [r - 0.0015, h - 0.0015], [r - 0.005, h], [0.0001, h]
    ].map(([a, b]) => new THREE.Vector2(a, b)), 48), material, x, y, z);

    disc(-0.4, deck, 0, 0.066, 0.014, bright);
    disc(-0.4, deck + 0.014, 0, 0.052, 0.018, chrome);
    const lever = add(group, new kit.RoundedBoxGeometry(0.17, 0.014, 0.034, 3, 0.006), bright, -0.45, deck + 0.02, -0.062);
    lever.rotation.y = 0.2;
    disc(-0.29, deck, 0.03, 0.036, 0.012, bright);
    disc(-0.29, deck + 0.012, 0.03, 0.022, 0.016, chrome);

    const numerals = canvasTexture(256, 256, c => {
        c.fillStyle = '#a19f99';
        c.fillRect(0, 0, 256, 256);
        c.translate(128, 128);
        c.fillStyle = '#1c1c1c';
        c.font = 'bold 30px Helvetica, Arial, sans-serif';
        c.textAlign = 'center';
        ['B', '1', '2', '4', '8', '15', '30', '60', '125', '250', '500'].forEach((mark, i) => {
            c.save();
            c.rotate(i / 11 * Math.PI * 2);
            c.fillText(mark, 0, -84);
            c.restore();
        });
    });
    knob(group, -0.165, deck, -0.005, 0.066, 0.036, 40, chrome);
    add(group, new THREE.CircleGeometry(0.056, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: numerals, metalness: 0.6, roughness: 0.4 }), -0.165, deck + 0.0366, -0.005);

    add(group, new kit.RoundedBoxGeometry(0.15, 0.008, 0.13, 2, 0.003), black, 0.06, deck + 0.004, -0.02);
    for (const side of [-1, 1]) {
        add(group, new kit.RoundedBoxGeometry(0.012, 0.018, 0.13, 2, 0.003), bright, 0.06 + side * 0.069, deck + 0.012, -0.02);
        add(group, new kit.RoundedBoxGeometry(0.03, 0.005, 0.13, 2, 0.002), bright, 0.06 + side * 0.06, deck + 0.021, -0.02);
    }

    knob(group, 0.4, deck, 0, 0.074, 0.04, 44, chrome);
    disc(0.4, deck + 0.04, 0, 0.05, 0.006, bright);
    add(group, new kit.RoundedBoxGeometry(0.088, 0.008, 0.018, 2, 0.003), black, 0.4, deck + 0.049, 0).rotation.y = 0.5;

    // The lens is built along +z from the front of the body.
    const lens = new THREE.Group();
    lens.position.set(lensX, lensY, front - 0.01);
    const barrel = (points, material) => add(lens, new THREE.LatheGeometry(points.map(([r, z]) => new THREE.Vector2(r, z)), 96).rotateX(Math.PI / 2), material);
    const step = (r, z0, z1, material, b = 0.005) => barrel([[r - 0.05, z0], [r - b, z0], [r, z0 + b], [r, z1 - b], [r - b, z1], [r - 0.05, z1]], material);
    const engraved = (r, z0, z1, ink, ground, marks) => {
        const map = canvasTexture(2048, 64, c => {
            c.fillStyle = ground;
            c.fillRect(0, 0, 2048, 64);
            c.fillStyle = ink;
            c.font = 'bold 34px Helvetica, Arial, sans-serif';
            c.textAlign = 'center';
            for (let i = 0; i < 32; i++) {
                const x = i * 64 + 32;
                c.fillRect(x - 1.5, 2, 3, i % 2 ? 9 : 15);
                if (i % 2 === 0) c.fillText(marks[(i / 2) % marks.length], x, 52);
            }
        });
        const metal = ground !== '#151517';
        const band = add(lens, new THREE.CylinderGeometry(r, r, z1 - z0, 96, 1, true).rotateX(Math.PI / 2), new THREE.MeshPhysicalMaterial({ map, metalness: metal ? 0.9 : 0.3, roughness: 0.36 }));
        band.position.z = (z0 + z1) / 2;
    };
    const ribbed = (r, z, depth, teeth, material) => add(lens, extrude(gear(r, teeth, 0.007, r - 0.035), depth, 0.004), material, 0, 0, z);

    step(0.205, 0, 0.026, bright);
    step(0.182, 0.02, 0.05, chrome);
    engraved(0.1825, 0.052, 0.088, '#1c1c1c', '#cfcdc7', ['1', '1.2', '1.5', '2', '3', '5', '10', '∞']);
    step(0.182, 0.048, 0.092, chrome, 0.003);
    ribbed(0.19, 0.09, 0.05, 56, black);
    step(0.172, 0.135, 0.165, chrome);
    engraved(0.1655, 0.166, 0.196, '#eceae4', '#151517', ['2', '2.8', '4', '5.6', '8', '11', '16', '22']);
    step(0.165, 0.16, 0.2, black, 0.003);
    ribbed(0.168, 0.198, 0.022, 72, chrome);
    barrel([[0.12, 0.21], [0.152, 0.21], [0.157, 0.215], [0.157, 0.246], [0.152, 0.251], [0.146, 0.251], [0.143, 0.247], [0.139, 0.236], [0.112, 0.222], [0.108, 0.214], [0.106, 0.2]], black);
    barrel([[0.1125, 0.2225], [0.1095, 0.2255], [0.106, 0.224], [0.105, 0.21]], bright);

    // Coated front element: dark glass whose inner reflections are painted, since nothing real sits behind it.
    const coating = canvasTexture(512, 512, c => {
        c.fillStyle = '#020306';
        c.fillRect(0, 0, 512, 512);
        const pool = (x, y, r, tint, strength) => {
            const g = c.createRadialGradient(x, y, 0, x, y, r);
            g.addColorStop(0, `rgba(${tint},${strength})`);
            g.addColorStop(1, `rgba(${tint},0)`);
            c.fillStyle = g;
            c.fillRect(0, 0, 512, 512);
        };
        pool(180, 170, 210, '52,96,190', 0.75);
        pool(340, 350, 150, '120,60,150', 0.5);
        for (const [r, a] of [[236, 0.9], [200, 0.6], [150, 0.75]]) {
            c.strokeStyle = `rgba(0,0,0,${a})`;
            c.lineWidth = 16;
            c.beginPath();
            c.arc(256, 256, r, 0, 7);
            c.stroke();
        }
        c.fillStyle = 'rgba(0,0,0,0.85)';
        c.beginPath();
        c.arc(256, 256, 70, 0, 7);
        c.fill();
    });
    const cap = new THREE.SphereGeometry(0.19, 48, 20, 0, Math.PI * 2, 0, 0.59).rotateX(Math.PI / 2).translate(0, 0, -0.158);
    const p = cap.attributes.position;
    for (let i = 0; i < p.count; i++) cap.attributes.uv.setXY(i, 0.5 + p.getX(i) / 0.214, 0.5 + p.getY(i) / 0.214);
    add(lens, cap, new THREE.MeshPhysicalMaterial({ color: 0x05070c, emissive: 0xffffff, emissiveMap: coating, emissiveIntensity: 0.8, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02 }), 0, 0, 0.2);
    group.add(lens);

    // Self-timer lever, lens release, strap lugs.
    const pivot = add(group, new THREE.CylinderGeometry(0.03, 0.03, 0.03, 32).rotateX(Math.PI / 2), bright, -0.27, 0.35, front + 0.004);
    add(pivot, new kit.RoundedBoxGeometry(0.03, 0.13, 0.014, 3, 0.006), bright, 0, -0.055, 0.016);
    add(group, new THREE.SphereGeometry(0.02, 24, 12), bright, 0.28, 0.17, front);
    for (const side of [-1, 1]) {
        add(group, new THREE.CylinderGeometry(0.018, 0.022, 0.03, 24).rotateZ(Math.PI / 2), bright, side * (W / 2 + 0.006), 0.43, 0);
        add(group, new THREE.TorusGeometry(0.03, 0.0055, 10, 36), bright, side * (W / 2 + 0.02), 0.405, 0).rotation.y = 0.35;
    }

    for (const child of group.children) child.position.z -= 0.08;
    group.traverse(part => { if (part.isMesh) { part.castShadow = true; part.receiveShadow = true; } });
    return group;
}
