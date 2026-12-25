// A mridangam lying on a cloth ring: jackwood barrel, two hide heads, plaited rims, leather straps.
// The drum is built standing along y and then laid over, so the right (soru) head ends up at +x.
export default function mridangam(THREE) {
    const group = new THREE.Group();
    const drum = new THREE.Group();
    let seed = 7;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const v = (x, y) => new THREE.Vector2(x, y);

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

    const half = 0.56;
    const leftHead = 0.192;
    const rightHead = 0.166;
    const profile = new THREE.SplineCurve([
        v(leftHead, -half), v(0.222, -0.44), v(0.255, -0.28), v(0.27, -0.12),
        v(0.262, 0.04), v(0.232, 0.24), v(0.196, 0.42), v(rightHead, half)
    ]);

    // One long strap laced back and forth: 16 loops, so 32 strands leaning alternately left and right.
    const strands = Array.from({ length: 32 }, (_, s) => {
        const base = (s + 0.5) / 32 * Math.PI * 2;
        const lean = s % 2 ? 0.05 : -0.05;
        const wobble = (rand() - 0.5) * 0.05;
        return { width: 0.0098 + rand() * 0.0022, angle: t => base + lean * (2 * t - 1) + wobble * Math.sin(t * Math.PI) };
    });

    const grain = canvasTexture(1024, 1024, c => {
        c.fillStyle = '#63380f';
        c.fillRect(0, 0, 1024, 1024);
        for (let i = 0; i < 26; i++) {
            const x = rand() * 1024;
            const w = 30 + rand() * 90;
            const band = c.createLinearGradient(x - w, 0, x + w, 0);
            const tint = rand() > 0.5 ? '140,78,28' : '70,32,12';
            band.addColorStop(0, `rgba(${tint},0)`);
            band.addColorStop(0.5, `rgba(${tint},0.3)`);
            band.addColorStop(1, `rgba(${tint},0)`);
            c.fillStyle = band;
            c.fillRect(x - w, 0, w * 2, 1024);
        }
        for (let i = 0; i < 420; i++) {
            const x = rand() * 1024;
            const bend = (rand() - 0.5) * 34;
            c.strokeStyle = rand() > 0.35 ? `rgba(74,34,12,${0.08 + rand() * 0.24})` : `rgba(176,112,52,${0.1 + rand() * 0.18})`;
            c.lineWidth = 0.6 + rand() * 2;
            c.beginPath();
            c.moveTo(x, -10);
            c.bezierCurveTo(x + bend, 340, x - bend, 680, x + bend * 0.3, 1034);
            c.stroke();
        }
        c.fillStyle = 'rgba(58,26,10,0.4)';
        for (let i = 0; i < 1500; i++) c.fillRect(rand() * 1024, rand() * 1024, 1, 5 + rand() * 16);
        // Grime and shade collect along each strap, so paint them into the wood underneath.
        for (const [width, alpha] of [[34, 0.16], [22, 0.22], [15, 0.3]]) {
            c.strokeStyle = `rgba(24,9,3,${alpha})`;
            c.lineWidth = width;
            for (const { angle } of strands) {
                const x = t => (((0.25 - angle(t) / (Math.PI * 2)) % 1) + 1) % 1 * 1024;
                c.beginPath();
                for (let i = 0; i <= 20; i++) c.lineTo(x(i / 20), 1024 * (1 - i / 20));
                c.stroke();
            }
        }
        for (const [from, to] of [[0, 130], [1024, 894]]) {
            const shade = c.createLinearGradient(0, from, 0, to);
            shade.addColorStop(0, 'rgba(20,8,3,0.75)');
            shade.addColorStop(1, 'rgba(20,8,3,0)');
            c.fillStyle = shade;
            c.fillRect(0, 0, 1024, 1024);
        }
    });
    const shell = new THREE.Mesh(
        new THREE.LatheGeometry(profile.getPoints(60), 96),
        new THREE.MeshPhysicalMaterial({ map: grain, bumpMap: grain, bumpScale: 0.6, roughness: 0.58, clearcoat: 0.12, clearcoatRoughness: 0.4 })
    );
    drum.add(shell);

    const hideMap = canvasTexture(512, 512, c => {
        c.fillStyle = '#c9ae80';
        c.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 170; i++) {
            const x = rand() * 512, y = rand() * 512, r = 12 + rand() * 60;
            const blot = c.createRadialGradient(x, y, 0, x, y, r);
            const tint = rand() > 0.45 ? '176,132,78' : '255,246,224';
            blot.addColorStop(0, `rgba(${tint},0.13)`);
            blot.addColorStop(1, `rgba(${tint},0)`);
            c.fillStyle = blot;
            c.fillRect(x - r, y - r, r * 2, r * 2);
        }
        c.fillStyle = 'rgba(120,84,46,0.22)';
        for (let i = 0; i < 900; i++) c.fillRect(rand() * 512, rand() * 512, 1.4, 1.4);
    });
    const hide = new THREE.MeshStandardMaterial({ map: hideMap, bumpMap: hideMap, bumpScale: 0.5, roughness: 0.62 });
    const membrane = new THREE.MeshStandardMaterial({ map: hideMap, color: 0xd2ad78, roughness: 0.5 });

    // Each head: a skirt folded over the shell edge, an outer hide ring, and the thinner membrane inside it.
    const addHead = (r, side, inner) => {
        const y = d => side * (half + d);
        const order = points => (side > 0 ? points : points.reverse());
        const fold = new THREE.Mesh(new THREE.LatheGeometry(order([
            v(r + 0.017, y(-0.048)), v(r + 0.016, y(-0.03)), v(r + 0.012, y(0)), v(r + 0.004, y(0.011)), v(r - 0.008, y(0.015)),
            v(r * inner + 0.006, y(0.013)), v(r * inner, y(0.009)), v(r * inner, y(0.003))
        ]), 80), hide);
        const skin = new THREE.Mesh(new THREE.LatheGeometry(order([v(r * inner + 0.004, y(0.005)), v(0.0001, y(0.005))]), 64), membrane);
        drum.add(fold, skin);
    };
    addHead(leftHead, -1, 0.7);
    addHead(rightHead, 1, 0.66);

    const paste = canvasTexture(512, 512, c => {
        c.fillStyle = '#6e6e6e';
        c.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 5000; i++) {
            c.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.25)';
            c.fillRect(rand() * 512, rand() * 512, 2, 2);
        }
    }, false);
    const sr = rightHead * 0.52;
    const top = half + 0.005;
    const soru = new THREE.Mesh(
        new THREE.LatheGeometry([v(sr, top), v(sr * 0.985, top + 0.004), v(sr * 0.93, top + 0.006), v(sr * 0.6, top + 0.009), v(0.0001, top + 0.011)], 64),
        new THREE.MeshPhysicalMaterial({ color: 0x17151a, bumpMap: paste, bumpScale: 0.7, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4 })
    );
    drum.add(soru);

    // A real three-strand plait: strands swap sides once per cycle and cross over at twice that rate.
    class Plait extends THREE.Curve {
        constructor(radius, y, phase) { super(); Object.assign(this, { radius, y, phase }); }
        getPoint(t, target = new THREE.Vector3()) {
            const a = t * Math.PI * 2;
            const swing = a * 22 + this.phase;
            const r = this.radius + 0.0085 * Math.sin(swing * 2);
            return target.set(Math.cos(a) * r, this.y + 0.019 * Math.sin(swing), Math.sin(a) * r);
        }
    }
    const plaitHide = new THREE.MeshStandardMaterial({ color: 0x9c7850, map: hideMap, roughness: 0.68 });
    const rims = [[leftHead + 0.026, -half + 0.03], [rightHead + 0.026, half - 0.03]];
    for (const [radius, y] of rims) {
        for (let k = 0; k < 3; k++) {
            const strand = new THREE.TubeGeometry(new Plait(radius, y, k * Math.PI * 2 / 3), 330, 0.0125, 6, true);
            drum.add(new THREE.Mesh(strand, plaitHide));
        }
    }

    const steps = 26, sides = 8;
    const position = [], color = [], index = [], uv = [];
    const tone = new THREE.Color();
    strands.forEach(({ width, angle: angleAt }, s) => {
        tone.setHSL(0.08 + rand() * 0.012, 0.42, 0.19 + rand() * 0.09);
        for (let i = 0; i <= steps; i++) {
            const t = 0.045 + 0.91 * i / steps;
            const p = profile.getPoint(t);
            const angle = angleAt(t);
            const lift = 0.004 + 0.016 * Math.pow(Math.abs(2 * t - 1), 8);
            for (let j = 0; j < sides; j++) {
                const q = j / sides * Math.PI * 2;
                const across = Math.sign(Math.cos(q)) * Math.pow(Math.abs(Math.cos(q)), 0.6) * width;
                const r = p.x + lift + Math.sin(q) * 0.0055;
                position.push(Math.cos(angle) * r - Math.sin(angle) * across, p.y, Math.sin(angle) * r + Math.cos(angle) * across);
                color.push(tone.r, tone.g, tone.b);
                uv.push(s * 0.13 + j * 0.02, t * 2);
                if (i === steps) continue;
                const a = (s * (steps + 1) + i) * sides + j;
                const b = a - j + (j + 1) % sides;
                index.push(a, b, a + sides, b, b + sides, a + sides);
            }
        }
    });
    const lacing = new THREE.BufferGeometry();
    lacing.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    lacing.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    lacing.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    lacing.setIndex(index);
    lacing.computeVertexNormals();
    drum.add(new THREE.Mesh(lacing, new THREE.MeshStandardMaterial({ vertexColors: true, map: hideMap, bumpMap: hideMap, bumpScale: 0.9, roughness: 0.6 })));

    drum.rotation.z = -Math.PI / 2;
    drum.position.y = 0.3;

    const cloth = canvasTexture(64, 64, c => {
        c.fillStyle = '#4d1614';
        c.fillRect(0, 0, 64, 64);
        for (let i = -64; i < 64; i += 8) {
            c.strokeStyle = 'rgba(40,6,8,0.5)';
            c.lineWidth = 2.5;
            c.beginPath();
            c.moveTo(i, 0);
            c.lineTo(i + 64, 64);
            c.stroke();
        }
    });
    cloth.repeat.set(26, 5);
    const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.2, 0.046, 20, 72),
        new THREE.MeshStandardMaterial({ map: cloth, bumpMap: cloth, bumpScale: 1, roughness: 0.9 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(-0.08, 0.046, 0);

    group.add(drum, ring);
    group.traverse(part => { if (part.isMesh) { part.castShadow = true; part.receiveShadow = true; } });
    return group;
}
