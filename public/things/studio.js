import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export { THREE };
export const kit = { RoundedBoxGeometry };

// One soft daylight studio shared by the home page and the preview page, so a
// thing looks the same wherever it is drawn.
export function createStudio(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.85;
    kit.chrome = pmrem.fromScene(darkroom(), 0.02).texture;

    const sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
    sun.position.set(-4, 11, 4.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.radius = 5;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);

    const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(200, 200),
        new THREE.ShadowMaterial({ opacity: 0.22, color: 0x6b4a2e })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    return { renderer, scene, sun };
}

// Frame the sun's shadow box around a row of things spanning [-halfWidth, halfWidth].
export function fitShadow(sun, halfWidth) {
    const cam = sun.shadow.camera;
    cam.left = -halfWidth - 2;
    cam.right = halfWidth + 2;
    cam.top = 4;
    cam.bottom = -4;
    cam.near = 0.5;
    cam.far = 40;
    cam.updateProjectionMatrix();
}

// Polished metal only looks like metal when it has something dark to reflect. This is a
// dim room with a few bright panels, used as the reflection for mirror-like materials
// (kit.chrome) while everything else keeps the soft daylight room.
function darkroom() {
    const room = new THREE.Scene();
    const glow = (color, strength) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), side: THREE.DoubleSide });
    room.add(new THREE.Mesh(new THREE.BoxGeometry(12, 8, 12), new THREE.MeshBasicMaterial({ color: 0x34312e, side: THREE.BackSide })));
    const panel = (width, height, material, x, y, z, rx, ry) => {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
        mesh.position.set(x, y, z);
        mesh.rotation.set(rx, ry, 0);
        room.add(mesh);
    };
    panel(7, 7, glow(0xfff6e8, 2.6), 0, 3.9, 0, Math.PI / 2, 0);
    panel(2.2, 6, glow(0xffffff, 3.2), -5.9, 0.5, 1, 0, Math.PI / 2);
    panel(1, 5, glow(0xdfe8ff, 2.2), 5.9, 0.5, -2, 0, -Math.PI / 2);
    panel(5, 2.5, glow(0xfff1dc, 1.6), 0, 1.5, 5.9, 0, Math.PI);
    // Seen from above, a metal cup mirrors the floor. Strips of light there become the
    // long streaks down its side.
    [[-3.6, 1.6, 2.4], [-0.9, 0.35, 1.5], [1.2, 0.9, 0.9], [4, 1.8, 2]].forEach(([x, width, strength]) => {
        panel(width, 12, glow(0xfff6e8, strength), x, -3.9, 0, -Math.PI / 2, 0);
    });
    return room;
}
