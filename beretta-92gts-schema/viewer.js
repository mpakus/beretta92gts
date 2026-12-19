(async function () {
  const {
    THREE,
    OrbitControls,
    Brush,
    Evaluator,
    SUBTRACTION,
    INTERSECTION,
    RoundedBoxGeometry,
    toCreasedNormals,
    mergeGeometries,
    EffectComposer,
    RenderPass,
    OutlinePass,
    OutputPass,
    GLTFLoader,
    MeshoptDecoder,
    GTAOPass,
  } = ViewerDeps;
  window.__ok = true;
  window.__t0 = performance.now();

  const loadEl = $('load');
  try {
    loadEl.textContent = T.loading;
    const GLB = {};
    {
      const names = new Set([
        'slide',
        'frame',
        'triggerGuard',
        'gripL',
        'gripR',
        'barrel',
        'trigger',
        'hammer',
        'decockerL',
        'decockerR',
        'slideStop',
        'takedownLever',
        'magRelease',
        'magBase',
      ]);
      try {
        const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
        const bs = atob(window.modelData),
          buf = new Uint8Array(bs.length);
        delete window.modelData;
        for (let i = 0; i < bs.length; i++) buf[i] = bs.charCodeAt(i);
        const gltf = await new Promise((res, rej) => loader.parse(buf.buffer, '', res, rej));
        gltf.scene.updateMatrixWorld(true);
        gltf.scene.traverse((o) => {
          if (!o.isMesh) return;
          let n = o,
            name = null;
          while (n) {
            if (names.has(n.name)) {
              name = n.name;
              break;
            }
            n = n.parent;
          }
          if (!name) return;
          const src = o.geometry,
            g = new THREE.BufferGeometry();
          for (const k of ['position', 'normal']) {
            const a = src.attributes[k],
              f = new Float32Array(a.count * 3);
            for (let i = 0; i < a.count; i++) for (let c = 0; c < 3; c++) f[i * 3 + c] = a.getComponent(i, c);
            g.setAttribute(k, new THREE.BufferAttribute(f, 3));
          }
          g.setIndex(src.index);
          g.applyMatrix4(o.matrixWorld);
          const P_ = g.attributes.position.array,
            uv = new Float32Array((P_.length / 3) * 2);
          for (let i = 0; i < P_.length / 3; i++) {
            uv[i * 2] = P_[i * 3];
            uv[i * 2 + 1] = P_[i * 3 + 1];
          }
          g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
          g.computeBoundingSphere();
          g.computeBoundingBox();
          GLB[name] = g;
        });
      } catch (e) {
        console.warn('Using simplified geometry', e);
      }
    }
    const GG = (n) => GLB[n] || null;
    // Geometry
    const PI = Math.PI,
      cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
      ss = (t) => t * t * (3 - 2 * t);
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const S_REAR = -8.9,
      S_FRONT = 10.2,
      BF = -1.55,
      SW = 2.85,
      SH = 1.02,
      SB = -1.53,
      TOPF = -1.56,
      GUIDE_Y = -1.955,
      FW = 2.5;
    const GA = (13 * PI) / 180,
      SN = Math.sin(GA),
      CS = Math.cos(GA);
    const NV = [CS, -SN],
      DV = [-SN, -CS],
      M0 = [-4.35, -1.1],
      GL = 10.8;
    const GF = 2.32,
      GFI = 1.82,
      GB = -1.82,
      GBO = -3.4;
    const P = (o, s) => [M0[0] + o * NV[0] + s * DV[0], M0[1] + o * NV[1] + s * DV[1]];
    const PY = (o, y) => P(o, (y - (M0[1] + o * NV[1])) / DV[1]);

    function trace(path, pts) {
      const n = pts.length;
      for (let i = 0; i < n; i++) {
        const x = pts[i][0],
          y = pts[i][1],
          r = pts[i][2] || 0;
        if (r > 0) {
          const a = pts[(i - 1 + n) % n],
            b = pts[(i + 1) % n];
          const ax = a[0] - x,
            ay = a[1] - y,
            la = Math.hypot(ax, ay),
            bx = b[0] - x,
            by = b[1] - y,
            lb = Math.hypot(bx, by);
          const rr = Math.min(r, la * 0.5, lb * 0.5);
          const x1 = x + (ax / la) * rr,
            y1 = y + (ay / la) * rr,
            x2 = x + (bx / lb) * rr,
            y2 = y + (by / lb) * rr;
          i ? path.lineTo(x1, y1) : path.moveTo(x1, y1);
          path.quadraticCurveTo(x, y, x2, y2);
        } else i ? path.lineTo(x, y) : path.moveTo(x, y);
      }
      path.closePath();
      return path;
    }
    const rshape = (p) => trace(new THREE.Shape(), p),
      rpath = (p) => trace(new THREE.Path(), p);
    const circ = (x, y, r) => {
      const h = new THREE.Path();
      h.absarc(x, y, r, 0, PI * 2, true);
      return h;
    };
    const fin = (g) => toCreasedNormals(g.index ? g.toNonIndexed() : g, 0.72);
    function ext(src, w, o = {}) {
      const b = o.b ?? 0.06,
        sh = Array.isArray(src) ? rshape(src) : src;
      if (o.holes) for (const h of o.holes) sh.holes.push(Array.isArray(h) ? rpath(h) : h);
      const depth = Math.max(0.004, w - 2 * b);
      const g = new THREE.ExtrudeGeometry(sh, {
        depth,
        bevelEnabled: b > 0,
        bevelThickness: b,
        bevelSize: b,
        bevelOffset: -b,
        bevelSegments: o.bs ?? 4,
        curveSegments: o.cs ?? 18,
      });
      g.translate(0, 0, -depth / 2);
      return fin(g);
    }
    function latheX(prof, segs = 64) {
      const g = new THREE.LatheGeometry(
        prof.map((p) => new THREE.Vector2(p[0], p[1])),
        segs,
      );
      g.rotateZ(-PI / 2);
      return fin(g);
    }
    function RB(w, h, d, r = 0.06, s = 3) {
      r = Math.min(r, Math.min(w, h, d) / 2 - 0.002);
      return new RoundedBoxGeometry(w, h, d, s, Math.max(r, 0.001));
    }
    const cylX = (r, l, s = 32) => new THREE.CylinderGeometry(r, r, l, s).rotateZ(PI / 2);
    const cylZ = (r, l, s = 32) => new THREE.CylinderGeometry(r, r, l, s).rotateX(PI / 2);
    const cylY = (r, l, s = 32) => new THREE.CylinderGeometry(r, r, l, s);
    class Helix extends THREE.Curve {
      constructor(rx, rz, len, turns, ph = 0) {
        super();
        this.rx = rx;
        this.rz = rz;
        this.len = len;
        this.turns = turns;
        this.ph = ph;
      }
      getPoint(t, o = new THREE.Vector3()) {
        const a = this.ph + t * this.turns * PI * 2;
        return o.set(t * this.len, Math.cos(a) * this.rx, Math.sin(a) * this.rz);
      }
    }
    class Coil extends THREE.Curve {
      constructor(rx, rz, len, turns, e = 0.07) {
        super();
        this.rx = rx;
        this.rz = rz;
        this.len = len;
        this.turns = turns;
        this.e = e;
        this.s1 = 1 / (1 - 2 * e + 0.6 * e);
        this.s0 = 0.3 * this.s1;
      }
      g(t) {
        const e = this.e,
          a = this.s0,
          b = this.s1;
        return t < e ? a * t : t < 1 - e ? a * e + b * (t - e) : a * e + b * (1 - 2 * e) + a * (t - 1 + e);
      }
      getPoint(t, o = new THREE.Vector3()) {
        const a = t * this.turns * PI * 2;
        return o.set(this.g(t) * this.len, Math.cos(a) * this.rx, Math.sin(a) * this.rz);
      }
    }
    const springGeo = (rx, rz, len, turns, wire, rs = 8) =>
      new THREE.TubeGeometry(new Coil(rx, rz, len, turns), Math.ceil(turns * 30), wire, rs, false);
    const EV = new Evaluator();
    EV.attributes = ['position', 'uv', 'normal'];
    EV.useGroups = false;
    function prepG(g) {
      g = g.index ? g.toNonIndexed() : g.clone();
      if (!g.attributes.uv)
        g.setAttribute(
          'uv',
          new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2),
        );
      for (const k of Object.keys(g.attributes))
        if (!['position', 'uv', 'normal'].includes(k)) g.deleteAttribute(k);
      g.clearGroups();
      return g;
    }
    function BR(g, pos = [0, 0, 0], rot = [0, 0, 0]) {
      const b = new Brush(prepG(g));
      b.position.set(...pos);
      b.rotation.set(...rot);
      b.updateMatrixWorld(true);
      return b;
    }
    function CSG(base, ops) {
      let r = base;
      for (const [op, b] of ops) {
        r = EV.evaluate(r, b, op);
        r.updateMatrixWorld(true);
      }
      const g = r.geometry;
      g.computeBoundingBox();
      g.computeBoundingSphere();
      return g;
    }
    const BOX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    function merged(list) {
      return mergeGeometries(
        list.map(([g, p, r]) => {
          g = g.index ? g.toNonIndexed() : g;
          const m = new THREE.Matrix4().compose(
            V(...p),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r || [0, 0, 0]))),
            V(1, 1, 1),
          );
          return g.applyMatrix4(m);
        }),
      );
    }

    /* Finish textures */
    function canvasTex(w, h, fn, srgb) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      fn(c.getContext('2d'), w, h);
      const t = new THREE.CanvasTexture(c);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    }
    // Model-space texture coordinates keep the checkering registered as panels move.
    function gripFinish() {
      const tex = canvasTex(1024, 1536, (x, w, h) => {
        x.fillStyle = '#777';
        x.fillRect(0, 0, w, h);
        const tile = document.createElement('canvas');
        tile.width = tile.height = 17;
        const ctx = tile.getContext('2d');
        for (let i = 0; i < 8; i++) {
          ctx.fillStyle = 'rgb(' + [1, 1, 1].map(() => 42 + i * 26) + ')';
          ctx.fillRect(i, i, 17 - 2 * i, 17 - 2 * i);
        }
        x.setTransform(128, 0, 0, -128, 1344, -96);
        const pattern = x.createPattern(tile, 'repeat');
        pattern.setTransform(new DOMMatrix().skewX(-8).scale(1 / 128));
        for (const outline of [
          'M-3.91 -3.12 Q-3.88 -2.95 -4.1 -2.95 L-4.81 -2.95 Q-5.01 -2.95 -5.02 -3.48 C-5.04 -4.36 -6.15 -4.37 -6.3 -3.63 Q-6.33 -3.36 -6.54 -3.4 L-7.61 -3.62 Q-7.84 -3.68 -7.75 -4.05 Q-7.56 -4.79 -7.89 -5.77 L-5.53 -8.43 Q-5.43 -8.54 -5.36 -8.39 L-4.9 -6.65 Q-5.85 -5.67 -4.51 -4.86 Z',
          'M-8.01 -6.31 Q-8.05 -6.17 -8.17 -6.48 L-9.55 -11.27 Q-9.63 -11.56 -9.32 -11.51 Q-7.92 -11.31 -6.38 -11.51 Q-6.17 -11.56 -6.13 -11.34 L-5.55 -8.98 Z',
        ]) {
          const path = new Path2D(outline);
          x.lineJoin = 'round';
          x.strokeStyle = '#252525';
          x.lineWidth = 0.135;
          x.stroke(path);
          x.strokeStyle = '#b7b7b7';
          x.lineWidth = 0.075;
          x.stroke(path);
          x.fillStyle = pattern;
          x.fill(path);
        }
        for (const [a, b, r] of [
          [-6.72, -7.43, 0.84],
          [-5.67, -3.51, 0.55],
          [-7.42, -10.24, 0.55],
        ]) {
          x.beginPath();
          x.arc(a, b, r, 0, 2 * PI);
          x.fillStyle = '#696969';
          x.fill();
          x.strokeStyle = '#252525';
          x.lineWidth = 0.06;
          x.stroke();
        }
      });
      tex.repeat.set(1 / 8, 1 / 12);
      tex.offset.set(10.5 / 8, 12.75 / 12);
      tex.anisotropy = 8;
      return tex;
    }
    const checker = gripFinish();
    let seed = 734;
    const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const grain = canvasTex(512, 512, (x, w, h) => {
      const im = x.createImageData(w, h);
      for (let j = 0; j < h; j++) {
        const line = 10 * noise();
        for (let i = 0; i < w; i++) {
          const v = 88 + noise() * 66 + line,
            k = (w * j + i) * 4;
          im.data[k] = im.data[k + 1] = im.data[k + 2] = v;
          im.data[k + 3] = 255;
        }
      }
      x.putImageData(im, 0, 0);
    });
    grain.repeat.set(0.215, 0.215);
    grain.anisotropy = 8;
    // A second, coarser scale of variation breaks up reflections along machined faces.
    const satin = canvasTex(512, 512, (ctx, w, h) => {
      const pixels = ctx.createImageData(w, h);
      for (let j = 0; j < h; j++) {
        const brush = noise() * 15;
        for (let i = 0; i < w; i++) {
          const k = (j * w + i) * 4,
            value = 162 + noise() * 58 + brush;
          pixels.data[k] = pixels.data[k + 1] = pixels.data[k + 2] = value;
          pixels.data[k + 3] = 255;
        }
      }
      ctx.putImageData(pixels, 0, 0);
    });
    satin.repeat.set(0.086, 0.14);
    satin.anisotropy = 8;
    const brassTex = canvasTex(
      512,
      256,
      (x, w, h) => {
        x.fillStyle = '#d9ab58';
        x.fillRect(0, 0, w, h);
        for (let i = 0; i < 70; i++) {
          const cx = noise() * w,
            cy = noise() * h,
            r = 6 + noise() * 34,
            g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
          const dk = noise() < 0.6;
          g.addColorStop(0, dk ? 'rgba(120,86,40,.28)' : 'rgba(245,214,140,.25)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          x.fillStyle = g;
          x.fillRect(cx - r, cy - r, r * 2, r * 2);
        }
        for (let i = 0; i < 120; i++) {
          x.fillStyle = `rgba(255,240,200,${noise() * 0.12})`;
          x.fillRect(0, noise() * h, w, 1);
        }
      },
      true,
    );
    const phys = (o) => new THREE.MeshPhysicalMaterial(o);
    const MAT = {
      slide: phys({
        color: 0x353437,
        metalness: 0.78,
        roughness: 0.443,
        roughnessMap: satin,
        clearcoat: 0.06,
        clearcoatRoughness: 0.48,
        bumpMap: grain,
        bumpScale: 0.17,
        userData: { wearAmt: 0.087, flutes: true },
      }),
      frame: phys({
        color: 0x2d2d30,
        metalness: 0.6,
        roughness: 0.6,
        roughnessMap: satin,
        bumpMap: grain,
        bumpScale: 0.22,
        userData: { wearAmt: 0.09 },
      }),
      barrel: phys({ color: 0x2d2d30, metalness: 0.88, roughness: 0.44 }),
      dark: phys({ color: 0x252527, metalness: 0.74, roughness: 0.4, clearcoat: 0.08, clearcoatRoughness: 0.34 }),
      hole: phys({ color: 0x060607, metalness: 0.98, roughness: 1 }),
      steel: phys({ color: 0xa9adb2, metalness: 1, roughness: 0.26, anisotropy: 0.6 }),
      spring: phys({ color: 0x7f8389, metalness: 1, roughness: 0.3, anisotropy: 0.4 }),
      dlc: phys({ color: 0x1e1e20, metalness: 0.77, roughness: 0.32, clearcoat: 0.1, clearcoatRoughness: 0.3 }),
      grip: phys({
        color: 0x323135,
        metalness: 0.18,
        roughness: 0.525,
        map: checker,
        bumpMap: checker,
        bumpScale: 2.8,
      }),
      brass: phys({ color: 0xffffff, map: brassTex, metalness: 1, roughness: 0.24 }),
      copper: phys({ color: 0xbd7046, metalness: 1, roughness: 0.3 }),
      primer: phys({ color: 0xbfc2c6, metalness: 1, roughness: 0.35 }),
      fiber: phys({ color: 0xff5815, emissive: 0xff4400, emissiveIntensity: 0.72, roughness: 0.25 }),
      polymer: phys({
        color: 0x262527,
        metalness: 0.11,
        roughness: 0.61,
        roughnessMap: satin,
        bumpMap: grain,
        bumpScale: 0.155,
      }),
    };

    /* Studio lighting */
    const view = $('view'),
      canvas = $('c');
    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false,
      powerPreference: 'high-performance',
    });
    const isTouch = matchMedia('(pointer:coarse)').matches;
    const quality = cl(devicePixelRatio, isTouch ? 1 : 1.45, 2);
    const pixelBudget = isTouch ? 1500000 : 4200000;
    const samples = Math.min(renderer.capabilities.maxSamples, isTouch ? 2 : 4);
    const qualityFor = (w, h) => Math.min(quality, Math.max(1, Math.sqrt(pixelBudget / (w * h))));
    renderer.setPixelRatio(qualityFor(view.clientWidth, view.clientHeight));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.965;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const scene = new THREE.Scene();
    let dirty = true;
    const invalidate = () => {
      dirty = true;
    };
    const pmrem = new THREE.PMREMGenerator(renderer);
    function studioEnv() {
      const s = new THREE.Scene();
      const dome = new THREE.SphereGeometry(60, 64, 32),
        dp = dome.attributes.position,
        col = [];
      for (let i = 0; i < dp.count; i++) {
        const y = dp.getY(i) / 60,
          c = 0.053 + 0.106 * Math.pow(cl((y + 1) / 2), 1.8);
        col.push(c, c, c * 1.03);
      }
      dome.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      s.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
      const strip = canvasTex(256, 128, (ctx, w, h) => {
        const ramp = ctx.createLinearGradient(0, 0, 0, h);
        for (const [offset, level] of [
          [0, 0],
          [0.14, 96],
          [0.54, 245],
          [0.82, 255],
          [1, 0],
        ])
          ramp.addColorStop(offset, 'rgb(' + [level, level, level] + ')');
        ctx.fillStyle = ramp;
        ctx.fillRect(0, 0, w, h);
      });
      const box = (w, h, I, x, y, z, tint = [1, 1, 1]) => {
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(w, h),
          new THREE.MeshBasicMaterial({
            map: strip,
            color: new THREE.Color(I * tint[0], I * tint[1], I * tint[2]),
            side: THREE.DoubleSide,
          }),
        );
        m.position.set(x, y, z);
        m.lookAt(0, 0, 0);
        s.add(m);
      };
      // Long strips trace the crown and barrel. The lower cards keep edges
      // legible when the viewer rotates beneath the model.
      for (const side of [-1, 1]) {
        box(95, 34, 8.5, -4, 38, side * 30);
        box(10, 32, 3.4, -37, 3, side * 30);
        box(11, 40, 3.5, 38, 9, side * 28);
        box(78, 8, 1.76, 2, -19, side * 44);
      }
      box(20, 34, 1.94, -19, 5, -43);
      box(19, 34, 2.1, 23, 8, 43);
      box(48, 14, 2.73, -45, 9, 0);
      box(38, 29, 2.12, 44, -3, -2);
      box(70, 24, 1.06, 1, -46, 4);
      const t = pmrem.fromScene(s, 0.01, 0.1, 200).texture;
      strip.dispose();
      s.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      pmrem.dispose();
      return t;
    }
    scene.environment = studioEnv();
    scene.environmentIntensity = 1.21;
    const camera = new THREE.PerspectiveCamera(21, 1, 0.5, 700);
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 4;
    controls.maxDistance = 420;
    controls.rotateSpeed = 0.8;
    controls.zoomSpeed = 0.9;
    controls.autoRotateSpeed = 0.9;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x6e6966, 0.135));
    const key = new THREE.DirectionalLight(0xfffcfa, 1.11);
    key.position.set(9, 18, -26);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 1, far: 100 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.03;
    key.shadow.radius = 3;
    key.target.position.set(0, -6, 0);
    scene.add(key, key.target);
    const fill = new THREE.DirectionalLight(0xfffaf6, 0.84);
    fill.position.set(24, 8, 26);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xf2f5ff, 1.12);
    rim.position.set(-28, 14, 26);
    const bounce = new THREE.DirectionalLight(0xfffaf6, 0.45);
    bounce.position.set(-6, -32, -4);
    scene.add(rim, bounce);
    /* Part registry */
    // Two soft shadow lobes, drawn only from above the studio floor.
    const ground = new THREE.Group();
    scene.add(ground);
    const penumbra = canvasTex(256, 256, (ctx) => {
      const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 126);
      for (const [at, a] of [
        [0, 1],
        [0.24, 0.78],
        [0.6, 0.24],
        [1, 0],
      ])
        grad.addColorStop(at, 'rgba(0,0,0,' + a + ')');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
    });
    function softShadow(w, h, x, opacity) {
      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h).rotateX(-PI / 2),
        new THREE.MeshBasicMaterial({
          map: penumbra,
          opacity,
          transparent: true,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      shadow.position.x = x;
      ground.add(shadow);
      return shadow;
    }
    const shPlane = softShadow(8.8, 5.35, -6.65, 0.6);
    softShadow(24, 8.3, -1.45, 0.142);
    const root = new THREE.Group();
    scene.add(root);
    const frameRig = new THREE.Group(),
      slideRig = new THREE.Group(),
      barrelRig = new THREE.Group(),
      recoilRig = new THREE.Group(),
      magRig = new THREE.Group(),
      fx = new THREE.Group();
    root.add(frameRig, slideRig, barrelRig, recoilRig, magRig, fx);
    magRig.position.set(M0[0], M0[1], 0);
    magRig.rotation.z = -GA;
    const parts = [],
      byId = {},
      pickables = [];
    function addG(p, name, mat) {
      const b = p.userData.base;
      return add(p, GLB[name], mat, [-b.x, -b.y, -b.z]);
    }
    function repivot(p, px, py) {
      for (const c of p.children) {
        c.position.x -= px;
        c.position.y -= py;
      }
      p.userData.base.x += px;
      p.userData.base.y += py;
      p.position.copy(p.userData.base);
    }
    function coilMesh(p, rx, rz, len, turns, wire, mat, pos = [0, 0, 0], rot = [0, 0, 0], rs = 8) {
      const cv = new Coil(rx, rz, len, turns),
        T = Math.ceil(turns * 32),
        g = new THREE.TubeGeometry(cv, T, wire, rs, false);
      const A = g.attributes.position,
        base = Float32Array.from(A.array),
        cx = new Float32Array(T + 1);
      for (let j = 0; j <= T; j++) cx[j] = cv.getPointAt(j / T).x;
      const m = add(p, g, mat, pos, rot);
      let last = len;
      m.userData.setLen = (L) => {
        if (Math.abs(L - last) < 1e-4) return;
        last = L;
        const k = L / len - 1,
          a = A.array;
        for (let j = 0; j <= T; j++) {
          const d = cx[j] * k;
          for (let r = 0; r <= rs; r++) a[(j * (rs + 1) + r) * 3] = base[(j * (rs + 1) + r) * 3] + d;
        }
        A.needsUpdate = true;
        g.computeBoundingSphere();
      };
      return m;
    }
    function part(id, info, parent, base = [0, 0, 0], o = {}) {
      const g = new THREE.Group();
      g.name = id;
      g.position.set(...base);
      g.userData = Object.assign(
        {
          id,
          info,
          base: V(...base),
          full: V(...(o.full || [0, 0, 0])),
          shell: 0,
          label: 0,
          kind: 'int',
          side: 0,
        },
        o,
        { full: V(...(o.full || [0, 0, 0])) },
      );
      parent.add(g);
      parts.push(g);
      byId[id] = g;
      return g;
    }
    function addWear(mt) {
      const U = { value: mt.userData.wearAmt };
      mt.userData.wearU = U;
      mt.onBeforeCompile = (sh) => {
        sh.uniforms.uWear = U;
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vWP, vLocalNormal;')
          .replace(
            '#include <worldpos_vertex>',
            '#include <worldpos_vertex>\nvWP=transformed;vLocalNormal=normal;',
          );
        sh.fragmentShader = sh.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
varying vec3 vWP, vLocalNormal;uniform float uWear;
float wh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float wn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(wh(i),wh(i+vec3(1,0,0)),f.x),mix(wh(i+vec3(0,1,0)),wh(i+vec3(1,1,0)),f.x),f.y),mix(mix(wh(i+vec3(0,0,1)),wh(i+vec3(1,0,1)),f.x),mix(wh(i+vec3(0,1,1)),wh(i+vec3(1,1,1)),f.x),f.y),f.z);}`,
          )
          // Project the brushed finish onto all three axes. Sampling in
          // local space keeps the grain fixed to each moving component.
          .replace(
            '#include <roughnessmap_fragment>',
            `
            vec3 weights = pow(abs(vLocalNormal),vec3(6.));
            weights /= max(dot(weights,vec3(1.)),1e-6);
            vec3 uvR = vWP * .086;
            vec3 gloss = vec3(texture2D(roughnessMap,uvR.zy).g,
              texture2D(roughnessMap,uvR.xz).g,texture2D(roughnessMap,uvR.xy).g);
            float roughnessFactor=roughness * dot(gloss,weights);
          `,
          )
          .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nvec3 wearN=normal;')
          .replace(
            '#include <normal_fragment_maps>',
            `vec3 uvB = vWP * .215;
            vec3 grains = vec3(texture2D(bumpMap,uvB.zy).r,
             texture2D(bumpMap,uvB.xz).r, texture2D(bumpMap,uvB.xy).r);
            float flake = dot(weights,grains);
            normal = perturbNormalArb( -vViewPosition, normal,
              .022*bumpScale*vec2(dFdx(flake),dFdy(flake)),faceDirection );
            diffuseColor.rgb *= .843 + .31*flake;
{float curv=length(fwidth(wearN))/max(length(fwidth(vWP)),1e-4);
 float n=wn(vWP*3.5)*.7+wn(vWP*11.)*.3;
 float w=smoothstep(4.5,9.,curv)*(1.-smoothstep(13.,20.,curv))*smoothstep(.45,.8,n)*uWear;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.31,.33),w);roughnessFactor=mix(roughnessFactor,.24,w);metalnessFactor=mix(metalnessFactor,1.,w);}`,
          );
        // The flutes are finer than the screen-space occlusion kernel.
        // Shade their valleys in object space to prevent sparkle during orbit.
        if (mt.userData.flutes)
          sh.fragmentShader = sh.fragmentShader.replace(
            '#include <opaque_fragment>',
            `float band = min(abs(vWP.x+4.314),abs(vWP.x-4.8));
           if (band<1.88 && abs(vWP.y+.948)<.569 && abs(vWP.z)>1.33){
             float valley = 1.-smoothstep(1.36,1.424,abs(vWP.z));
             outgoingLight *= 1.-.93*valley;
             outgoingLight /= 1.+outgoingLight*valley*4.;
           }
           #include <opaque_fragment>`,
          );
      };
      mt.customProgramCacheKey = () => (mt.userData.flutes ? 'wear-slide' : 'wear-v1');
    }
    function add(p, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0]) {
      const m = new THREE.Mesh(geo, mat.clone());
      if (m.material.userData.wearAmt) addWear(m.material);
      m.position.set(...pos);
      m.rotation.set(...rot);
      m.castShadow = m.receiveShadow = true;
      m.userData.part = p;
      m.userData.o = { c: m.material.color.clone(), m: m.material.metalness, r: m.material.roughness };
      p.add(m);
      pickables.push(m);
      return m;
    }

    function circShape(r) {
      const shape = new THREE.Shape();
      shape.absarc(0, 0, r, 0, PI * 2, false);
      return shape;
    }
    function polygon(r, n) {
      return Array.from({ length: n }, (_, i) => [r * Math.cos((i * 2 * PI) / n), r * Math.sin((i * 2 * PI) / n)]);
    }
    function engraving(p, sd, lines, x, y, w, h, z) {
      const mask = canvasTex(1536, 256, (ctx, width, height) => {
        ctx.fillStyle = 'black';
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = 'white';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '600 ' + (lines.length === 1 ? 207 : 111) + 'px Arial, sans-serif';
        lines.forEach((line, i) => ctx.fillText(line, width / 2, (height * (i + 0.5)) / lines.length, width - 24));
      });
      mask.anisotropy = 8;
      const m = phys({
        color: 0x0c0b0d,
        roughness: 0.89,
        metalness: 0.96,
        alphaMap: mask,
        alphaTest: 0.23,
        alphaToCoverage: samples > 0,
        bumpMap: mask,
        bumpScale: -0.008,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const mark = add(p, new THREE.PlaneGeometry(w, h), m, [x, y, z * sd], [0, sd < 0 ? PI : 0, 0]);
      mark.castShadow = false;
      mark.userData.print = true;
    }
    function emblem(p, sd, [x, y, z], scale = 1) {
      const strokes = [];
      for (const n of [-1, 0, 1]) {
        const h = n ? 0.43 : 0.61;
        strokes.push(
          [new THREE.TorusGeometry(0.216, 0.031, 8, 36), [n * 0.325, n ? -0.07 : -0.35, 0]],
          [RB(0.059, h + 0.42, 0.056, 0.016, 1), [n * 0.325, (h - 0.42) / 2, 0]],
          [
            ext(
              [
                [-0.115, 0],
                [0, 0.19],
                [0.115, 0],
              ],
              0.057,
              { b: 0.01 },
            ),
            [n * 0.325, h - 0.09, 0],
          ],
        );
      }
      add(p, merged(strokes), phys({ color: 0x242326, roughness: 0.44, metalness: 0.36 }), [
        x,
        y,
        z + 0.04 * sd * scale,
      ]).scale.setScalar(scale);
    }

    /* Slide */
    {
      const p = part('slide', 'slide', slideRig, [0, 0, 0], {
        shell: 1,
        label: 1,
        kind: 'ext',
        anchor: [-7.4, SH - 0.25, -1.3],
        full: [0, 1.2, 0],
      });
      if (GG('slide')) addG(p, 'slide', MAT.slide);
      else {
        const sideP = [
          [S_REAR, SB, 0.1],
          [9.2, SB, 0.16],
          [9.2, -2.55, 0.22],
          [S_FRONT, -2.55, 0.55],
          [S_FRONT, SH, 0.42],
          [8.55, SH, 0.3],
          [7.35, 0.3, 1.35],
          [BF, 0.3],
          [BF, SH, 0.1],
          [S_REAR + 0.08, SH, 0.6],
          [S_REAR, SH - 0.55, 0.25],
        ];
        const side = BR(ext(sideP, SW + 0.6, { b: 0, cs: 30 }));

        const xs = rshape([
          [-SW / 2, -2.8, 0.14],
          [SW / 2, -2.8, 0.14],
          [SW / 2, SH - 0.5, 0.45],
          [SW / 2 - 0.24, SH, 0.45],
          [-SW / 2 + 0.24, SH, 0.45],
          [-SW / 2, SH - 0.5, 0.45],
        ]);
        const xg = ext(xs, 24, { b: 0, cs: 20 });
        xg.rotateY(PI / 2);
        const ops = [[INTERSECTION, BR(xg)]];
        const pl = rshape([
          [S_REAR - 0.01, -SW / 2, 0.35],
          [S_FRONT, -SW / 2, 0.5],
          [S_FRONT, SW / 2, 0.5],
          [S_REAR - 0.01, SW / 2, 0.35],
        ]);
        const plg = ext(pl, 8, { b: 0, cs: 16 });
        plg.rotateX(PI / 2);
        ops.push([INTERSECTION, BR(plg, [0, -0.5, 0])]);
        ops.push([SUBTRACTION, BR(cylX(0.77, 10.3, 64), [BF - 0.06 + 5.15, 0, 0])]);
        ops.push([SUBTRACTION, BR(cylX(0.655, 3, 64), [S_FRONT, 0, 0])]);
        const ux0 = S_REAR + 1.25,
          ux1 = 9.15;
        ops.push([SUBTRACTION, BR(BOX(ux1 - ux0, 1.35, 2.15), [(ux0 + ux1) / 2, SB - 0.6 + 0.675, 0])]);
        ops.push([SUBTRACTION, BR(cylX(0.43, 1.0, 40), [9.55, GUIDE_Y, 0])]);
        ops.push([SUBTRACTION, BR(cylX(0.31, 1.6, 40), [S_FRONT, GUIDE_Y, 0])]);
        const ej = ext(
          [
            [BF - 0.04, -0.12],
            [1.2, -0.12, 0.5],
            [2.05, 0.32, 0.4],
            [2.05, 3],
            [BF - 0.04, 3],
          ],
          1.3,
          { b: 0 },
        );
        ops.push([SUBTRACTION, BR(ej, [0, 0, SW / 2])]);
        const gr = [];
        for (let i = 0; i < 10; i++)
          for (const z of [-1, 1])
            gr.push([BOX(0.09, 2.5, 0.26), [S_REAR + 0.55 + i * 0.25, 0.4, (z * SW) / 2], [0, 0, -0.16]]);
        for (let i = 0; i < 7; i++)
          for (const z of [-1, 1])
            gr.push([BOX(0.09, 2.5, 0.26), [8.0 + i * 0.22, 0.5, (z * SW) / 2], [0, 0, -0.16]]);
        ops.push([SUBTRACTION, BR(merged(gr))]);
        ops.push([SUBTRACTION, BR(BOX(3.0, 0.5, 2.06), [-5.9, SH + 0.25 - 0.12, 0])]);
        ops.push([SUBTRACTION, BR(BOX(0.86, 0.5, 3.6), [-8.2, SH + 0.25 - 0.14, 0])]);
        ops.push([SUBTRACTION, BR(BOX(0.8, 0.5, 3.6), [9.35, SH + 0.25 - 0.12, 0])]);
        ops.push([SUBTRACTION, BR(cylX(0.21, 0.7, 32), [S_REAR, 0, 0])]);
        ops.push([SUBTRACTION, BR(BOX(3.25, 0.52, 0.3), [-3.15, 0.29, SW / 2])]);
        ops.push([SUBTRACTION, BR(BOX(1.8, 0.6, 0.42), [1.95, -0.85, -1.39])]);
        add(p, CSG(side, ops), MAT.slide);
      }
      // The detailed mesh already includes the rounded front bridge.
      if (!GG('slide'))
        add(
          p,
          latheX(
            [
              [0.31, 0],
              [0.77, 0],
              [0.797, 0.1],
              [0.797, 1.42],
              [0.75, 1.49],
              [0.31, 1.49],
              [0.31, 0],
            ],
            56,
          ),
          MAT.dark,
          [8.63, GUIDE_Y, 0],
        );
      const plug = latheX(
        [
          [0, 0],
          [0.375, 0],
          [0.375, 0.215],
          [0.356, 0.24],
          [0.308, 0.238],
          [0.275, 0.212],
          [0.22, 0.19],
          [0.1, 0.17],
          [0, 0.165],
        ],
        64,
      );
      add(p, plug, MAT.dark, [9.976, GUIDE_Y, 0]);
      add(p, new THREE.TorusGeometry(0.721, 0.016, 10, 96).rotateY(PI / 2), MAT.dlc, [S_FRONT, 0, 0]);
      const fs = part('frontSight', 'frontSight', slideRig, [0, 0, 0], {
        label: 1,
        kind: 'ext',
        full: [0, 1.6, 0],
      });
      add(fs, RB(0.78, 0.18, 0.9, 0.04), MAT.dark, [9.35, SH - 0.04, 0]);
      for (const x of [9.04, 9.66])
        add(
          fs,
          ext(
            [
              [x - 0.1, 0],
              [x + 0.1, 0],
              [x + 0.07, 0.386, 0.04],
              [x - 0.08, 0.386, 0.03],
            ],
            0.3,
            { b: 0.025 },
          ),
          MAT.dark,
          [0, SH, 0],
        );
      add(fs, cylX(0.073, 0.85, 32), MAT.fiber, [9.35, SH + 0.235, 0]);
      for (const x of [8.924, 9.776]) add(fs, cylX(0.096, 0.026, 36), MAT.fiber, [x, SH + 0.235, 0]);
      const rs = part('rearSight', 'rearSight', slideRig, [0, 0, 0], { label: 1, kind: 'ext', full: [0, 1.6, 0] });
      add(rs, RB(0.835, 0.24, 1.59, 0.038), MAT.dark, [-7.13, SH - 0.04, 0]);
      for (const z of [-1, 1]) {
        add(
          rs,
          ext(
            [
              [-7.58, 0],
              [-6.75, 0],
              [-6.89, 0.56, 0.07],
              [-7.53, 0.56, 0.05],
            ],
            0.6,
            { b: 0.03 },
          ),
          MAT.dark,
          [0, SH, z * 0.485],
        );
        const lines = [];
        for (let j = 0; j < 7; j++)
          lines.push([BOX(0.02, 0.019, 0.55), [-7.578 + j * 0.005, SH + 0.12 + j * 0.06, z * 0.485]]);
        add(rs, merged(lines), MAT.hole);
      }
      // Bevel the outer edges and narrow the sight blades toward the top.
      for (const blade of rs.children.slice(1)) {
        const pos = blade.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const height = cl((pos.getY(i) + blade.position.y - SH) / 0.56);
          const z = pos.getZ(i) + blade.position.z;
          const taper = Math.sign(z) * Math.max(0, Math.abs(z) - 0.2) * height * 0.21;
          pos.setZ(i, pos.getZ(i) - taper);
        }
        blade.geometry = fin(blade.geometry);
      }
      const op = part('opticPlate', 'opticPlate', slideRig, [0, 0, 0], {
        label: 1,
        kind: 'ext',
        full: [0, 1.05, 0],
      });
      // Inset dark cover panels and a narrow center section follow the crown.
      const crown = (z) => SH - 1.26 + Math.sqrt(1.26 ** 2 - z ** 2);
      const profile = [
        [-0.661, SH - 0.249, 0.016],
        [0.661, SH - 0.249, 0.016],
      ];
      for (let k = 20; k >= -20; k--) {
        const z = k * 0.033;
        profile.push([z, crown(z) + 0.009, Math.abs(k) === 20 ? 0.016 : 0]);
      }
      for (const [x, length] of [
        [-5.36, 1.421],
        [-4.284, 0.672],
        [-3.032, 1.79],
      ]) {
        const cap = ext(profile, length, { b: 0.014 }).rotateY(-PI / 2);
        add(op, cap, MAT.dark, [x, 0, 0]);
      }
      add(op, cylY(0.148, 0.031, 40), MAT.hole, [-4.284, SH + 0.001, 0]);
      add(op, cylY(0.118, 0.041, 40), MAT.dlc, [-4.284, SH + 0.008, 0]);
      for (const x of [-5.214, -3.352]) {
        add(op, cylY(0.301, 0.031, 64), MAT.hole, [x, SH, 0]);
        add(op, new THREE.TorusGeometry(0.289, 0.014, 8, 60).rotateX(PI / 2), MAT.dark, [x, SH + 0.012, 0]);
        const socket = ext(circShape(0.242), 0.062, { holes: [polygon(0.106, 6)], b: 0.012 }).rotateX(-PI / 2);
        add(op, socket, MAT.dlc, [x, SH + 0.011, 0]);
        add(op, cylY(0.107, 0.015, 6), MAT.hole, [x, SH + 0.012, 0]);
      }
      for (const sd of [-1, 1]) {
        const slope = -sd * 0.49;
        add(p, new THREE.TorusGeometry(0.128, 0.014, 8, 40), MAT.dlc, [-6.42, 0.368, sd * 1.112], [slope, 0, 0]);
        add(p, cylZ(0.155, 0.046, 48), MAT.dark, [-6.42, 0.358, sd * 1.095], [slope, 0, 0]);
        add(p, cylZ(0.089, 0.019, 32), MAT.hole, [-6.42, 0.372, sd * 1.117], [slope, 0, 0]);
        add(
          p,
          cylZ(0.124, 0.021, 48),
          phys({ color: 0x9c0c07, metalness: 0.14, roughness: 0.26, clearcoat: 0.3 }),
          [-7.07, -1.175, sd * 1.388],
        );
        add(p, new THREE.TorusGeometry(0.129, 0.012, 8, 40), MAT.dlc, [-7.07, -1.175, sd * 1.41]);
      }
      engraving(
        p,
        -1,
        ['BERETTA U.S.A. CORP. - GALLATIN, TN', 'MADE IN USA - 9mm PARA - PATENTED'],
        0.67,
        -0.95,
        4.39,
        0.716,
        1.428,
      );
      add(p, new THREE.TorusGeometry(0.323, 0.019, 8, 48), MAT.dlc, [-1.96, -0.931, -1.429]);
      emblem(p, -1, [-1.96, -0.931, -1.427], 0.416);
      const ex = part('extractor', 'extractor', slideRig, [0, 0, 0], {
        label: 1,
        kind: 'ext',
        side: 1,
        full: [0, 0, 2.8],
      });
      add(
        ex,
        ext(
          [
            [-4.87, 0.1, 0.15],
            [-1.75, 0.06, 0.06],
            [-1.55, 0.24, 0.05],
            [-1.66, 0.52, 0.06],
            [-4.87, 0.48, 0.18],
          ],
          0.15,
          { b: 0.04 },
        ),
        MAT.dark,
        [0, -0.182, 1.184],
      );
      const fp = part('firingPin', 'firingPin', slideRig, [0, 0, 0], { label: 1, full: [-8.2, 0, 0] });
      add(
        fp,
        latheX(
          [
            [0, 0],
            [0.19, 0],
            [0.19, 0.35],
            [0.12, 0.45],
            [0.12, 6.7],
            [0.06, 7.15],
            [0, 7.3],
          ],
          32,
        ),
        MAT.dark,
        [S_REAR - 0.03, 0, 0],
      );
      const fsp = part('firingPinSpring', 'firingPinSpring', slideRig, [0, 0, 0], { full: [-5.6, -1.2, 0] });
      add(fsp, springGeo(0.17, 0.17, 2.6, 10, 0.025, 6), MAT.spring, [S_REAR + 0.55, 0, 0]);
      const fb = part('firingPinBlock', 'firingPinBlock', slideRig, [0, 0, 0], { label: 1, full: [0, 2.4, 0] });
      add(fb, cylY(0.17, 1.9, 24), MAT.dark, [-3.85, SH - 1.22, 0]);
    }
    /* Barrel */
    {
      const p = part('barrel', 'barrel', barrelRig, [0, 0, 0], {
        label: 1,
        kind: 'ext',
        semi: 1,
        anchor: [4.6, 0.55, 0],
      });
      if (GG('barrel')) addG(p, 'barrel', MAT.barrel);
      else {
        add(
          p,
          latheX(
            [
              [0.5, 0],
              [0.74, 0],
              [0.74, 2.55],
              [0.63, 2.85],
              [0.63, 11.72],
              [0.58, 11.9],
              [0.45, 11.9],
              [0.45, 2.05],
              [0.5, 1.95],
              [0.5, 0],
            ],
            72,
          ),
          MAT.barrel,
          [BF, 0, 0],
        );
        add(p, RB(2.3, 0.36, 1.12, 0.1), MAT.barrel, [BF + 1.15, 0.62, 0]);
        add(p, RB(2.2, 0.55, 0.95, 0.12), MAT.barrel, [BF + 1.3, -0.72, 0]);
      }
      const rif = [];
      for (let i = 0; i < 6; i++) {
        const g = new THREE.TubeGeometry(new Helix(0.44, 0.44, 9.75, 0.39, (i * PI) / 3), 60, 0.035, 5, false);
        rif.push([g, [BF + 2.1, 0, 0]]);
      }
      const boreMat = phys({ color: 0x040404, roughness: 1, metalness: 1, envMapIntensity: 0 });
      add(p, merged(rif), boreMat).userData.lining = true;
      const lining = add(
        p,
        latheX(
          [
            [0.439, 0],
            [0.44, 9.86],
          ],
          72,
        ),
        boreMat,
        [BF + 2.08, 0, 0],
      );
      lining.material.side = THREE.DoubleSide;
      lining.userData.lining = true;
      // A fine polished edge around the darker recessed face.
      add(
        p,
        new THREE.TorusGeometry(0.637, 0.028, 14, 112).rotateY(PI / 2),
        phys({ color: 0x787678, metalness: 0.86, roughness: 0.36 }),
        [10.442, 0, 0],
      );
      const inset = add(
        p,
        latheX(
          [
            [0.442, 0],
            [0.598, 0],
            [0.59, 0.023],
            [0.565, 0.033],
            [0.453, 0.033],
            [0.442, 0.016],
            [0.442, 0],
          ],
          96,
        ),
        MAT.dlc,
        [10.373, 0, 0],
      );
      inset.userData.lining = true;
      const lb = part('lockingBlock', 'lockingBlock', barrelRig, [0.8, -0.78, 0], {
        label: 1,
        full: [0, -1.7, 0],
      });
      add(lb, RB(2.0, 0.42, 1.0, 0.1), MAT.steel, [-1.05, -0.04, 0]);
      for (const s of [-1, 1]) add(lb, RB(0.75, 0.5, 0.5, 0.12), MAT.dark, [-1.45, 0.075, s * 1.0]);
      const pl = part('lockingPlunger', 'lockingPlunger', barrelRig, [0, 0, 0], { full: [2.4, -2.1, 0] });
      add(pl, cylX(0.1, 0.6, 16), MAT.steel, [0.95, -0.84, 0]);
    }
    /* Cartridge */
    const RL = 2.97,
      RO = -1.485;
    const caseG = latheX(
      [
        [0, 0],
        [0.497, 0],
        [0.497, 0.1],
        [0.44, 0.12],
        [0.43, 0.2],
        [0.492, 0.25],
        [0.482, 1.91],
        [0, 1.91],
      ],
      40,
    );
    caseG.translate(RO, 0, 0);
    const bulPts = [
      [0, 1.74],
      [0.452, 1.74],
      [0.452, 2.24],
    ];
    for (let i = 1; i <= 10; i++) {
      const a = ((i / 10) * PI) / 2;
      bulPts.push([0.08 + 0.372 * Math.cos(a), 2.24 + 0.7 * Math.sin(a)]);
    }
    bulPts.push([0, 2.95]);
    const bulG = latheX(bulPts, 40);
    bulG.translate(RO, 0, 0);
    const primG = cylX(0.22, 0.03, 24);
    primG.translate(RO - 0.005, 0, 0);
    function addRound(p, pos = [0, 0, 0], rot = [0, 0, 0], bullet = true) {
      const g = new THREE.Group();
      g.position.set(...pos);
      g.rotation.set(...rot);
      p.add(g);
      const a = add(g, caseG, MAT.brass),
        b = add(g, primG, MAT.primer);
      a.userData.part = b.userData.part = p;
      let c = null;
      if (bullet) {
        c = add(g, bulG, MAT.copper);
        c.userData.part = p;
      }
      return { g, caseM: a, primM: b, bulM: c };
    }
    const CH_X = BF + 1.485;
    const chamber = part('chamberRound', 'chamberRound', barrelRig, [0, 0, 0], { label: 1, full: [-4.6, 0, 0] });
    const chR = addRound(chamber, [CH_X, 0, 0]);
    /* Recoil assembly */
    const SPR_L = 8.25;
    {
      const g = part('guideRod', 'guideRod', recoilRig, [0, 0, 0], { label: 1 });
      add(
        g,
        latheX(
          [
            [0, 0],
            [0.36, 0],
            [0.36, 0.25],
            [0.17, 0.32],
            [0.17, 8.75],
            [0.12, 8.81],
            [0, 8.81],
          ],
          32,
        ),
        MAT.dark,
        [1.2, GUIDE_Y, 0],
      );
      const s = part('recoilSpring', 'recoilSpring', recoilRig, [1.45, GUIDE_Y, 0], {
        label: 1,
        full: [0, 1.15, 0],
      });
      s.userData.coil = coilMesh(s, 0.3, 0.3, SPR_L, 19, 0.055, MAT.spring);
    }
    /* Frame and grips */
    {
      const p = part('frame', 'frame', frameRig, [0, 0, 0], {
        shell: 1,
        label: 1,
        kind: 'ext',
        anchor: [6.6, -1.8, -1.25],
      });
      const m = MAT.frame;
      if (GG('frame')) addG(p, 'frame', m);
      else {
        const front = [
          [9.25, TOPF, 0.06],
          [9.25, -2.6, 0.3],
          [...PY(GF, -2.6), 0.35],
          [...P(GF, GL), 0.45],
          [...P(GFI, GL), 0.12],
          [...PY(GFI, TOPF)],
        ];
        const bt = PY(GBO, -2.95);
        const back = [
          [...PY(GB, TOPF)],
          [...P(GB, GL), 0.12],
          [...P(GBO, GL), 0.5],
          [...bt, 0.9],
          [-9.55, -2.8, 0.4],
          [-10.25, -2.42, 0.3],
          [-10.2, -2.05, 0.25],
          [-9.55, -1.72, 0.3],
          [-9.05, -1.3, 0.15],
          [-8.85, TOPF, 0.05],
        ];
        add(p, ext(front, FW, { b: 0.24, bs: 5, cs: 24 }), m);
        add(p, ext(back, FW, { b: 0.24, bs: 5, cs: 24 }), m);
        for (const [x0, x1] of [
          [0.2, 8.9],
          [-7.6, -5.6],
        ])
          for (const z of [-1, 1]) add(p, RB(x1 - x0, 0.42, 0.22, 0.05), m, [(x0 + x1) / 2, TOPF + 0.2, z * 0.92]);
        const wall = [[...PY(GFI, TOPF)], [...P(GFI, 2.4)], [...P(GB, 2.4)], [...PY(GB, TOPF)]];
        for (const s of [-1, 1]) add(p, ext(wall, 0.25, { b: 0.05 }), m, [0, 0, s * (FW / 2 - 0.125)]);
        const ring = rshape([
          [...P(GF - 0.05, 0.9)],
          [...P(GF - 0.05, GL), 0.4],
          [...P(GBO + 0.05, GL), 0.45],
          [...P(GBO + 0.05, 1.6)],
        ]);
        ring.holes.push(
          rpath([
            [...P(GFI - 0.12, 2.3), 0.35],
            [...P(GB + 0.12, 2.3), 0.35],
            [...P(GB + 0.12, GL - 0.6), 0.35],
            [...P(GFI - 0.12, GL - 0.6), 0.35],
          ]),
        );
        for (const s of [-1, 1]) add(p, ext(ring, 0.22, { b: 0.05 }), m, [0, 0, s * (FW / 2 - 0.11)]);
      }
      const tg = part('triggerGuard', 'triggerGuard', frameRig, [0, 0, 0], { shell: 1, label: 1, kind: 'ext' });
      if (GG('triggerGuard')) addG(tg, 'triggerGuard', m);
      else {
        add(
          tg,
          ext(
            [
              [5.0, -2.2, 0.1],
              [5.28, -4.55, 0.6],
              [4.65, -5.12, 0.35],
              [-0.4, -5.1, 1.1],
              [-1.9, -3.95, 0.7],
              [-1.62, -2.2, 0.1],
            ],
            1.02,
            {
              b: 0.2,
              bs: 6,
              cs: 28,
              holes: [
                [
                  [4.42, -2.62, 0.08],
                  [4.66, -4.32, 0.45],
                  [4.18, -4.56, 0.25],
                  [-0.3, -4.55, 0.9],
                  [-1.1, -3.7, 0.5],
                  [-0.9, -2.62, 0.05],
                ],
              ],
            },
          ),
          m,
        );
      }
      const rl = part('rail', 'rail', frameRig, [0, 0, 0], { label: 1, kind: 'ext' });
      add(rl, RB(4.43, 0.118, 1.68, 0.04), m, [6.357, -2.994, 0]);
      const teeth = [];
      for (const [x, width] of [
        [4.823, 1.321],
        [6.176, 0.569],
        [7.202, 0.568],
        [8.265, 0.603],
      ]) {
        const tooth = ext(
          [
            [-0.944, 0.104],
            [0.944, 0.104],
            [1.028, 0.019, 0.028],
            [0.853, -0.141, 0.032],
            [-0.853, -0.141, 0.032],
            [-1.028, 0.019, 0.028],
          ],
          width,
          { b: 0.022 },
        );
        teeth.push([tooth, [x, -3.069, 0], [0, PI / 2, 0]]);
      }
      add(rl, merged(teeth), m);
      engraving(p, -1, ['TYPE 92Xi'], 5.62, -1.979, 1.876, 0.365, 1.077);
      engraving(
        p,
        1,
        ['WARNING: READ MANUAL BEFORE USE. RETRACT', 'SLIDE TO SEE IF LOADED. FIRES WITHOUT MAGAZINE.'],
        6.17,
        -2.032,
        4.42,
        0.568,
        1.077,
      );
      const gp = [
        [...P(GF - 0.34, 2.75), 0.55],
        [...P(GF - 0.34, GL - 0.4), 0.6],
        [...P(GBO + 0.38, GL - 0.4), 0.7],
        [...P(GBO + 0.38, 2.5), 0.9],
        [...P(-1.2, 1.85), 1.1],
      ];
      const gc = P((GF + GBO) / 2, 6),
        gh = (GF - GBO) / 2;
      const gripGeo = (sd) => {
        const g = ext(gp, 0.42, { b: 0.18, bs: 6, cs: 28 }),
          ps = g.attributes.position;
        for (let i = 0; i < ps.count; i++) {
          const x = ps.getX(i),
            y = ps.getY(i),
            z = ps.getZ(i);
          if (z * sd <= 0) continue;
          const u = ((x - gc[0]) * NV[0] + (y - gc[1]) * NV[1]) / gh;
          ps.setZ(i, z + sd * 0.24 * Math.max(0, 1 - u * u) * ((z * sd) / 0.21));
        }
        ps.needsUpdate = true;
        return toCreasedNormals(g, 0.7);
      };
      const gl = part('gripL', 'grip', frameRig, [0, 0, -(FW / 2 + 0.21)], {
        shell: 1,
        label: 1,
        kind: 'ext',
        side: -1,
        full: [13, -6.8, -1.2],
      });
      if (GG('gripL')) addG(gl, 'gripL', MAT.grip);
      else add(gl, gripGeo(-1), MAT.grip);
      const gr = part('gripR', 'grip', frameRig, [0, 0, FW / 2 + 0.21], {
        shell: 1,
        kind: 'ext',
        side: 1,
        full: [7.1, -7.4, 1.9],
      });
      if (GG('gripR')) addG(gr, 'gripR', MAT.grip);
      else add(gr, gripGeo(1), MAT.grip);
      for (const [id, sd] of [
        ['gripScrewL', -1],
        ['gripScrewR', 1],
      ]) {
        const g = part(id, 'gripScrew', frameRig, [0, 0, 0], {
          kind: 'ext',
          side: sd,
          full: [sd < 0 ? 13 : 7.1, sd < 0 ? -6.8 : -7.4, sd < 0 ? -2.7 : 3.4],
        });
        for (const [x, y] of [
          [-5.67, -3.51],
          [-7.42, -10.24],
        ]) {
          add(g, cylZ(0.45, 0.134, 48), MAT.hole, [x, y, sd * 1.545]);
          const head = ext(circShape(0.399), 0.109, { holes: [polygon(0.126, 6)], b: 0.035 });
          add(g, head, phys({ color: 0x4c4a4e, roughness: 0.34, metalness: 0.8 }), [x, y, sd * 1.621]);
          add(g, new THREE.TorusGeometry(0.415, 0.012, 8, 64), MAT.dlc, [x, y, sd * 1.628]);
          add(g, cylZ(0.162, 0.015, 24), MAT.hole, [x, y, sd * 1.59]);
        }
        const panel = sd < 0 ? gl : gr;
        const at = [-6.72, -7.43, sd * 0.232];
        add(panel, cylZ(0.812, 0.042, 80), MAT.polymer, at);
        add(panel, new THREE.TorusGeometry(0.771, 0.034, 8, 80), MAT.dark, at);
        emblem(panel, sd, at);
      }
      const ej = part('ejector', 'ejector', frameRig, [0, 0, 0], { label: 1, full: [0, 1.3, -2.6] });
      add(ej, RB(0.4, 0.62, 0.14, 0.04), MAT.steel, [-5.45, -0.67, -0.62]);
    }
    /* Controls */
    {
      const decPts = [
        [-0.35, 0.22, 0.2],
        [0.4, 0.25, 0.15],
        [1.55, 0.1, 0.15],
        [2.05, 0.12, 0.12],
        [2.25, -0.1, 0.12],
        [2.1, -0.42, 0.15],
        [1.5, -0.38, 0.15],
        [0.4, -0.22, 0.15],
        [-0.35, -0.25, 0.2],
      ];
      for (const [id, s] of [
        ['decockerL', -1],
        ['decockerR', 1],
      ]) {
        const d = part(id, 'decocker', frameRig, [-8.18, -1.77, s * 1.455], {
          label: s < 0 ? 1 : 0,
          kind: 'ext',
          side: s,
          full: [0, 0.4, s * 3.1],
        });
        if (GG(id)) addG(d, id, MAT.dark);
        else {
          add(d, ext(decPts, 0.17, { b: 0.04 }), MAT.dark);
          add(d, cylZ(0.26, 0.2, 24), MAT.dark);
          const r = [];
          for (let i = 0; i < 4; i++) r.push([RB(0.06, 0.3, 0.06, 0.02), [1.62 + i * 0.15, -0.15, s * 0.09]]);
          add(d, merged(r), MAT.dark);
        }
        // A single sloping thumb facet, softly rounded into the shoulder.
        const facet = ext(
          [
            [-0.701, -0.69, 0.19],
            [-0.595, -0.451, 0.12],
            [2.31, 0.35, 0.13],
            [2.407, 0.226, 0.12],
            [2.379, -0.205, 0.099],
            [1.52, -0.356, 0.24],
            [0.45, -0.839, 0.28],
            [-0.379, -0.888, 0.24],
          ],
          0.262,
          { b: 0.067 },
        );
        facet.applyMatrix4(new THREE.Matrix4().makeShear(0, s * 0.045, 0, -s * 0.19, 0, 0));
        add(d, facet, phys({ color: 0x303033, metalness: 0.83, roughness: 0.398 }), [0, 0, s * 0.17]);
        const ledge = ext(
          [
            [-0.662, -0.681, 0.117],
            [-0.607, -0.444, 0.113],
            [2.301, 0.346, 0.113],
            [2.341, 0.228, 0.082],
            [1.111, -0.261, 0.276],
            [0.433, -0.571, 0.21],
            [-0.495, -0.76, 0.107],
          ],
          0.148,
          { b: 0.048 },
        );
        ledge.applyMatrix4(new THREE.Matrix4().makeShear(0, s * 0.139, 0, -s * 0.398, 0, 0));
        add(d, ledge, MAT.dark, [0, 0, s * 0.157]);
      }
      const st = part('slideStop', 'slideStop', frameRig, [0, 0, -(FW / 2 + 0.09)], {
        label: 1,
        kind: 'ext',
        side: -1,
        full: [0, 0, -3.2],
      });
      if (GG('slideStop')) addG(st, 'slideStop', MAT.dark);
      else {
        add(
          st,
          ext(
            [
              [-2.8, -1.58, 0.2],
              [-2.85, -1.0, 0.18],
              [-1.2, -1.0],
              [0.45, -1.05, 0.2],
              [0.6, -1.32, 0.22],
              [0.3, -1.58, 0.2],
            ],
            0.18,
            { b: 0.04 },
          ),
          MAT.dark,
        );
        const sr = [];
        for (let i = 0; i < 4; i++) sr.push([RB(0.07, 0.45, 0.06, 0.02), [-2.6 + i * 0.17, -1.28, -0.09]]);
        add(st, merged(sr), MAT.dark);
      }
      add(st, cylZ(0.14, 1.2, 16), MAT.dark, [-1.49, -2.06, 0.55]);
      const shelf = add(
        st,
        ext(
          [
            [-3.81, -2.44, 0.15],
            [-3.48, -2.13, 0.13],
            [-1.64, -2.13, 0.16],
            [-1.096, -2.45, 0.17],
            [-1.57, -2.629, 0.19],
            [-3.33, -2.61, 0.19],
          ],
          0.146,
          { b: 0.043 },
        ),
        MAT.dark,
        [0, 0, -0.223],
      );
      shelf.geometry.translate(0, 2.4, 0).rotateX(0.293).translate(0, -2.4, 0);
      add(
        st,
        RB(1.175, 0.401, 0.462, 0.092),
        phys({ color: 0x55545a, metalness: 0.83, roughness: 0.32 }),
        [-4.716, -1.992, -0.338],
      );
      const thumb = [];
      for (let j = 0; j < 4; j++)
        thumb.push([RB(1.02, 0.028, 0.044, 0.01, 1), [-4.716, -2.116 + j * 0.077, -0.569]]);
      add(st, merged(thumb), MAT.dlc);
      repivot(st, -1.49, -2.06);
      const tl = part('takedownLever', 'takedownLever', frameRig, [0, 0, -(FW / 2 + 0.09)], {
        label: 1,
        kind: 'ext',
        side: -1,
        full: [0, 0, -3.0],
      });
      if (GG('takedownLever')) addG(tl, 'takedownLever', MAT.dark);
      else {
        add(tl, cylZ(0.42, 0.18, 32), MAT.dark, [3.3, -1.55, 0]);
        add(
          tl,
          ext(
            [
              [3.3, -1.2],
              [4.55, -1.65, 0.15],
              [4.65, -2.05, 0.2],
              [4.3, -2.2, 0.15],
              [3.3, -1.9],
            ],
            0.16,
            { b: 0.04 },
          ),
          MAT.dark,
        );
      }
      const tb = part('takedownButton', 'takedownButton', frameRig, [0, 0, FW / 2 + 0.07], {
        kind: 'ext',
        side: 1,
        full: [0, 0, 3.0],
      });
      add(tb, cylZ(0.394, 0.187, 56), MAT.dlc, [1.022, -2.084, 0]);
      const button = new THREE.SphereGeometry(0.347, 48, 24);
      button.scale(1, 1, 0.25);
      add(tb, button, MAT.dark, [1.022, -2.084, 0.079]);
      add(tb, RB(0.887, 0.438, 0.346, 0.156), MAT.dark, [1.212, -2.858, 0.1]);
      add(tl, cylZ(0.179, 0.217, 48), MAT.dark, [1.414, -2.914, -0.092]);
      add(tl, new THREE.TorusGeometry(0.177, 0.027, 10, 48), MAT.dlc, [1.414, -2.914, -0.188]);
      add(tl, RB(0.914, 0.275, 0.253, 0.095), MAT.dark, [0.145, -1.824, -0.072]);
      add(tl, RB(0.699, 0.068, 0.157, 0.025), MAT.dlc, [0.109, -1.943, -0.137]);
      const mr = [-4.15, -5.79];
      const rel = part('magRelease', 'magRelease', frameRig, [mr[0], mr[1], -1.628], {
        label: 1,
        kind: 'ext',
        side: -1,
        full: [0, 0, -3.6],
      });
      if (GG('magRelease')) addG(rel, 'magRelease', MAT.dark);
      else add(rel, RB(0.74, 0.66, 0.32, 0.13), MAT.dark, [0, 0, 0], [0, 0, -GA]);
      add(rel, cylZ(0.503, 0.34, 56), MAT.dlc, [0.03, 0, 0.289]);
      const knurl = [];
      for (let j = -5; j <= 5; j++)
        for (let k = -4; k <= 4; k++) {
          if (Math.max(Math.abs(j) - 2, 0) ** 2 + Math.max(Math.abs(k) - 1, 0) ** 2 > 9.1) continue;
          const stud = new THREE.CylinderGeometry(0.077, 0.018, 0.059, 4).rotateX(PI / 2);
          knurl.push([stud, [j * 0.077, k * 0.081, -0.229]]);
        }
      add(rel, merged(knurl), MAT.dark);
    }
    /* Fire control */
    {
      const t = part('trigger', 'trigger', frameRig, [-1.48, -3.02, 0], {
        label: 1,
        kind: 'ext',
        full: [0.4, -3.5, 0],
      });
      if (GG('trigger')) addG(t, 'trigger', MAT.dlc);
      else {
        add(
          t,
          ext(
            [
              [0.22, 0.3, 0.15],
              [0.3, -0.35, 0.2],
              [0.12, -1.4, 0.4],
              [-0.38, -2.15, 0.15],
              [-0.62, -2.08, 0.15],
              [-0.45, -1.25, 0.45],
              [-0.3, -0.35, 0.2],
              [-0.22, 0.3, 0.15],
            ],
            0.55,
            { b: 0.1 },
          ),
          MAT.dlc,
        );
      }

      const ts = part('triggerSpring', 'triggerSpring', frameRig, [-1.67, -2.55, 0], { full: [1.6, -4.6, 0] });
      ts.userData.coil = coilMesh(ts, 0.13, 0.13, 0.75, 5, 0.03, MAT.spring, [0, 0, 0], [0, 0, -0.6], 6);
      const tb = part('triggerBar', 'triggerBar', frameRig, [0, 0, FW / 2 + 0.07], {
        label: 1,
        kind: 'ext',
        side: 1,
        full: [0, -0.2, 3.4],
      });
      add(
        tb,
        ext(
          [
            [-1.204, -1.803, 0.31],
            [-0.898, -2.151, 0.227],
            [-1.073, -2.602, 0.258],
            [-2.383, -2.669, 0.246],
            [-2.962, -3.048, 0.34],
            [-3.913, -3.17, 0.25],
            [-6.723, -2.311, 0.23],
            [-7.25, -1.85, 0.2],
            [-6.8, -1.55, 0.15],
            [-3.713, -1.763, 0.18],
            [-3.449, -2.346, 0.272],
            [-2.978, -2.346, 0.18],
            [-2.671, -1.745, 0.247],
          ],
          0.237,
          { b: 0.066 },
        ),
        MAT.dark,
        [0, 0, 0.061],
      );
      add(tb, RB(1.62, 0.192, 0.163, 0.074), MAT.dark, [-2.963, -2.61, 0.122], [0, 0, 0.12]);
      const h = part('hammer', 'hammer', frameRig, [-8.18, -1.72, 0], {
        label: 1,
        kind: 'ext',
        full: [-3.6, 2.3, 0],
      });
      const hp = [
        [0.42, -0.55, 0.3],
        [0.38, 0.35, 0.25],
        [-0.27, 0.75, 0.12],
        [-0.3, 1.9, 0.1],
        [-0.55, 2.25, 0.18],
        [-1.35, 2.35, 0.25],
        [-1.75, 2.05, 0.25],
        [-1.25, 1.6, 0.3],
        [-0.95, 0.9, 0.4],
        [-0.85, -0.15, 0.35],
        [-0.35, -0.8, 0.3],
      ];
      const hh = new THREE.Path();
      hh.absellipse(-0.72, 1.42, 0.24, 0.36, 0, PI * 2, true, -0.5);
      if (GG('hammer')) addG(h, 'hammer', MAT.dlc);
      else {
        add(h, ext(hp, 0.62, { b: 0.07, holes: [hh] }), MAT.dlc);
        const hr = [];
        for (let i = 0; i < 4; i++)
          hr.push([RB(0.08, 0.07, 0.62, 0.02), [-0.75 - i * 0.2, 2.3 - i * 0.02, 0], [0, 0, -0.1]]);
        add(h, merged(hr), MAT.dlc);
      }

      const se = part('sear', 'sear', frameRig, [-7.45, -2.15, 0.17], { label: 1, full: [-0.6, -0.6, 3.6] });
      const sp = [
        [0.6, 0.15, 0.1],
        [0.7, -0.15, 0.1],
        [-0.2, -0.22, 0.08],
        [-0.65, 0.02, 0.05],
        [-0.55, 0.22, 0.08],
        [0, 0.2, 0.1],
      ];
      add(se, ext(sp, 0.3, { b: 0.04 }), MAT.steel);
      const tw = part('twinSear', 'twinSear', frameRig, [-7.45, -2.15, -0.17], { full: [-0.6, -0.9, -3.6] });
      add(
        tw,
        ext(
          [
            [0.55, 0.1, 0.1],
            [0.62, -0.2, 0.1],
            [-0.3, -0.24, 0.08],
            [-0.7, -0.08, 0.05],
            [-0.6, 0.12, 0.08],
            [0, 0.16, 0.1],
          ],
          0.3,
          { b: 0.04 },
        ),
        MAT.steel,
      );
      const msB = P((GB + GBO) / 2, 7.8);
      const ms = part('mainspring', 'mainspring', frameRig, [msB[0], msB[1], 0], {
        label: 1,
        full: [-5.4, -1.4, 0],
      });
      const msm = coilMesh(
        ms,
        0.3,
        0.3,
        4.4,
        13,
        0.065,
        MAT.spring,
        [0, 0, 0],
        [0, 0, Math.atan2(-DV[1], -DV[0])],
      );
      add(ms, RB(0.9, 0.25, 0.9, 0.08), MAT.dark, [0, 0, 0], [0, 0, -GA]);
      ms.userData.coil = msm;
      const strut = part('hammerStrut', 'hammerStrut', frameRig, [0, 0, 0], { full: [-4.6, 0.4, 0] });
      strut.userData.rod = add(strut, cylY(0.1, 1, 16), MAT.steel);
      strut.userData.cap = add(strut, cylY(0.3, 0.12, 24), MAT.steel);
    }
    /* Magazine */
    const SLOT = 0.55,
      NR = 10;
    const slotPos = (s) => [0, -(0.5 + s * SLOT), 0.27 * Math.cos(PI * s)];
    const rounds = [];
    {
      const mb = part('magBody', 'magBody', magRig, [0, 0, 0], { shell: 1, label: 1, anchor: [-0.2, -7, -1.07] });
      const holes = [];
      for (let j = 0; j < 9; j++) holes.push(circ(-1.15, -1.6 - j * 0.95, 0.12));
      const sideP = [
        [-1.68, -10.75, 0.08],
        [1.68, -10.75, 0.08],
        [1.68, -0.85, 0.35],
        [0.7, -0.25, 0.3],
        [-1.5, 0.02, 0.1],
        [-1.68, -0.15, 0.08],
      ];
      for (const s of [-1, 1]) {
        const sh = rshape(sideP);
        for (const h of holes) sh.holes.push(h);
        add(mb, ext(sh, 0.1, { b: 0.02 }), MAT.dark, [0, 0, s * 1.025]);
      }
      add(mb, RB(0.1, 9.9, 2.15, 0.04), MAT.dark, [1.63, -5.8, 0]);
      add(mb, RB(0.1, 10.75, 2.15, 0.04), MAT.dark, [-1.63, -5.37, 0]);
      for (const s of [-1, 1]) add(mb, RB(2.2, 0.12, 0.32, 0.05), MAT.dark, [-0.45, -0.02, s * 0.82]);
      add(mb, RB(0.05, 0.42, 0.7, 0.02), MAT.hole, [1.685, -1.75, 0]);
      const bp = part('magBase', 'magBase', magRig, [0, 0, 0], { label: 1, kind: 'ext', full: [0, -2.8, 0] });
      if (GG('magBase')) addG(bp, 'magBase', MAT.polymer);
      else add(bp, RB(3.85, 0.42, 2.45, 0.15), MAT.polymer, [0.05, -10.96, 0]);
      const yf = -(0.5 + (NR - 1) * SLOT) - 0.55;
      const fl = part('follower', 'follower', magRig, [0, yf, 0], { label: 1, full: [5, -1.25, 0] });
      add(fl, RB(3.05, 0.3, 1.85, 0.09), MAT.polymer, [0, 0, 0], [0, 0, GA]);
      const msp = part('magSpring', 'magSpring', magRig, [0, -10.62, 0], { label: 1, full: [0, 0, -3.6] });
      const L0 = yf - 0.16 + 10.62;
      msp.userData.L0 = L0;
      msp.userData.coil = coilMesh(msp, 1.22, 0.74, L0, 7, 0.05, MAT.spring, [0, 0, 0], [0, 0, PI / 2], 6);
      for (let i = 0; i < NR; i++) {
        const id = 'r' + i;
        const p = part(id, 'round', magRig, slotPos(i), {
          label: i === 0 ? 1 : 0,
          kind: 'int',
          full: [3.5, 0.4, 0],
          slot: i,
        });
        addRound(p, [0, 0, 0], [0, 0, GA]);
        rounds.push(p);
      }
    }
    /* Small components */
    {
      const ep = part('extractorPin', 'extractorPin', slideRig, [0, 0, 0], { full: [0, 0.9, 3.6] });
      add(ep, cylY(0.07, 0.75, 16), MAT.dark, [-3.25, -0.09, 1.04]);
      const es = part('extractorSpring', 'extractorSpring', slideRig, [0, 0, 0], { full: [-1.1, 0.9, 3.6] });
      coilMesh(es, 0.1, 0.1, 0.32, 5, 0.022, MAT.spring, [-4.3, -0.09, 1.026], [0, PI / 2, 0], 6);
      const bs = part('firingPinBlockSpring', 'firingPinBlockSpring', slideRig, [0, 0, 0], {
        full: [1.0, 2.4, 0],
      });
      coilMesh(bs, 0.21, 0.21, 0.55, 5, 0.025, MAT.spring, [-3.85, SH - 0.7, 0], [0, 0, PI / 2], 6);
      const bl = part('firingPinBlockLever', 'firingPinBlockLever', frameRig, [0, 0, 0.95], {
        label: 1,
        full: [0, 0.6, 3.0],
      });
      add(
        bl,
        ext(
          [
            [-4.4, -1.35, 0.06],
            [-3.6, -1.35, 0.06],
            [-3.55, -0.78, 0.1],
            [-3.9, -0.74, 0.08],
            [-4.3, -1.0, 0.1],
          ],
          0.14,
          { b: 0.03 },
        ),
        MAT.steel,
      );
      const ss_ = part('slideStopSpring', 'slideStopSpring', frameRig, [0, 0, 0], { full: [0, -1.0, -3.2] });
      coilMesh(ss_, 0.1, 0.1, 0.7, 6, 0.025, MAT.spring, [-0.4, -1.6, -1.05], [0, 0, 0], 6);
      const tp = part('triggerPin', 'triggerPin', frameRig, [-1.48, -3.02, 0], { full: [0.4, -3.5, -2.6] });
      add(tp, cylZ(0.17, 2.56, 32), MAT.dark);
      const hp_ = part('hammerPin', 'hammerPin', frameRig, [-8.18, -1.72, 0], { full: [-3.6, 2.3, -2.8] });
      add(hp_, cylZ(0.14, 2.62, 20), MAT.dark);
      const sp_ = part('searPin', 'searPin', frameRig, [-7.45, -2.15, 0], { full: [-0.6, -0.75, 0] });
      add(sp_, cylZ(0.09, 1.0, 16), MAT.steel);
      const sr_ = part('searSpring', 'searSpring', frameRig, [0, 0, 0], { full: [0.5, -1.9, 3.6] });
      coilMesh(sr_, 0.1, 0.1, 0.55, 6, 0.025, MAT.spring, [-7.0, -2.35, 0], [0, 0, -PI / 2], 6);
      const tbs = part('triggerBarSpring', 'triggerBarSpring', frameRig, [0, 0, 0], { full: [0, -1.5, 4.6] });
      coilMesh(tbs, 0.09, 0.09, 0.5, 6, 0.02, MAT.spring, [0.9, -2.45, 1.05], [0, 0, -PI / 2], 6);
      const mrp = [-4.15, -5.79],
        mtp = [-4.6, -5.79];
      const mc = part('magCatch', 'magCatch', frameRig, [0, 0, 0], { label: 1, full: [1.6, -1.2, 0] });
      add(mc, RB(0.42, 0.34, 2.2, 0.06), MAT.steel, [mrp[0], mrp[1], 0.1], [0, 0, -GA]);
      add(mc, RB(0.3, 0.24, 0.5, 0.05), MAT.steel, [mtp[0], mtp[1], 0.35], [0, 0, -GA]);
      add(mc, cylZ(0.495, 0.477, 56), MAT.dlc, [mrp[0], mrp[1], 1.431]);
      add(mc, RB(0.518, 0.741, 0.275, 0.11), MAT.dark, [mrp[0] - 0.08, mrp[1], 1.627], [0, 0, -GA]);
      const mcs = part('magCatchSpring', 'magCatchSpring', frameRig, [0, 0, 0], { full: [1.6, -1.2, 2.4] });
      coilMesh(mcs, 0.13, 0.13, 0.6, 6, 0.028, MAT.spring, [mrp[0], mrp[1], 0.55], [0, -PI / 2, 0], 6);
      const dsp = part('decockerSpring', 'decockerSpring', frameRig, [0, 0, 0], { full: [0, 1.5, 1.6] });
      coilMesh(dsp, 0.1, 0.1, 0.5, 5, 0.025, MAT.spring, [-8.18, -1.77, 0.5], [0, -PI / 2, 0], 6);
    }
    /* Animation effects */
    const flyBullet = new THREE.Mesh(bulG, MAT.copper);
    flyBullet.visible = false;
    fx.add(flyBullet);
    const flyCase = new THREE.Group();
    flyCase.add(new THREE.Mesh(caseG, MAT.brass), new THREE.Mesh(primG, MAT.primer));
    flyCase.visible = false;
    fx.add(flyCase);
    const feedR = new THREE.Group();
    feedR.add(
      new THREE.Mesh(caseG, MAT.brass),
      new THREE.Mesh(primG, MAT.primer),
      new THREE.Mesh(bulG, MAT.copper),
    );
    feedR.visible = false;
    fx.add(feedR);
    for (const o of [flyBullet, flyCase, feedR])
      o.traverse((m) => {
        if (m.isMesh) m.castShadow = true;
      });
    const flashTex = canvasTex(
      128,
      128,
      (x, w, h) => {
        const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, 'rgba(255,255,235,1)');
        g.addColorStop(0.25, 'rgba(255,214,120,.95)');
        g.addColorStop(0.6, 'rgba(255,120,30,.35)');
        g.addColorStop(1, 'rgba(255,80,0,0)');
        x.fillStyle = g;
        x.fillRect(0, 0, w, h);
      },
      true,
    );
    const flash = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: flashTex,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        toneMapped: false,
      }),
    );
    flash.visible = false;
    fx.add(flash);
    const flashL = new THREE.PointLight(0xffb060, 0, 40, 1.6);
    fx.add(flashL);

    /* Label anchors */
    for (const p of parts) {
      const u = p.userData;
      if (u.anchor) u.anchorL = V(...u.anchor);
      else {
        const b = new THREE.Box3().setFromObject(p);
        u.anchorL = p.worldToLocal(b.getCenter(V()));
      }
    }
    // Post-processing
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples });
    const composer = new EffectComposer(renderer, rt);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.addPass(new RenderPass(scene, camera));
    const gtao = new GTAOPass(scene, camera, 1, 1);
    gtao.enabled = !isTouch;
    composer.addPass(gtao);
    {
      const ov = gtao._overrideVisibility.bind(gtao);
      gtao._overrideVisibility = function () {
        ov();
        for (const o of [ground, flash])
          if (o.visible) {
            o.visible = false;
            this._visibilityCache.push(o);
          }
      };
    }
    gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.4, thickness: 1, scale: 1, samples: 16 });
    gtao.blendIntensity = 0.84;

    const olHov = new OutlinePass(new THREE.Vector2(1, 1), scene, camera);
    Object.assign(olHov, { edgeStrength: 2.4, edgeThickness: 1, edgeGlow: 0 });
    const olSel = new OutlinePass(new THREE.Vector2(1, 1), scene, camera);
    Object.assign(olSel, { edgeStrength: 5, edgeThickness: 1.4, edgeGlow: 0.35, pulsePeriod: 0 });
    composer.addPass(olHov);
    composer.addPass(olSel);
    composer.addPass(new OutputPass());

    /* Theme */
    const probe = document.createElement('i');
    probe.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    document.body.appendChild(probe);
    function cssColor(v) {
      probe.style.color = `var(${v})`;
      return getComputedStyle(probe).color;
    }
    let dark = false;
    function applyTheme() {
      invalidate();
      const bg = new THREE.Color(cssColor('--bg'));
      dark = bg.r + bg.g + bg.b < 1.2;
      const acc = cssColor('--acc');
      olSel.visibleEdgeColor.set(acc);
      olSel.hiddenEdgeColor.set(dark ? '#ff8a7a' : '#8a1d18');
      olHov.visibleEdgeColor.set(dark ? '#ffffff' : '#1b1e22');
      olHov.hiddenEdgeColor.set(dark ? '#777777' : '#555555');
      shPlane.material.opacity = dark ? 0.8 : 0.62;
    }
    applyTheme();
    new MutationObserver(applyTheme).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class', 'style'],
    });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

    /* Pose and animation state */
    const FS = {
      slide: V(1.5, 7.4, 0),
      barrel: V(1.5, 3.9, 0),
      recoil: V(1.5, 1.65, 0),
      mag: V(DV[0] * 8.4, DV[1] * 8.4, 0),
    };
    const F2 = {
      slide: V(0, 3.2, 0),
      barrel: V(0, 1.6, 0),
      recoil: V(0, 0.3, 0),
      mag: V(DV[0] * 1.6 - 1.2, DV[1] * 1.6, 0),
    };
    const st = {
      E: 0,
      Et: 0,
      xray: false,
      labels: false,
      scheme: false,
      rot: false,
      iso: false,
      sel: null,
      hov: null,
    };
    const cyc = { open: false, play: false, p: 0, speed: 1, dur: 7 };
    let daShot = true;
    const dec = { t: -1 };
    const lock = { t: -1, msg: '' };
    const HOLD = -4.0,
      FTOP = 5.5;
    function lockSO(t) {
      if (t < 0.08) return 0;
      if (t < 0.3) return -TRAVEL * eOut(seg(t, 0.08, 0.3));
      if (t < 0.4) return -TRAVEL + (TRAVEL + HOLD) * ss(seg(t, 0.3, 0.4));
      if (t < 0.78) return HOLD;
      if (t < 0.86) return HOLD * (1 - eIn(seg(t, 0.78, 0.86)));
      return 0;
    }
    function lockSS(t) {
      if (t < 0.24) return 0;
      if (t < 0.32) return -0.12 * ss(seg(t, 0.24, 0.32));
      if (t < 0.72) return -0.12;
      if (t < 0.78) return -0.12 + 0.17 * ss(seg(t, 0.72, 0.78));
      if (t < 0.84) return 0.05;
      if (t < 0.9) return 0.05 * (1 - ss(seg(t, 0.84, 0.9)));
      return 0;
    }
    const TRAVEL = 4.4,
      HALF = 0.12,
      COCK = 0.95,
      MAXH = 1.28;
    const seg = (p, a, b) => cl((p - a) / (b - a)),
      eIn = (t) => t * t,
      eOut = (t) => 1 - (1 - t) * (1 - t),
      eIO = (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t));
    function slideOff(p) {
      if (p < 0.2) return 0;
      if (p < 0.34) return -0.8 * eIn(seg(p, 0.2, 0.34));
      if (p < 0.62) return -0.8 - (TRAVEL - 0.8) * eOut(seg(p, 0.34, 0.62));
      if (p < 0.84) return -TRAVEL * (1 - eIO(seg(p, 0.62, 0.84)));
      return 0;
    }
    function hammerA(p, so) {
      if (p < 0.1) return daShot ? HALF + (COCK - HALF) * ss(seg(p, 0, 0.095)) : COCK;
      if (p < 0.14) return COCK * (1 - eIn(seg(p, 0.1, 0.14)));
      if (p < 0.62) return MAXH * cl((-so - 1) / 2.2);
      return COCK + (MAXH - COCK) * cl((-so - 1) / 2.2);
    }
    function trigA(p) {
      const T = daShot ? -0.3 : -0.19;
      if (p < 0.1) return T * ss(seg(p, 0, 0.1));
      if (p < 0.88) return T;
      return T * (1 - ss(seg(p, 0.88, 0.98)));
    }
    let pE = 0.5;
    {
      let a = 0.34,
        b = 0.62;
      for (let i = 0; i < 30; i++) {
        const m = (a + b) / 2;
        if (BF + slideOff(m) > -5.25) a = m;
        else b = m;
      }
      pE = (a + b) / 2;
    }
    const boundaries = [0, 0.1, 0.17, 0.2, 0.34, 0.42, 0.62, 0.8, 0.88, 1];
    const PH = boundaries.slice(0, -1).map((start, i) => [start, boundaries[i + 1]]);
    function phaseText(i) {
      return i === 0 ? (daShot ? T.da : T.sa) : T['p' + i];
    }

    function pose() {
      const e1 = ss(cl(st.E * 2)),
        e2 = ss(cl(st.E * 2 - 1));
      const live = cyc.open && st.E < 0.001;
      const lk = lock.t >= 0 && st.E < 0.001,
        p = live ? cyc.p : 0,
        so = lk ? lockSO(lock.t) : slideOff(p),
        bo = Math.max(so, -0.8),
        u = cl((-bo - 0.45) / 0.35);
      let hA = live ? hammerA(p, so) : daShot ? HALF : COCK,
        tA = live ? trigA(p) : 0,
        dA = 0;
      if (dec.t >= 0) {
        const t = dec.t;
        dA = t < 0.55 ? -0.42 * ss(seg(t, 0, 0.22)) : -0.42 * (1 - ss(seg(t, 0.6, 0.85)));
        hA = COCK - (COCK - HALF) * eIn(seg(t, 0.24, 0.36));
      }
      if (lk) hA = COCK + (MAXH - COCK) * cl((-so - 1) / 2.2);
      slideRig.position.set(so, 0, 0).addScaledVector(FS.slide, e1).addScaledVector(F2.slide, e2);
      barrelRig.position.set(bo, 0, 0).addScaledVector(FS.barrel, e1).addScaledVector(F2.barrel, e2);
      recoilRig.position.set(0, 0, 0).addScaledVector(FS.recoil, e1).addScaledVector(F2.recoil, e2);
      magRig.position.set(M0[0], M0[1], 0).addScaledVector(FS.mag, e1).addScaledVector(F2.mag, e2);
      for (const g of parts) {
        const d = g.userData;
        g.position.copy(d.base).addScaledVector(d.full, e2);
      }
      byId.hammer.rotation.z = hA;
      byId.trigger.rotation.z = tA;
      byId.decockerL.rotation.z = byId.decockerR.rotation.z = dA;
      byId.slideStop.rotation.z = lk ? lockSS(lock.t) : 0;
      byId.lockingBlock.rotation.z = 0.3 * u;
      byId.lockingBlock.position.y -= 0.1 * u;
      byId.lockingPlunger.position.x -= 0.18 * u;
      const tf = tA / (daShot ? -0.3 : -0.19) || 0;
      byId.triggerBar.position.x -= 0.35 * tf;
      byId.triggerSpring.userData.coil.userData.setLen(0.75 * (1 - 0.3 * tf));
      byId.firingPin.position.x += live && p > 0.135 && p < 0.3 ? 0.14 * (1 - seg(p, 0.2, 0.3)) : 0;
      byId.firingPinBlock.position.y += live && p > 0.07 && p < 0.9 ? 0.12 : 0;
      byId.sear.rotation.z = live && p > 0.07 && p < 0.13 ? -0.18 : 0;
      byId.recoilSpring.userData.coil.userData.setLen(Math.max(0.3 * SPR_L, SPR_L + so));

      const ms = byId.mainspring,
        cockF = cl((hA - HALF) / (MAXH - HALF));
      const Ls = 4.4 * (1 - 0.16 * cockF);
      ms.userData.coil.userData.setLen(Ls);
      const mb = ms.userData.base,
        top = V(mb.x - DV[0] * Ls, mb.y - DV[1] * Ls, 0);
      const hb = byId.hammer.userData.base,
        c = Math.cos(hA),
        s = Math.sin(hA),
        ax = 0.3,
        ay = -0.5;
      const A = V(hb.x + ax * c - ay * s, hb.y + ax * s + ay * c, 0);
      const sd = byId.hammerStrut;
      const dir = top.clone().sub(A),
        len = dir.length();
      dir.normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir);
      sd.userData.rod.position.copy(A).addScaledVector(dir, len / 2);
      sd.userData.rod.quaternion.copy(q);
      sd.userData.rod.scale.set(1, len, 1);
      sd.userData.cap.position.copy(top).addScaledVector(dir, -0.06);
      sd.userData.cap.quaternion.copy(q);

      let k = 0,
        feedF = -1;

      if (live && p >= 0.62) {
        const bfx = BF + so;
        const startX = M0[0] + 0.5 * DV[0],
          startY = M0[1] + 0.5 * DV[1],
          endX = CH_X;
        const cx = Math.max(startX, bfx + 1.485);
        feedF = cl((cx - startX) / (endX - startX));
        const yF = ss(cl((feedF - 0.12) / 0.62));
        feedR.position.set(cx, startY * (1 - yF), 0.27 * (1 - yF));
        feedR.rotation.set(0, 0, 0.28 * Math.sin(PI * cl((feedF - 0.08) / 0.7)));
        k = cl((feedF - 0.22) / 0.35);
      }
      const feedDone = feedF >= 0.999;
      feedR.visible = live && p >= 0.62 && !feedDone;
      for (const r of rounds) {
        const i = r.userData.slot;
        const sp = slotPos(Math.max(0, i - k));
        r.position.set(sp[0], sp[1], sp[2]).addScaledVector(r.userData.full, e2);
        r.visible = !(live && i === 0 && p >= 0.62) && !lk;
      }
      byId.follower.position.y += SLOT * k + (lk ? FTOP : 0);
      const msp = byId.magSpring;
      msp.userData.coil.userData.setLen(msp.userData.L0 + SLOT * k + (lk ? FTOP : 0));

      const caseVis = (!live || p < 0.34 || feedDone) && !lk,
        bulVis = (!live || p < 0.17 || feedDone) && !lk;
      chR.caseM.visible = chR.primM.visible = caseVis;
      chR.bulM.visible = bulVis;
      flyBullet.visible = live && p >= 0.17 && p < 0.26;
      if (flyBullet.visible) flyBullet.position.set(CH_X + bo + 70 * eIn(seg(p, 0.17, 0.26)), 0, 0);
      flyCase.visible = live && p >= 0.34 && p < pE + 0.17;
      if (flyCase.visible) {
        if (p < pE) {
          flyCase.position.set(CH_X + so, 0, 0);
          flyCase.rotation.set(0, 0, 0);
        } else {
          const t = (p - pE) / 0.17,
            xe = CH_X + slideOff(pE);
          flyCase.position.set(xe - 3 * t, 10 * t - 15 * t * t, 15 * t);
          flyCase.rotation.set(t * 9, t * -5, t * 3);
        }
      }
      const fI = live ? Math.sin(PI * seg(p, 0.17, 0.205)) * (p > 0.17 && p < 0.205 ? 1 : 0) : 0;
      flash.visible = fI > 0.01;
      flash.position.set(S_FRONT + 0.4 + bo + 1.2, 0, 0);
      flash.scale.setScalar(2 + 6 * fI);
      flashL.position.copy(flash.position);
      flashL.intensity = 60 * fI;
      ground.position.y = -12.815 - 8 * e1 - 3 * e2;
    }

    /* Material modes */
    function refreshMats() {
      invalidate();
      for (const m of pickables) {
        const p = m.userData.part,
          d = p.userData,
          mt = m.material;
        let op = 1;
        if (st.xray && d.shell) op = 0.15;
        if (st.xray && d.semi) op = 0.42;
        if (m.userData.lining) m.visible = !st.xray;
        if (st.iso && p === st.sel) op = 1;
        if (st.iso && st.sel && p !== st.sel) op = Math.min(op, 0.07);
        mt.transparent = op < 1;
        mt.opacity = op;
        mt.depthWrite = op >= 1;
        m.castShadow = op >= 1 && !m.userData.print;
        if (m.userData.print) m.visible = op >= 1 && !st.scheme;
        if (mt.userData.wearU) mt.userData.wearU.value = st.scheme ? 0 : mt.userData.wearAmt;
        if (st.scheme) {
          mt.color.set(ASM[INFO[d.info].a][1]);
          mt.metalness = 0.25;
          mt.roughness = 0.5;
        } else {
          mt.color.copy(m.userData.o.c);
          mt.metalness = m.userData.o.m;
          mt.roughness = m.userData.o.r;
        }
        mt.needsUpdate = true;
      }
    }

    /* Camera */
    const DIRS = {
      left: V(0, 0, -1),
      right: V(0, 0, 1),
      top: V(0, 1, -0.001),
      bottom: V(0, -1, -0.001),
      front: V(1, 0, 0),
      back: V(-1, 0, 0),
      iso: V(0.58, 0.294, -1),
    };
    const fly = { t: 1, o0: V(), o1: V(), t0: V(), t1: V(), d: 0.9 };
    function rigBox(E) {
      const old = st.E;
      st.E = E;
      pose();
      root.updateMatrixWorld(true);
      const b = new THREE.Box3();
      for (const r of [frameRig, slideRig, barrelRig, recoilRig, magRig]) b.expandByObject(r);
      st.E = old;
      pose();
      return b;
    }
    function fitDist(r) {
      const vf = (camera.fov * PI) / 360,
        hf = Math.atan(Math.tan(vf) * camera.aspect);
      return (r / Math.sin(Math.min(vf, hf))) * 1.04;
    }
    function flyTo(pos, tgt, d = 0.9) {
      fly.t0.copy(controls.target);
      fly.o0.copy(camera.position).sub(controls.target);
      fly.t1.copy(tgt);
      fly.o1.copy(pos).sub(tgt);
      fly.t = 0;
      fly.d = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.01 : d;
    }
    const _q = new THREE.Quaternion(),
      _qi = new THREE.Quaternion(),
      _u0 = V(),
      _u1 = V();
    function flyStep(e) {
      _u0.copy(fly.o0).normalize();
      _u1.copy(fly.o1).normalize();
      if (_u0.dot(_u1) < -0.999) {
        _u0.add(Math.abs(_u0.y) > 0.95 ? V(0.02, 0, 0) : V(0, 0.02, 0)).normalize();
      }
      _q.setFromUnitVectors(_u0, _u1);
      _qi.identity().slerp(_q, e);
      const L = fly.o0.length() + (fly.o1.length() - fly.o0.length()) * e;
      controls.target.lerpVectors(fly.t0, fly.t1, e);
      camera.position.copy(_u0.applyQuaternion(_qi)).multiplyScalar(L).add(controls.target);
    }
    function markView(name) {
      for (const b of document.querySelectorAll('[data-view]'))
        b.setAttribute('aria-pressed', b.dataset.view === name);
    }
    controls.addEventListener('start', () => {
      fly.t = 1;
      markView(null);
    });
    function frameAt(dir, E, duration) {
      const bounds = rigBox(E),
        center = bounds.getCenter(V());
      const right = V().crossVectors(camera.up, dir).normalize(),
        up = V().crossVectors(dir, right);
      const tan = Math.tan((camera.fov * PI) / 360);
      let distance = 0;
      const old = st.E;
      st.E = E;
      pose();
      root.updateMatrixWorld(true);
      const point = V();
      for (const mesh of pickables) {
        const pos = mesh.geometry.attributes.position,
          step = Math.max(1, Math.floor(pos.count / 350));
        for (let i = 0; i < pos.count; i += step) {
          point.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).sub(center);
          const half = Math.max(Math.abs(point.dot(right)) / camera.aspect, Math.abs(point.dot(up)));
          distance = Math.max(distance, point.dot(dir) + half / tan);
        }
      }
      st.E = old;
      pose();
      const padding = st.labels ? (view.clientWidth < 620 ? 1.92 : 1.36) : 1.117;
      flyTo(
        center.clone().addScaledVector(dir, Math.min(controls.maxDistance, distance * padding)),
        center,
        duration,
      );
    }
    function viewDir(name, E = st.Et) {
      markView(name);
      frameAt(DIRS[name].clone().normalize(), E, 0.67);
    }
    function refit(E) {
      frameAt(camera.position.clone().sub(controls.target).normalize(), E, 0.54);
    }
    function focusPart(p) {
      root.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(p),
        c = b.getCenter(V()),
        r = Math.max(b.getBoundingSphere(new THREE.Sphere()).radius, 1.4);
      const dir = camera.position.clone().sub(controls.target).normalize();
      flyTo(c.clone().addScaledVector(dir, Math.max(fitDist(r * 1.6), 7)), c);
    }
    function zoom(f) {
      const d = camera.position.clone().sub(controls.target);
      const L = cl(d.length() * f, controls.minDistance, controls.maxDistance);
      flyTo(controls.target.clone().addScaledVector(d.normalize(), L), controls.target.clone(), 0.35);
    }

    /* Interface */
    const LIST = [
      [
        'slide',
        [
          'slide',
          'frontSight',
          'rearSight',
          'opticPlate',
          'extractor',
          'firingPin',
          'firingPinSpring',
          'firingPinBlock',
          'firingPinBlockSpring',
          'extractorPin',
          'extractorSpring',
        ],
      ],
      ['barrel', ['barrel', 'lockingBlock', 'lockingPlunger', 'chamberRound']],
      ['recoil', ['recoilSpring', 'guideRod']],
      ['frame', ['frame', 'triggerGuard', 'rail', 'ejector', 'gripL', 'gripR', 'gripScrewL']],
      [
        'ctrl',
        [
          'decockerL',
          'decockerR',
          'slideStop',
          'takedownLever',
          'takedownButton',
          'magRelease',
          'magCatch',
          'magCatchSpring',
          'slideStopSpring',
          'decockerSpring',
        ],
      ],
      [
        'fcg',
        [
          'trigger',
          'triggerSpring',
          'triggerBar',
          'hammer',
          'sear',
          'twinSear',
          'hammerStrut',
          'mainspring',
          'triggerPin',
          'hammerPin',
          'searPin',
          'searSpring',
          'triggerBarSpring',
          'firingPinBlockLever',
        ],
      ],
      ['mag', ['magBody', 'follower', 'magSpring', 'magBase', 'r0']],
    ];
    const ORDER = LIST.flatMap((g) => g[1]);
    const nameOf = (p) =>
      ['gripL', 'gripR', 'decockerL', 'decockerR', 'r0'].includes(p.userData.id)
        ? T[p.userData.id]
        : INFO[p.userData.info].n;
    const shortOf = (p) => INFO[p.userData.info].s || nameOf(p);
    const esc = (s) =>
      String(s).replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
      );
    function showList(show) {
      $('list').hidden = !show;
      $('info').hidden = show;
      $('tabList').setAttribute('aria-pressed', show);
      $('tabInfo').setAttribute('aria-pressed', !show);
    }
    $('tabList').onclick = () => showList(true);
    $('tabInfo').onclick = () => showList(false);
    $('count').textContent = ORDER.length;
    function renderList() {
      const query = $('q').value.trim().toLocaleLowerCase();
      $('items').innerHTML =
        LIST.map(([a, ids]) => {
          const its = ids.filter((id) => !query || nameOf(byId[id]).toLocaleLowerCase().includes(query));
          if (!its.length) return '';
          return (
            `<div class="grp"><i style="background:${ASM[a][1]}"></i>${esc(ASM[a][0])}</div>` +
            its
              .map(
                (id) =>
                  `<button class="it" data-id="${id}" aria-current="${st.sel?.userData.id === id}">${esc(nameOf(byId[id]))}</button>`,
              )
              .join('')
          );
        }).join('') || `<p class="small">${T.none}</p>`;
    }
    $('items').addEventListener('click', (e) => {
      const item = e.target.closest('[data-id]');
      if (item) select(byId[item.dataset.id], true);
    });
    $('q').addEventListener('input', renderList);

    function renderInfo() {
      const el = $('info'),
        p = st.sel;
      $('tabInfo').textContent = p ? T.details : T.overview;
      if (!p) {
        const [mm, g] = T.units,
          comma = ['ru', 'uk', 'es'].includes($('lang').value);
        const measure = (n, inch) => n + ' ' + mm + ' (' + (comma ? inch.replace('.', ',') : inch) + '″)';
        const specs = [
          [T.caliber, '9×19 ' + mm],
          [INFO.barrel.n, measure(119, '4.7')],
          [T.length, measure(216, '8.5')],
          [T.mass, '≈ 944 ' + g],
          [ASM.mag[0], T.capacity],
          [T.action, 'DA/SA · Type G'],
        ];
        el.innerHTML = `<p class="small">${T.intro}</p>
  <h2>${T.specs}</h2><dl class="specs">${specs.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
  <p class="small" id="tri">${T.approx} ${Object.keys(GLB).length === 14 ? '' : T.fallback}</p>
  <details open><summary>${T.how}</summary>
   <p>${T.mechanism}</p>
   <ol>${[1, 2, 3, 4, 5].map((i) => `<li>${T['step' + i]}</li>`).join('')}</ol>
   <button class="sb" data-go="slide">${T.parts} →</button>
  </details>
  <details><summary>${T.controls}</summary><p>${T.help}</p>
  <p class="small">${[
    ['E', T.explode],
    ['X', T.xray],
    ['L', T.labels],
    [T.space, T.cycle],
    ['R', T.reset],
    ['← →', T.parts],
    ['Esc', T.clear],
  ]
    .map(([key, value]) => `<kbd>${key}</kbd> ${value}`)
    .join(' · ')}</p></details>`;
        return;
      }
      const d = p.userData,
        I = INFO[d.info],
        a = ASM[I.a],
        i = ORDER.indexOf(d.id);
      const links = I.l.filter((id) => byId[id] && id !== d.id);
      el.innerHTML = `<div class="kick"><span><i style="display:inline-block;background:${a[1]}"></i> ${a[0]}</span>
 <button data-clear title="${T.clear}" aria-label="${T.clear}">✕</button></div>
 <h2>${esc(nameOf(p))}</h2><p>${esc(I.w)}</p>
 <h3>${T.how}</h3><p>${esc(I.h)}</p>
 <div class="acts">
 ${I.act ? `<button class="bigbtn" data-act="${I.act}">▸ ${I.act === 'cycle' ? T.showCycle : T[I.act]}</button>` : ''}
 <button class="sb" data-focus>${T.focus}</button><button class="sb" data-iso aria-pressed="${st.iso}">${T.isolate}</button>
 </div>
 ${links.length ? `<h3>${T.related}</h3><div class="chips">${links.map((id) => `<button class="chip" data-go="${id}">${esc(nameOf(byId[id]))}</button>`).join('')}</div>` : ''}
 <div class="pn"><button class="sb" data-step="-1">← ${T.prev}</button><span>${i < 0 ? '' : i + 1 + ' / ' + ORDER.length}</span><button class="sb" data-step="1">${T.next} →</button></div>`;
    }

    $('info').addEventListener('click', (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.hasAttribute('data-clear')) {
        const isolated = st.iso;
        select(null);
        if (isolated) refit(st.Et);
      } else if (t.dataset.go) select(byId[t.dataset.go], true);
      else if (t.dataset.act) doAct(t.dataset.act);
      else if (t.hasAttribute('data-focus') && st.sel) focusPart(st.sel);
      else if (t.hasAttribute('data-iso')) {
        st.iso = !st.iso;
        refreshMats();
        renderInfo();
      } else if (t.dataset.step) step(+t.dataset.step);
    });
    function step(dn) {
      const i = ORDER.indexOf(st.sel ? st.sel.userData.id : '');
      const j = ((i < 0 ? (dn > 0 ? -1 : 0) : i) + dn + ORDER.length) % ORDER.length;
      select(byId[ORDER[j]], true);
    }
    function select(p, focus = false) {
      st.sel = p || null;
      olSel.selectedObjects = p ? [p] : [];
      if (!p && st.iso) {
        st.iso = false;
      }
      refreshMats();
      renderInfo();
      renderList();
      showList(false);
      $('info').scrollTop = 0;
      if (focus && matchMedia('(max-width:840px)').matches)
        window.scrollTo({ top: Math.max(0, $('sidebar').offsetTop - innerHeight * 0.54) });
      if (p && p.userData.kind === 'int' && !st.xray && st.E < 0.3) setXray(true);
    }
    function isVisibleDeep(o) {
      while (o) {
        if (!o.visible) return false;
        o = o.parent;
      }
      return true;
    }
    function toast(msg, ms = 3200) {
      const t = $('toast');
      t.textContent = msg;
      t.style.opacity = 1;
      clearTimeout(toast.h);
      toast.h = setTimeout(() => (t.style.opacity = 0), ms);
    }
    function setXray(v) {
      st.xray = v;
      $('tXray').setAttribute('aria-pressed', v);
      gtao.enabled = !v && !isTouch;
      refreshMats();
    }
    function setExplode(v) {
      st.Et = v;
      refit(v);
      if (v > 0) {
        lock.t = -1;
        if (cyc.open) closeCycle();
      }
    }
    function doAct(a) {
      if (a === 'cycle') {
        openCycle(true);
      } else if (a === 'strip') {
        setExplode(0.5);
        $('exp').value = 50;
        $('expV').textContent = T.partial;
      } else if (a === 'lock') {
        if (st.E > 0.01 || st.Et > 0) {
          setExplode(0);
          $('exp').value = 0;
          $('expV').textContent = T.assembled;
        }
        closeCycle();
        dec.t = -1;
        daShot = false;
        lock.t = 0;
        lock.msg = '';
        if (!st.xray) setXray(true);
        if (!st.sel || !['slideStop', 'slideStopSpring', 'follower'].includes(st.sel.userData.id))
          select(byId.slideStop);
      } else if (a === 'decock') {
        if (st.E > 0.01) {
          setExplode(0);
          $('exp').value = 0;
        }
        closeCycle();
        lock.t = -1;
        daShot = false;
        dec.t = 0;
        $('expV').textContent = T.assembled;
        if (!st.xray) setXray(true);
        toast(T.decMsg, 4200);
        if (st.sel == null || !['hammer', 'decockerL', 'decockerR', 'twinSear'].includes(st.sel.userData.id))
          select(byId.decockerL);
      }
    }
    /* Cycle */
    function translateViewer() {
      invalidate();
      $('phs').innerHTML = T.stages
        .map(
          (text, i) =>
            `<button data-ph="${i}" data-number="${i + 1}" aria-label="${text}" title="${text}">${text}</button>`,
        )
        .join('');
      $('expV').textContent = EXN(st.Et);
      setPlay(cyc.play);
      updCycleUI.j = -1;
      if (cyc.open) updCycleUI();
      if (st.hov) $('tip').textContent = nameOf(st.hov);
      for (const [id, el] of Object.entries(lbEls)) el.textContent = shortOf(byId[id]);
      if (dec.t >= 0) toast(T.decMsg);
      if (lock.t >= 0) lock.msg = '';
      renderList();
      renderInfo();
    }
    document.addEventListener('languagechange', () => {
      $('q').value = '';
      translateViewer();
    });
    $('phs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-ph]');
      if (b) {
        cyc.p = PH[+b.dataset.ph][0] + 0.002;
        setPlay(false);
      }
    });
    function setPlay(v) {
      cyc.play = v;
      $('playTx').textContent = v ? T.pause : T.play;
      $('playIco').innerHTML = v
        ? '<rect x="3" y="2" width="3" height="10" fill="currentColor"/><rect x="8" y="2" width="3" height="10" fill="currentColor"/>'
        : '<path d="M3 1.5v11l9-5.5z" fill="currentColor"/>';
    }
    function openCycle(play) {
      lock.t = -1;
      dec.t = -1;
      if (st.Et > 0 || st.E > 0) {
        setExplode(0);
        $('exp').value = 0;
        $('expV').textContent = T.assembled;
      }
      cyc.open = true;
      $('cyc').hidden = false;
      if (!st.xray) setXray(true);
      if (play) {
        if (cyc.p >= 0.999) cyc.p = 0;
        setPlay(true);
      }
    }
    function closeCycle() {
      cyc.open = false;
      cyc.p = 0;
      setPlay(false);
      $('cyc').hidden = true;
    }
    $('fire').onclick = () => {
      if (cyc.open && cyc.play) setPlay(false);
      else openCycle(true);
    };
    $('play').onclick = () => {
      if (cyc.p >= 0.999) cyc.p = 0;
      setPlay(!cyc.play);
    };
    $('cycClose').onclick = closeCycle;
    $('speed').onchange = (e) => (cyc.speed = +e.target.value);
    $('scrub').addEventListener('input', (e) => {
      cyc.p = e.target.value / 1000;
      setPlay(false);
    });
    function updCycleUI() {
      $('scrub').value = Math.round(cyc.p * 1000);
      const i = PH.findIndex((ph) => cyc.p >= ph[0] && cyc.p < ph[1]),
        j = i < 0 ? PH.length - 1 : i;
      if (updCycleUI.j !== j || updCycleUI.da !== daShot) {
        updCycleUI.j = j;
        updCycleUI.da = daShot;
        $('cap').innerHTML = `<b>${j + 1}/9 · ${T.stages[j]}</b>${phaseText(j)}`;
        document.querySelectorAll('.phs button').forEach((b, k) => b.classList.toggle('on', k === j));
      }
    }
    /* Exploded view */
    const EXN = (v) => (v < 0.08 ? T.assembled : v < 0.62 ? T.partial : T.full);
    $('exp').addEventListener('input', (e) => {
      const v = e.target.value / 100;
      st.Et = v;
      st.E = v;
      if (v > 0) {
        lock.t = -1;
        dec.t = -1;
      }
      $('expV').textContent = EXN(v);
      if (v > 0 && cyc.open) closeCycle();
    });
    $('exp').addEventListener('change', (e) => refit(e.target.value / 100));
    /* Toggles */
    $('tXray').onclick = () => setXray(!st.xray);
    $('tLab').onclick = () => {
      st.labels = !st.labels;
      $('tLab').setAttribute('aria-pressed', st.labels);
      refit(st.Et);
    };
    $('tSch').onclick = () => {
      st.scheme = !st.scheme;
      $('tSch').setAttribute('aria-pressed', st.scheme);
      refreshMats();
    };
    $('tRot').onclick = () => {
      controls.autoRotate = !controls.autoRotate;
      if (controls.autoRotate) markView(null);
      $('tRot').setAttribute('aria-pressed', controls.autoRotate);
    };
    $('expand').onclick = () => {
      const wide = $('app').classList.toggle('wide'),
        button = $('expand');
      button.dataset.label = wide ? 'collapse' : 'expand';
      button.setAttribute('aria-pressed', wide);
      button.title = T[button.dataset.label];
      button.setAttribute('aria-label', button.title);
    };
    document.querySelectorAll('[data-view]').forEach((b) => (b.onclick = () => viewDir(b.dataset.view)));
    $('zin').onclick = () => zoom(0.72);
    $('zout').onclick = () => zoom(1.38);
    $('reset').onclick = () => viewDir('iso');
    addEventListener('keydown', (e) => {
      if (e.target.matches('input,select,textarea')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.code?.startsWith('Key') ? e.code.slice(3).toLowerCase() : e.key.toLowerCase();
      if (k === 'e') {
        const v = st.Et < 0.25 ? 0.5 : st.Et < 0.75 ? 1 : 0;
        $('exp').value = v * 100;
        $('expV').textContent = EXN(v);
        setExplode(v);
      } else if (k === 'x') setXray(!st.xray);
      else if (k === 'l') $('tLab').click();
      else if (k === ' ' && !e.target.matches('button')) {
        e.preventDefault();
        $('fire').click();
      } else if (k === 'r') viewDir('iso');
      else if (k === 'arrowright') step(1);
      else if (k === 'arrowleft') step(-1);
      else if (k === 'escape') {
        if ($('app').classList.contains('wide')) $('expand').click();
        else select(null);
      }
    });
    /* Pointer input */
    const ray = new THREE.Raycaster(),
      ndc = new THREE.Vector2();
    let down = null,
      hovQ = null;
    function pick(ev) {
      const r = canvas.getBoundingClientRect();
      ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, (-(ev.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hits = ray.intersectObjects(pickables, false);
      for (const h of hits) {
        if (h.object.material.opacity < 0.4) continue;
        if (!isVisibleDeep(h.object)) continue;
        return h.object.userData.part;
      }
      return null;
    }
    canvas.addEventListener('pointerdown', (e) => {
      down = { x: e.clientX, y: e.clientY };
      if (controls.autoRotate) {
        controls.autoRotate = false;
        $('tRot').setAttribute('aria-pressed', false);
      }
    });
    canvas.addEventListener('pointerup', (e) => {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) {
        const p = pick(e);
        select(p);
      }
      down = null;
    });
    canvas.addEventListener('dblclick', (e) => {
      const p = pick(e);
      if (p) {
        select(p);
        focusPart(p);
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      hovQ = e;
    });
    canvas.addEventListener('pointerleave', () => {
      hovQ = null;
      st.hov = null;
      olHov.selectedObjects = [];
      $('tip').style.opacity = 0;
    });
    function doHover() {
      if (!hovQ) return;
      const e = hovQ;
      hovQ = null;
      const p = pick(e);
      st.hov = p;
      olHov.selectedObjects = p && p !== st.sel ? [p] : [];
      const t = $('tip');
      if (p) {
        const r = view.getBoundingClientRect();
        t.textContent = nameOf(p);
        t.style.left = Math.min(e.clientX - r.left, r.width - t.offsetWidth - 16) + 'px';
        t.style.top = Math.min(e.clientY - r.top, r.height - t.offsetHeight - 16) + 'px';
        t.style.opacity = 1;
        canvas.style.cursor = 'pointer';
      } else {
        t.style.opacity = 0;
        canvas.style.cursor = '';
      }
    }
    /* Callouts */
    const lbEls = {};
    const svg = $('leaders'),
      labelsEl = $('labels');
    labelsEl.addEventListener('click', (e) => {
      const b = e.target.closest('.lb');
      if (b) select(byId[b.dataset.id]);
    });
    function lbEl(p) {
      const id = p.userData.id;
      if (!lbEls[id]) {
        const d = document.createElement('button');
        d.className = 'lb';
        d.dataset.id = id;
        d.textContent = shortOf(p);
        labelsEl.appendChild(d);
        lbEls[id] = d;
      }
      return lbEls[id];
    }
    const camDir = V();
    function layoutLabels() {
      const W = view.clientWidth,
        H = view.clientHeight;
      camera.getWorldDirection(camDir);
      const want = [];
      if (st.labels)
        for (const p of parts) {
          const d = p.userData;
          if (!d.label || !isVisibleDeep(p)) continue;
          if (st.iso && st.sel && p !== st.sel) continue;
          if (d.kind === 'int' && !st.xray && st.E < 0.3) continue;
          if (d.side && st.E < 0.6 && camDir.z * d.side > 0.25) continue;
          if (d.id === 'r0' && cyc.open && cyc.p >= 0.62) continue;
          want.push(p);
        }
      if (st.sel && !want.includes(st.sel)) want.push(st.sel);
      const items = [];
      for (const p of want) {
        const v = p.localToWorld(p.userData.anchorL.clone()).project(camera);
        if (v.z > 1 || v.z < -1) continue;
        items.push({ p, x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H });
      }
      let html = '';
      const used = new Set();
      if (items.length) {
        const single = items.length === 1;
        const cx = items.reduce((a, b) => a + b.x, 0) / items.length;
        const L = items.filter((i) => i.x < cx),
          R = items.filter((i) => i.x >= cx);
        const compact = W < 620 && !single,
          gap = compact ? 46 : 29;
        const pad = 28,
          top = gap * 0.6,
          bot = H - top;
        for (const [side, arr] of [
          [-1, L],
          [1, R],
        ]) {
          if (!arr.length) continue;
          arr.sort((a, b) => a.y - b.y);
          const max = Math.max(1, 1 + Math.floor((bot - top) / gap));
          if (arr.length > max) {
            // Spread the available labels across the full height and keep the selection visible.
            const selected = arr.find((item) => item.p === st.sel);
            const subset = Array.from(
              { length: max },
              (_, i) => arr[Math.round((i * (arr.length - 1)) / Math.max(1, max - 1))],
            );
            if (selected && !subset.includes(selected)) {
              const closest = subset.reduce((a, b) =>
                Math.abs(a.y - selected.y) < Math.abs(b.y - selected.y) ? a : b,
              );
              subset[subset.indexOf(closest)] = selected;
            }
            arr.splice(0, arr.length, ...subset);
          }
          const col = single
            ? arr[0].x + (arr[0].x > W * 0.62 ? -60 : 60) * 1
            : side < 0
              ? Math.min(...arr.map((i) => i.x)) - pad
              : Math.max(...arr.map((i) => i.x)) + pad;
          const sd = single ? (arr[0].x > W * 0.62 ? -1 : 1) : side;
          for (const it of arr) it.ly = single ? it.y - 34 : it.y;
          for (let i = 1; i < arr.length; i++) arr[i].ly = Math.max(arr[i].ly, arr[i - 1].ly + gap);
          const over = arr[arr.length - 1].ly - bot;
          if (over > 0) for (const it of arr) it.ly -= over;
          if (arr[0].ly < top) {
            const sh = top - arr[0].ly;
            for (const it of arr) it.ly += sh;
          }
          for (const it of arr) {
            const el = lbEl(it.p);
            used.add(it.p.userData.id);
            el.classList.toggle('on', it.p === st.sel);
            el.style.display = 'block';
            el.title = nameOf(it.p);
            el.classList.toggle('compact', compact);
            el.setAttribute('aria-label', el.title);
            const w = el.offsetWidth,
              h = el.offsetHeight;
            let lx = sd < 0 ? col - w : col;
            lx = compact ? (sd < 0 ? 5 : W - w - 5) : cl(lx, 6, W - w - 6);
            el.style.transform = `translate(${lx}px,${it.ly - h / 2}px)`;
            const ex = sd < 0 ? lx + w : lx,
              elx = ex - sd * 14;
            const sel = it.p === st.sel;
            html += `<path d="M${it.x},${it.y}L${elx},${it.ly}L${ex},${it.ly}" fill="none" stroke="${sel ? 'var(--acc)' : 'var(--ink)'}" stroke-opacity="${sel ? 1 : 0.55}" stroke-width="${sel ? 1.6 : 1}"/><circle cx="${it.x}" cy="${it.y}" r="${sel ? 3.5 : 2.6}" fill="${sel ? 'var(--acc)' : 'var(--ink)'}"/>`;
          }
        }
      }
      svg.innerHTML = html;
      for (const id in lbEls) if (!used.has(id)) lbEls[id].style.display = 'none';
    }

    /* Drawing loop */
    let resized = false;
    function resize() {
      const w = view.clientWidth,
        h = view.clientHeight;
      if (!w || !h) return;
      invalidate();
      const oldAspect = camera.aspect;
      // Bound the multisampled render targets on large and high-DPI displays.
      const ratio = qualityFor(w, h);
      if (ratio !== renderer.getPixelRatio()) {
        renderer.setPixelRatio(ratio);
        composer.setPixelRatio(ratio);
      }
      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (resized && !st.iso && Math.abs(oldAspect - camera.aspect) > 0.001) {
        if (fly.t < 1) frameAt(fly.o1.clone().normalize(), st.Et, 0.35);
        else refit(st.Et);
      }
      resized = true;
    }
    new ResizeObserver(resize).observe(view);
    resize();
    // Keep orbit damping responsive without continually drawing an idle model.
    controls.addEventListener('change', invalidate);
    for (const type of [
      'click',
      'input',
      'change',
      'keydown',
      'pointerup',
      'pointerleave',
      'webglcontextrestored',
    ]) {
      document.addEventListener(type, invalidate, true);
    }
    let lastT = performance.now();
    function tick() {
      const now = performance.now(),
        dt = Math.min((now - lastT) / 1000, 0.05);
      lastT = now;
      controls.update();
      if (
        !dirty &&
        !hovQ &&
        fly.t >= 1 &&
        st.E === st.Et &&
        !cyc.play &&
        dec.t < 0 &&
        lock.t < 0 &&
        !controls.autoRotate
      )
        return;
      dirty = false;
      if (st.E !== st.Et) {
        st.E += (st.Et - st.E) * Math.min(1, dt * 4.5);
        if (Math.abs(st.E - st.Et) < 0.002) st.E = st.Et;
      }
      if (cyc.open && cyc.play) {
        cyc.p += (dt * cyc.speed) / cyc.dur;
        if (cyc.p >= 1) {
          cyc.p -= 1;
          if (daShot) daShot = false;
        }
      }
      if (dec.t >= 0) {
        dec.t += dt / 2.4;
        if (dec.t >= 1) {
          dec.t = -1;
          daShot = true;
        }
      }
      if (lock.t >= 0) {
        lock.t += dt / 6;
        const m = lock.t < 0.22 ? T.lock1 : lock.t < 0.7 ? T.lock2 : T.lock3;
        if (m !== lock.msg) {
          lock.msg = m;
          toast(m, 2600);
        }
        if (lock.t >= 1) {
          lock.t = -1;
          clearTimeout(toast.h);
          $('toast').style.opacity = 0;
        } else {
          clearTimeout(toast.h);
          toast.h = setTimeout(() => ($('toast').style.opacity = 0), 900);
        }
      }
      if (fly.t < 1) {
        fly.t = Math.min(1, fly.t + dt / fly.d);
        flyStep(eIO(fly.t));
      }
      pose();
      if (cyc.open) updCycleUI();
      camera.lookAt(controls.target);
      camera.updateMatrixWorld();
      doHover();
      layoutLabels();
      ground.visible = !st.iso && camera.position.y > ground.position.y && st.E < 0.01;
      composer.render();
    }
    /* Startup */
    translateViewer();
    {
      const b = rigBox(0),
        c = b.getCenter(V()),
        r = b.getBoundingSphere(new THREE.Sphere()).radius * 0.9;
      const d = fitDist(r);
      camera.position.copy(c).addScaledVector(V(-0.15, 0.2, -1).normalize(), d * 1.25);
      controls.target.copy(c);
      camera.lookAt(c);
      viewDir('iso', 0);
      flyStep(1);
      fly.t = 1;
    }
    controls.autoRotate = false;
    renderer.setAnimationLoop(tick);
    window.__run = true;
    window.__buildMs = Math.round(performance.now() - window.__t0);
    loadEl.remove();
    window.__dbg = {
      pickables,
      lock,
      fly,
      st,
      cyc,
      byId,
      camera,
      controls,
      select,
      setExplode,
      openCycle,
      setXray,
      doAct,
      pose,
      renderer,
      viewDir,
    };
  } catch (err) {
    console.error(err);
    showError();
  }
})();
