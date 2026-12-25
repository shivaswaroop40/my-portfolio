// Four cloth-bound books in a loose stack. Each cover is one bent board: back, rounded spine, front.
export default function books(THREE) {
    const group = new THREE.Group();
    let seed = 23;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    const canvasTexture = (w, h, paint) => {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        paint(canvas.getContext('2d'));
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = 8;
        return texture;
    };

    // Near-white weave, multiplied by each book's colour.
    const weave = canvasTexture(512, 512, c => {
        c.fillStyle = '#e2e2e2';
        c.fillRect(0, 0, 512, 512);
        for (let y = 0; y < 512; y += 4) {
            for (let x = 0; x < 512; x += 4) {
                const over = (x + y) / 4 % 2;
                const level = Math.round((over ? 236 : 196) + (rand() - 0.5) * 44);
                c.fillStyle = `rgb(${level},${level},${level})`;
                c.fillRect(x, y, over ? 4 : 3, over ? 3 : 4);
            }
        }
        for (let i = 0; i < 130; i++) {
            c.fillStyle = `rgba(${rand() > 0.5 ? '255,255,255' : '90,90,90'},0.16)`;
            const along = rand() > 0.5;
            c.fillRect(rand() * 512, rand() * 512, along ? 30 + rand() * 90 : 2, along ? 2 : 30 + rand() * 90);
        }
    });
    weave.repeat.set(3.2, 3.2);

    const leaves = canvasTexture(256, 512, c => {
        c.fillStyle = '#e2d2b0';
        c.fillRect(0, 0, 256, 512);
        for (let y = 0; y < 512; y += 3) {
            c.fillStyle = rand() > 0.4 ? `rgba(122,92,52,${0.08 + rand() * 0.3})` : `rgba(255,252,240,${rand() * 0.6})`;
            c.fillRect(0, y + rand() * 2, 256, 1 + rand());
        }
    });
    const paper = new THREE.MeshStandardMaterial({ map: leaves, bumpMap: leaves, bumpScale: 0.6, roughness: 0.92 });
    const gilt = new THREE.MeshPhysicalMaterial({ color: 0xd9b26a, metalness: 1, roughness: 0.34 });

    // Centre line of the cover seen from its end: x runs from fore-edge (0) to spine, y is height.
    const coverLine = (depth, height, board) => {
        const top = height / 2 - board / 2;
        const joint = depth - 0.055;
        const bulge = Math.min(0.042, height * 0.3);
        const half = [];
        for (let i = 0; i <= 6; i++) half.push([joint * i / 6, top]);
        half.push([joint + 0.008, top - 0.004], [joint + 0.016, top - 0.0085], [joint + 0.024, top - 0.0075], [joint + 0.032, top - 0.002]);
        for (let i = 0; i <= 11; i++) {
            const a = Math.PI / 2 * (1 - i / 12);
            half.push([joint + 0.04 + bulge * Math.cos(a), top * Math.pow(Math.sin(a), 0.75)]);
        }
        const tip = [joint + 0.04 + bulge, 0];
        return [...half, tip, ...half.slice().reverse().map(([x, y]) => [x, -y])];
    };

    // Give the line a thickness and extrude it along the book's length.
    const bend = (line, thickness, length, bevel) => {
        const offset = side => line.map(([x, y], i) => {
            const [ax, ay] = line[Math.max(0, i - 1)], [bx, by] = line[Math.min(line.length - 1, i + 1)];
            const run = Math.hypot(bx - ax, by - ay);
            return new THREE.Vector2(x - (by - ay) / run * side * thickness / 2, y + (bx - ax) / run * side * thickness / 2);
        });
        const geometry = new THREE.ExtrudeGeometry(new THREE.Shape([...offset(1), ...offset(-1).reverse()]), {
            depth: length - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 1
        });
        return geometry.translate(0, 0, -length / 2 + bevel);
    };

    // Built with the length along z and the spine at +x, then turned so the long side faces the viewer.
    const makeBook = ({ length, depth, height, colour, bands = [], headband }) => {
        const book = new THREE.Group();
        const board = 0.017;
        const cloth = new THREE.MeshPhysicalMaterial({ color: colour, map: weave, bumpMap: weave, bumpScale: 1.2, roughness: 0.86, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(colour).lerp(new THREE.Color(0xffffff), 0.5) });
        const line = coverLine(depth, height, board);
        book.add(new THREE.Mesh(bend(line, board, length, 0.005), cloth));

        const inset = 0.022;
        const pageDepth = depth - inset - 0.012, pageHeight = height - board * 2 + 0.002;
        const block = new THREE.BoxGeometry(pageDepth, pageHeight, length - inset * 2, 1, 12, 1);
        const p = block.attributes.position;
        for (let i = 0; i < p.count; i++) {
            const hollow = Math.cos(p.getY(i) / pageHeight * Math.PI) * height * 0.09;
            p.setX(i, p.getX(i) + hollow);
        }
        block.computeVertexNormals();
        const pages = new THREE.Mesh(block, paper);
        pages.position.x = inset + pageDepth / 2;
        book.add(pages);

        for (const end of [-1, 1]) {
            const band = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, pageHeight * 0.72, 4, 10), new THREE.MeshStandardMaterial({ color: headband, roughness: 0.7 }));
            band.position.set(depth - 0.006 + height * 0.05, 0, end * (length / 2 - inset + 0.002));
            book.add(band);
        }

        const spine = line.filter(([x]) => x > depth - 0.017).map(([x, y]) => [x, y]);
        for (const at of bands) {
            const strip = new THREE.Mesh(bend(spine, board + 0.0016, 0.007, 0), gilt);
            strip.position.z = at * length;
            book.add(strip);
        }
        for (const part of book.children) part.position.x -= depth / 2;
        return book;
    };

    const stack = [
        { length: 1.06, depth: 0.74, height: 0.135, colour: 0x14284a, headband: 0xc9b27c, turn: -92, bands: [-0.36, -0.34, 0.34, 0.36] },
        { length: 0.98, depth: 0.68, height: 0.165, colour: 0x8c3c17, headband: 0x6d2a1c, turn: 95, x: 0.015 },
        { length: 0.92, depth: 0.62, height: 0.1, colour: 0x5a7050, headband: 0xe6dcc0, turn: -84, x: -0.03, z: 0.01, bands: [-0.3, 0.3] },
        { length: 0.8, depth: 0.55, height: 0.13, colour: 0xa86f16, headband: 0x7a3524, turn: -99, x: 0.02, z: -0.01, bands: [-0.37, -0.345, 0.345, 0.37] }
    ];
    let y = 0;
    for (const spec of stack) {
        const book = makeBook(spec);
        book.position.set(spec.x || 0, y + spec.height / 2, spec.z || 0);
        book.rotation.y = THREE.MathUtils.degToRad(spec.turn);
        y += spec.height;
        group.add(book);
    }
    group.traverse(part => { if (part.isMesh) { part.castShadow = true; part.receiveShadow = true; } });
    return group;
}
