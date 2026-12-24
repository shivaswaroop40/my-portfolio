// A borosilicate Erlenmeyer flask, a third full of teal liquid.
export default function flask(THREE) {
    const group = new THREE.Group();
    const v = (x, y) => new THREE.Vector2(x, y);

    // Outer wall from the base up to the lip, as an evenly sampled curve.
    const outer = new THREE.CatmullRomCurve3([
        [0.3, 0.004], [0.342, 0.012], [0.368, 0.036], [0.372, 0.07], [0.352, 0.13], [0.29, 0.28], [0.222, 0.44],
        [0.158, 0.59], [0.128, 0.67], [0.119, 0.73], [0.118, 0.82], [0.118, 0.9], [0.122, 0.925]
    ].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal').getSpacedPoints(90).map(p => v(p.x, p.y));
    const wall = 0.013;
    const inner = outer.filter(p => p.y > 0.03).map(p => v(p.x - wall, Math.max(p.y, 0.034)));
    const lip = Array.from({ length: 15 }, (_, i) => {
        const a = -Math.PI * 0.4 + i / 14 * Math.PI * 1.4;
        return v(0.124 + Math.cos(a) * 0.018, 0.944 + Math.sin(a) * 0.018);
    });
    const profile = [v(0, 0.012), v(0.2, 0.01), v(0.27, 0.004), ...outer, ...lip, ...inner.reverse(), v(0.32, 0.03), v(0.26, 0.026), v(0, 0.03)];
    const glass = new THREE.Mesh(new THREE.LatheGeometry(profile, 88), new THREE.MeshPhysicalMaterial({
        color: 0xffffff, transmission: 1, thickness: 0.03, ior: 1.5, roughness: 0.02, metalness: 0,
        attenuationColor: 0xbfe3dc, attenuationDistance: 0.35, transparent: true, depthWrite: false
    }));
    glass.material.onBeforeCompile = seePageThroughGlass;
    glass.customDepthMaterial = sparseShadow(THREE);

    const level = 0.335;
    const radiusAt = y => {
        const k = outer.findIndex(p => p.y >= y);
        const a = outer[k - 1], b = outer[k];
        return a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y);
    };
    const gap = wall + 0.002;
    const side = Array.from({ length: 34 }, (_, i) => {
        const y = 0.05 + (level - 0.05) * i / 33;
        return v(radiusAt(y) - gap, y);
    });
    const rim = side.at(-1).x;
    const liquidGeometry = new THREE.LatheGeometry([v(0, 0.036), v(0.3, 0.036), v(0.335, 0.04), ...side], 96);
    shade(THREE, liquidGeometry, level);
    const liquid = new THREE.Mesh(liquidGeometry, new THREE.MeshPhysicalMaterial({
        vertexColors: true, roughness: 0.35, specularIntensity: 0.1, emissive: 0x00807a, emissiveIntensity: 0.2
    }));
    const surface = new THREE.Mesh(
        new THREE.LatheGeometry([v(rim, level), v(rim - 0.004, level - 0.004), v(rim - 0.014, level - 0.008), v(0, level - 0.009)], 96),
        new THREE.MeshPhysicalMaterial({ color: 0x1fb0a6, roughness: 0.1, envMapIntensity: 0.7, emissive: 0x0f978d, emissiveIntensity: 0.2, side: THREE.DoubleSide })
    );
    group.add(liquid, surface, glass);

    const bubbleMaterial = new THREE.MeshPhysicalMaterial({ color: 0xa9f0e8, roughness: 0.05, emissive: 0x4fd6cb, emissiveIntensity: 0.25, clearcoat: 1 });
    const bubble = (x, y, z, size, squash = 1) => {
        const ball = new THREE.Mesh(new THREE.SphereGeometry(size, 18, 12), bubbleMaterial);
        ball.position.set(x, y, z);
        ball.scale.y = squash;
        group.add(ball);
    };
    for (let i = 0; i < 26; i++) {
        const y = 0.07 + (i * 0.755 % 1) * 0.23, angle = i * i * 0.37 + i * 1.3;
        const size = 0.004 + (i * 7 % 5) * 0.0016;
        const distance = radiusAt(y) - gap - size * 0.35;
        bubble(Math.cos(angle) * distance, y, Math.sin(angle) * distance, size);
    }
    for (let i = 0; i < 16; i++) {
        const angle = 0.9 + i * 0.13 + (i % 3) * 0.05, size = 0.007 + (i * 5 % 4) * 0.003;
        const distance = rim - size - 0.004 - (i % 3) * 0.014;
        bubble(Math.cos(angle) * distance, level - 0.007, Math.sin(angle) * distance, size, 0.7);
    }

    group.traverse(part => { if (part.isMesh) { part.castShadow = true; part.receiveShadow = true; } });
    return group;
}

// Light scatters through a real liquid: paler near the surface, deeper toward the base.
function shade(THREE, geometry, level) {
    const top = new THREE.Color(0x0fa39a), deep = new THREE.Color(0x035f66), mix = new THREE.Color();
    const position = geometry.attributes.position;
    const colors = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) mix.lerpColors(deep, top, position.getY(i) / level).toArray(colors, i * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

// The canvas is transparent, so three has nothing to refract where only the page is behind the glass.
// There, draw just what glass adds to a view: darkened edges and reflections, with alpha to match.
// The two side strips stand in for a photographer's softboxes; the room's own lamp reflection is held down.
function seePageThroughGlass(shader) {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec3 glint = totalSpecular / (1.0 + totalSpecular * 6.0);
        glint += 0.4 * smoothstep(-0.72, -0.66, normal.x) * (1.0 - smoothstep(-0.52, -0.42, normal.x));
        glint += 0.16 * smoothstep(0.74, 0.8, normal.x) * (1.0 - smoothstep(0.84, 0.9, normal.x));
        outgoingLight = totalDiffuse + glint;
        #include <opaque_fragment>
        float page = 1.0;
        float facing = abs(dot(normal, normalize(vViewPosition)));
        float edge = 0.05 + 0.8 * pow(1.0 - facing, 2.4);
        float cover = clamp(edge + max(glint.r, max(glint.g, glint.b)) * 0.8, 0.0, 1.0);
        vec4 clear = vec4((vec3(0.12, 0.21, 0.2) * edge + glint) / max(cover, 0.001), cover);
        gl_FragColor = mix(gl_FragColor, clear, page);
    `);
}

// Glass lets most light through, so its shadow pass drops every other texel and the blur turns the rest into a pale shadow.
function sparseShadow(THREE) {
    const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    material.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>', `
            #include <clipping_planes_fragment>
            if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) > 0.5) discard;
        `);
    };
    return material;
}
