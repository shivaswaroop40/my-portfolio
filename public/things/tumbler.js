// South Indian filter coffee: a steel tumbler standing in its davara.
// Every thing module has this shape: default export (THREE, kit) => Group, standing on y = 0,
// centred on x and z, at most 1 unit tall and about 1 unit wide.
export default function tumbler(THREE, kit) {
    const group = new THREE.Group();
    const v = (x, y) => new THREE.Vector2(x, y);

    // A fixed sequence, so the cup looks the same on every load.
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    function paint(size, draw) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        draw(canvas.getContext('2d'), size);
        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        return texture;
    }

    const steel = new THREE.MeshPhysicalMaterial({
        color: 0xe2e2e0,
        metalness: 1,
        roughness: 0.16,
        envMap: kit.chrome || null,
        envMapIntensity: 1.5,
        side: THREE.DoubleSide
    });

    const davara = new THREE.Mesh(new THREE.LatheGeometry([
        v(0, 0), v(0.25, 0), v(0.272, 0.008), v(0.285, 0.03), v(0.352, 0.195), v(0.372, 0.216),
        v(0.425, 0.228), v(0.438, 0.236), v(0.425, 0.245), v(0.368, 0.238), v(0.34, 0.213),
        v(0.272, 0.05), v(0.258, 0.03), v(0, 0.03)
    ], 96), steel);

    const cup = new THREE.Mesh(new THREE.LatheGeometry([
        v(0, 0.03), v(0.158, 0.03), v(0.172, 0.036), v(0.18, 0.052), v(0.226, 0.672), v(0.238, 0.69),
        v(0.266, 0.704), v(0.274, 0.711), v(0.265, 0.719), v(0.232, 0.709), v(0.214, 0.69),
        v(0.17, 0.07), v(0.16, 0.058), v(0, 0.058)
    ], 96), steel);

    // Two faint spun grooves below the rim, as on the real thing.
    const groove = new THREE.MeshStandardMaterial({ color: 0x8d8f92, metalness: 1, roughness: 0.5 });
    [0.6, 0.625].forEach(y => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18 + (y - 0.052) * 0.0742 + 0.0006, 0.0022, 6, 96), groove);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = y;
        group.add(ring);
    });

    const froth = paint(512, (pen, size) => {
        const glow = pen.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
        glow.addColorStop(0, '#d8b17c');
        glow.addColorStop(0.7, '#c1935c');
        glow.addColorStop(1, '#9a6a3c');
        pen.fillStyle = glow;
        pen.fillRect(0, 0, size, size);
        for (let i = 0; i < 520; i++) {
            const angle = random() * Math.PI * 2;
            const reach = Math.sqrt(random()) * size * 0.48;
            const x = size / 2 + Math.cos(angle) * reach;
            const y = size / 2 + Math.sin(angle) * reach;
            const r = 2 + random() * random() * 15;
            pen.beginPath();
            pen.arc(x, y, r, 0, Math.PI * 2);
            pen.fillStyle = 'rgba(238,214,174,0.9)';
            pen.fill();
            pen.lineWidth = 1.2;
            pen.strokeStyle = 'rgba(150,105,62,0.55)';
            pen.stroke();
            pen.beginPath();
            pen.arc(x - r * 0.3, y - r * 0.3, r * 0.28, 0, Math.PI * 2);
            pen.fillStyle = 'rgba(255,255,255,0.75)';
            pen.fill();
        }
    });
    froth.colorSpace = THREE.SRGBColorSpace;
    const foam = new THREE.Mesh(
        new THREE.SphereGeometry(0.217, 64, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ map: froth, bumpMap: froth, bumpScale: 0.6, roughness: 0.8, envMapIntensity: 0.5 })
    );
    foam.scale.y = 0.1;
    foam.position.y = 0.655;

    const pool = new THREE.Mesh(
        new THREE.RingGeometry(0.176, 0.262, 96),
        new THREE.MeshPhysicalMaterial({ color: 0x7d4a26, roughness: 0.12, clearcoat: 1 })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.047;

    group.add(davara, cup, foam, pool);
    group.traverse(part => { if (part.isMesh) { part.castShadow = true; part.receiveShadow = true; } });
    return group;
}
