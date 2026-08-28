class Basic3d {
  constructor() {
    this.app = null;
    this.blobMesh = null;
    this.blobMaterial = null;
    this.satelliteBlobs = [];
    this.spores = null;
    this.clock = null;
    this.currentTheme = 0;
    this.pointer = { x: 0, y: 0 };
    this.noiseSpeed = 0.9;
    this.noiseStrength = 0.55;
    this.frequency = 1.3;
    this.pulseTrigger = 0.0;
    this.cleanupFns = [];
  }

  _getThemes() {
    return [
      {
        name: "Cosmic Nebula",
        colorA: [0.08, 0.02, 0.28], // deep violet
        colorB: [0.98, 0.12, 0.62], // hot magenta
        colorC: [0.0, 0.96, 0.99],  // neon cyan
        rimColor: [1.0, 0.85, 1.0],
        glowColor: [0.5, 0.08, 0.8]
      },
      {
        name: "Radioactive Slime",
        colorA: [0.01, 0.16, 0.04], // deep toxic green
        colorB: [0.38, 0.98, 0.08], // acid lime
        colorC: [0.98, 0.98, 0.15], // bright yellow
        rimColor: [0.85, 1.0, 0.5],
        glowColor: [0.15, 0.85, 0.2]
      },
      {
        name: "Magma Core",
        colorA: [0.22, 0.01, 0.01], // burnt magma
        colorB: [0.98, 0.22, 0.02], // blazing lava
        colorC: [1.0, 0.88, 0.12],  // solar gold
        rimColor: [1.0, 0.92, 0.4],
        glowColor: [0.9, 0.15, 0.0]
      },
      {
        name: "Liquid Chrome",
        colorA: [0.08, 0.1, 0.16],  // deep steel
        colorB: [0.72, 0.82, 0.96], // chrome silver
        colorC: [0.98, 0.99, 1.0],  // specular highlight
        rimColor: [1.0, 0.65, 0.95],
        glowColor: [0.2, 0.5, 0.85]
      },
      {
        name: "Abyssal Jelly",
        colorA: [0.01, 0.04, 0.2],  // midnight ocean
        colorB: [0.0, 0.82, 0.88],  // electric teal
        colorC: [0.7, 0.28, 0.98],  // bio purple
        rimColor: [0.65, 1.0, 0.95],
        glowColor: [0.0, 0.5, 0.9]
      }
    ];
  }

  _createBlobMaterial(initialThemeIndex = 0) {
    const THREE = this.app.THREE;
    const themes = this._getThemes();
    const t = themes[initialThemeIndex % themes.length];

    const uniforms = {
      uTime: { value: 0 },
      uNoiseSpeed: { value: this.noiseSpeed },
      uNoiseStrength: { value: this.noiseStrength },
      uFrequency: { value: this.frequency },
      uPulse: { value: 0.0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uColorA: { value: new THREE.Color(...t.colorA) },
      uColorB: { value: new THREE.Color(...t.colorB) },
      uColorC: { value: new THREE.Color(...t.colorC) },
      uRimColor: { value: new THREE.Color(...t.rimColor) },
      uGlowColor: { value: new THREE.Color(...t.glowColor) },
      uLightPos: { value: new THREE.Vector3(4.0, 6.0, 4.0) }
    };

    const vertexShader = `
      uniform float uTime;
      uniform float uNoiseSpeed;
      uniform float uNoiseStrength;
      uniform float uFrequency;
      uniform float uPulse;
      uniform vec2 uPointer;

      varying vec3 vNormal;
      varying vec3 vPosition;
      varying vec3 vWorldPosition;
      varying vec3 vViewDir;
      varying float vDisplacement;

      // 3D Simplex Noise
      vec4 permute(vec4 x){return mod(((x*34.0)+1.0)*x, 289.0);}
      vec4 taylorInvSqrt(vec4 r){return 1.79284291400159 - 0.85373472095314 * r;}

      float snoise(vec3 v){
        const vec2  C = vec2(1.0/6.0, 1.0/3.0);
        const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);

        vec3 i  = floor(v + dot(v, C.yyy));
        vec3 x0 = v - i + dot(i, C.xxx);

        vec3 g = step(x0.yzx, x0.xyz);
        vec3 l = 1.0 - g;
        vec3 i1 = min( g.xyz, l.zxy );
        vec3 i2 = max( g.xyz, l.zxy );

        vec3 x1 = x0 - i1 + 1.0 * C.xxx;
        vec3 x2 = x0 - i2 + 2.0 * C.xxx;
        vec3 x3 = x0 - 1.0 + 3.0 * C.xxx;

        i = mod(i, 289.0);
        vec4 p = permute( permute( permute(
                   i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
                 + i.y + vec4(0.0, i1.y, i2.y, 1.0 ))
                 + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));

        float n_ = 0.142857142857;
        vec3  ns = n_ * D.wyz - D.xzx;

        vec4 j = p - 49.0 * floor(p * ns.z * ns.z);

        vec4 x_ = floor(j * ns.z);
        vec4 y_ = floor(j - 7.0 * x_);

        vec4 x = x_ * ns.x + ns.yyyy;
        vec4 y = y_ * ns.x + ns.yyyy;
        vec4 h = 1.0 - abs(x) - abs(y);

        vec4 b0 = vec4( x.xy, y.xy );
        vec4 b1 = vec4( x.zw, y.zw );

        vec4 s0 = floor(b0)*2.0 + 1.0;
        vec4 s1 = floor(b1)*2.0 + 1.0;
        vec4 sh = -step(h, vec4(0.0));

        vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
        vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;

        vec3 p0 = vec3(a0.xy,h.x);
        vec3 p1 = vec3(a0.zw,h.y);
        vec3 p2 = vec3(a1.xy,h.z);
        vec3 p3 = vec3(a1.zw,h.w);

        vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
        p0 *= norm.x;
        p1 *= norm.y;
        p2 *= norm.z;
        p3 *= norm.w;

        vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
        m = m * m;
        return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1),
                                      dot(p2,x2), dot(p3,x3) ) );
      }

      float getBlobDisplacement(vec3 p) {
        float t = uTime * uNoiseSpeed;
        float n1 = snoise(p * uFrequency + vec3(0.0, t * 0.4, t * 0.3));
        float n2 = snoise(p * (uFrequency * 2.2) - vec3(t * 0.5, 0.0, t * 0.2)) * 0.5;
        float n3 = snoise(p * (uFrequency * 4.0) + vec3(t * 0.2, t * 0.6, 0.0)) * 0.25;

        // Dynamic shockwave ripple wave
        float dist = length(p);
        float pulseWave = sin(dist * 10.0 - uTime * 12.0) * uPulse * 0.6;
        float totalNoise = (n1 + n2 + n3) * uNoiseStrength + pulseWave;
        return totalNoise;
      }

      void main() {
        vPosition = position;
        float disp = getBlobDisplacement(position);
        vDisplacement = disp;

        vec3 newPos = position + normal * disp;

        // Finite-differences normal reconstruction
        float eps = 0.02;
        vec3 tangent = normalize(cross(normal, vec3(0.0, 1.0, 0.001)));
        vec3 bitangent = cross(normal, tangent);
        vec3 p1 = (position + tangent * eps) + normal * getBlobDisplacement(position + tangent * eps);
        vec3 p2 = (position + bitangent * eps) + normal * getBlobDisplacement(position + bitangent * eps);
        vec3 calculatedNormal = normalize(cross(p1 - newPos, p2 - newPos));

        vNormal = normalize(normalMatrix * calculatedNormal);
        vec4 worldPos = modelMatrix * vec4(newPos, 1.0);
        vWorldPosition = worldPos.xyz;
        vViewDir = normalize(cameraPosition - worldPos.xyz);

        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `;

    const fragmentShader = `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform vec3 uColorC;
      uniform vec3 uRimColor;
      uniform vec3 uGlowColor;
      uniform vec3 uLightPos;

      varying vec3 vNormal;
      varying vec3 vPosition;
      varying vec3 vWorldPosition;
      varying vec3 vViewDir;
      varying float vDisplacement;

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vViewDir);
        vec3 L = normalize(uLightPos - vWorldPosition);
        vec3 H = normalize(L + V);

        // Diffuse & Specular highlights
        float diff = max(dot(N, L), 0.0);
        float spec = pow(max(dot(N, H), 0.0), 28.0);

        // Iridescent Fresnel rim
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.2);

        // Chromatic undulation blending based on displacement depth
        float factor = clamp((vDisplacement * 1.6) + (vPosition.y * 0.35) + 0.5, 0.0, 1.0);
        vec3 baseColor = mix(uColorA, uColorB, smoothstep(0.0, 0.55, factor));
        baseColor = mix(baseColor, uColorC, smoothstep(0.45, 1.0, factor));

        // Subsurface pulsation
        float heartbeat = 0.5 + 0.5 * sin(uTime * 4.0);
        vec3 internalGlow = uGlowColor * (0.35 + 0.4 * heartbeat) * smoothstep(-0.25, 0.5, -vDisplacement);

        // Holographic rainbow dispersion
        vec3 rainbow = vec3(
          sin(fresnel * 3.1415 + 0.0),
          sin(fresnel * 3.1415 + 2.094),
          sin(fresnel * 3.1415 + 4.188)
        ) * 0.5 + 0.5;

        vec3 finalColor = baseColor * (diff * 0.65 + 0.35);
        finalColor += internalGlow;
        finalColor += uRimColor * fresnel * 0.85;
        finalColor += rainbow * (fresnel * fresnel * 0.6);
        finalColor += vec3(1.0) * spec * 0.85;

        gl_FragColor = vec4(finalColor, 1.0);
      }
    `;

    return new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      wireframe: false,
    });
  }

  _setAllUniforms(paramName, value) {
    if (this.blobMaterial && this.blobMaterial.uniforms && this.blobMaterial.uniforms[paramName]) {
      this.blobMaterial.uniforms[paramName].value = value;
    }
    this.satelliteBlobs.forEach((b) => {
      if (b.material && b.material.uniforms && b.material.uniforms[paramName]) {
        b.material.uniforms[paramName].value = value;
      }
    });
  }

  _buildEntities() {
    const THREE = this.app.THREE;
    const scene = this.app.scene;

    // Main Mega-Blob
    const blobGeo = new THREE.IcosahedronGeometry(1.2, 70);
    this.blobMaterial = this._createBlobMaterial(this.currentTheme);
    this.blobMesh = new THREE.Mesh(blobGeo, this.blobMaterial);
    this.blobMesh.position.set(0, 0, 0);
    scene.add(this.blobMesh);

    // Orbiting Satellite Bloblets
    this.satelliteBlobs = [];
    const numSatellites = 5;
    for (let i = 0; i < numSatellites; i++) {
      const miniGeo = new THREE.IcosahedronGeometry(0.24, 30);
      const miniMat = this._createBlobMaterial(this.currentTheme);
      const miniBlob = new THREE.Mesh(miniGeo, miniMat);

      miniBlob.userData = {
        radius: 1.8 + i * 0.35,
        speed: 0.6 + i * 0.25,
        tilt: (i * Math.PI) / 3,
        offset: (i * Math.PI * 2) / numSatellites,
      };

      scene.add(miniBlob);
      this.satelliteBlobs.push(miniBlob);
    }

    // Drifting Bioluminescent Spores
    const sporeCount = 220;
    const sporeGeo = new THREE.BufferGeometry();
    const sporePos = new Float32Array(sporeCount * 3);
    const sporeColors = new Float32Array(sporeCount * 3);

    for (let i = 0; i < sporeCount; i++) {
      const r = 1.8 + Math.random() * 2.8;
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.5) * Math.PI;

      sporePos[i * 3 + 0] = r * Math.cos(theta) * Math.cos(phi);
      sporePos[i * 3 + 1] = r * Math.sin(phi);
      sporePos[i * 3 + 2] = r * Math.sin(theta) * Math.cos(phi);

      sporeColors[i * 3 + 0] = 0.3 + Math.random() * 0.7;
      sporeColors[i * 3 + 1] = 0.7 + Math.random() * 0.3;
      sporeColors[i * 3 + 2] = 0.9 + Math.random() * 0.1;
    }

    sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePos, 3));
    sporeGeo.setAttribute('color', new THREE.BufferAttribute(sporeColors, 3));

    const sporeMat = new THREE.PointsMaterial({
      size: 0.055,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
    });

    this.spores = new THREE.Points(sporeGeo, sporeMat);
    scene.add(this.spores);
  }

  _applyTheme(index) {
    const themes = this._getThemes();
    this.currentTheme = ((index % themes.length) + themes.length) % themes.length;
    const t = themes[this.currentTheme];

    const updateMat = (mat) => {
      if (!mat || !mat.uniforms) return;
      mat.uniforms.uColorA.value.setRGB(t.colorA[0], t.colorA[1], t.colorA[2]);
      mat.uniforms.uColorB.value.setRGB(t.colorB[0], t.colorB[1], t.colorB[2]);
      mat.uniforms.uColorC.value.setRGB(t.colorC[0], t.colorC[1], t.colorC[2]);
      mat.uniforms.uRimColor.value.setRGB(t.rimColor[0], t.rimColor[1], t.rimColor[2]);
      mat.uniforms.uGlowColor.value.setRGB(t.glowColor[0], t.glowColor[1], t.glowColor[2]);
    };

    if (this.blobMaterial) updateMat(this.blobMaterial);
    this.satelliteBlobs.forEach((b) => updateMat(b.material));

    if (this.spores && this.spores.material) {
      this.spores.material.color.setRGB(t.rimColor[0], t.rimColor[1], t.rimColor[2]);
    }
  }

  _setupUI() {
    const makeEl = typeof makeElement !== 'undefined' ? makeElement : (typeof LunoUIComponents !== 'undefined' ? LunoUIComponents.makeElement : null);
    if (!makeEl) return;

    const feedback = makeEl(
      'div',
      { style: { marginTop: '8px', fontSize: '11px', color: '#00f2fe', fontFamily: 'monospace', textAlign: 'center' } },
      '✦ Cosmic Nebula Active'
    );

    const btnTheme = makeEl(
      'button',
      {
        style: {
          display: 'block',
          width: '100%',
          padding: '8px',
          background: 'linear-gradient(135deg, #a371f7, #ff2d55)',
          color: '#fff',
          border: 'none',
          borderRadius: '5px',
          fontWeight: 'bold',
          cursor: 'pointer',
          fontFamily: 'monospace',
          fontSize: '11px',
          boxShadow: '0 2px 8px rgba(163,113,247,0.3)',
        },
      },
      '🎨 Cycle Palette (Theme)'
    );
    btnTheme.onpointerdown = (e) => e.stopPropagation();
    btnTheme.onmousedown = (e) => e.stopPropagation();
    btnTheme.onclick = (e) => {
      e.stopPropagation();
      this._applyTheme(this.currentTheme + 1);
      const theme = this._getThemes()[this.currentTheme];
      feedback.textContent = '✦ ' + theme.name + ' Active';
    };

    const btnShockwave = makeEl(
      'button',
      {
        style: {
          display: 'block',
          width: '100%',
          padding: '8px',
          background: '#238636',
          color: '#fff',
          border: 'none',
          borderRadius: '5px',
          fontWeight: 'bold',
          cursor: 'pointer',
          fontFamily: 'monospace',
          fontSize: '11px',
          marginTop: '4px',
        },
      },
      '💥 Trigger Shockwave Pulse'
    );
    btnShockwave.onpointerdown = (e) => e.stopPropagation();
    btnShockwave.onmousedown = (e) => e.stopPropagation();
    btnShockwave.onclick = (e) => {
      e.stopPropagation();
      this.pulseTrigger = 1.0;
      feedback.textContent = '⚡ Ripple Pulse Discharged!';
    };

    // Preset quick buttons
    const presetRow = makeEl('div', {
      style: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '4px', marginTop: '4px' }
    });

    const createPresetBtn = (label, speed, spikiness, freq, msg) => {
      const b = makeEl('button', {
        style: {
          padding: '5px 2px',
          background: '#21262d',
          color: '#c9d1d9',
          border: '1px solid #30363d',
          borderRadius: '4px',
          cursor: 'pointer',
          fontSize: '10px',
          fontFamily: 'monospace',
        }
      }, label);
      b.onpointerdown = (e) => e.stopPropagation();
      b.onmousedown = (e) => e.stopPropagation();
      b.onclick = (e) => {
        e.stopPropagation();
        this.noiseSpeed = speed;
        this.noiseStrength = spikiness;
        this.frequency = freq;
        this._setAllUniforms('uNoiseSpeed', speed);
        this._setAllUniforms('uNoiseStrength', spikiness);
        this._setAllUniforms('uFrequency', freq);

        const s1 = document.getElementById('slider-Speed');
        if (s1) { s1.value = String(speed); s1.parentElement.previousElementSibling.children[1].textContent = speed.toFixed(2); }
        const s2 = document.getElementById('slider-Spikiness');
        if (s2) { s2.value = String(spikiness); s2.parentElement.previousElementSibling.children[1].textContent = spikiness.toFixed(2); }
        const s3 = document.getElementById('slider-ChaosFreq');
        if (s3) { s3.value = String(freq); s3.parentElement.previousElementSibling.children[1].textContent = freq.toFixed(2); }

        feedback.textContent = 'Preset: ' + msg;
      };
      return b;
    };

    presetRow.appendChild(createPresetBtn('🌀 Smooth', 0.4, 0.25, 0.8, 'Smooth Liquid'));
    presetRow.appendChild(createPresetBtn('⚡ Spiky', 1.2, 0.85, 2.2, 'Spiky Tentacles'));
    presetRow.appendChild(createPresetBtn('👾 Chaos', 2.0, 1.1, 3.2, 'Hyper Chaos'));

    // Interactive Sliders
    const createSlider = (label, min, max, step, initialVal, onChange) => {
      const id = 'slider-' + label.replace(/\s+/g, '');
      const lbl = makeEl(
        'div',
        { style: { fontSize: '11px', color: '#c9d1d9', display: 'flex', justifyContent: 'space-between', marginTop: '6px' } },
        [makeEl('span', label), makeEl('span', { style: { color: '#58a6ff', fontWeight: 'bold' } }, initialVal.toFixed(2))]
      );
      const slider = makeEl('input', {
        type: 'range',
        id: id,
        min: String(min),
        max: String(max),
        step: String(step),
        value: String(initialVal),
        style: { width: '100%', accentColor: '#00f2fe', cursor: 'pointer', display: 'block', margin: '3px 0' },
      });

      const handleValueChange = (e) => {
        const val = parseFloat(e.target.value);
        lbl.children[1].textContent = val.toFixed(2);
        onChange(val);
      };

      slider.onpointerdown = (e) => e.stopPropagation();
      slider.onmousedown = (e) => e.stopPropagation();
      slider.ontouchstart = (e) => e.stopPropagation();
      slider.oninput = handleValueChange;
      slider.onchange = handleValueChange;

      return makeEl('div', { style: { marginTop: '2px' } }, [lbl, makeEl('div', {}, [slider])]);
    };

    const speedSlider = createSlider('Speed', 0.05, 3.5, 0.05, this.noiseSpeed, (v) => {
      this.noiseSpeed = v;
      this._setAllUniforms('uNoiseSpeed', v);
    });

    const spikinessSlider = createSlider('Spikiness', 0.05, 1.4, 0.05, this.noiseStrength, (v) => {
      this.noiseStrength = v;
      this._setAllUniforms('uNoiseStrength', v);
    });

    const freqSlider = createSlider('Chaos Freq', 0.3, 4.0, 0.1, this.frequency, (v) => {
      this.frequency = v;
      this._setAllUniforms('uFrequency', v);
    });

    // Wireframe Toggle
    const wireframeChk = makeEl('input', {
      type: 'checkbox',
      id: 'wireframeToggle',
      checked: false,
    });
    wireframeChk.onpointerdown = (e) => e.stopPropagation();
    wireframeChk.onmousedown = (e) => e.stopPropagation();

    const wireframeLbl = makeEl(
      'label',
      { htmlFor: 'wireframeToggle', style: { marginLeft: '6px', color: '#c9d1d9', fontSize: '11px', fontFamily: 'monospace', cursor: 'pointer' } },
      'Wireframe Hologram'
    );
    wireframeChk.onchange = () => {
      if (this.blobMesh && this.blobMesh.material) {
        this.blobMesh.material.wireframe = wireframeChk.checked;
      }
      this.satelliteBlobs.forEach((b) => {
        if (b.material) b.material.wireframe = wireframeChk.checked;
      });
      feedback.textContent = wireframeChk.checked ? 'Wireframe Hologram ON' : 'Surface Shading ON';
    };

    const wireframeDiv = makeEl(
      'div',
      { style: { marginTop: '8px', display: 'flex', alignItems: 'center' } },
      [wireframeChk, wireframeLbl]
    );

    const content = makeEl(
      'div',
      {
        style: {
          display: 'flex',
          flexDirection: 'column',
          gap: '3px',
          userSelect: 'none',
          padding: '2px'
        },
      },
      [btnTheme, btnShockwave, presetRow, speedSlider, spikinessSlider, freqSlider, wireframeDiv, feedback]
    );

    content.onpointerdown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON') {
        e.stopPropagation();
      }
    };

    if (typeof UITools !== 'undefined' && typeof UITools.makeDialog === 'function') {
      this.controlsDialog = UITools.makeDialog({
        env: this.env,
        title: '🧬 Bio-Blob Controls',
        contentElement: content,
        size: [240, 310],
        position: [14, 18],
      });
    }
  }

  _setupInteractivity() {
    if (!this.app || !this.app.renderer) return;

    const onPointerMove = (event) => {
      const rect = this.app.renderer.domElement.getBoundingClientRect();
      this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      this._setAllUniforms('uPointer', new this.app.THREE.Vector2(this.pointer.x, this.pointer.y));
    };

    const onPointerDown = (event) => {
      if (event.target === this.app.renderer.domElement) {
        this.pulseTrigger = 1.0;
      }
    };

    const dom = this.app.renderer.domElement;
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerdown', onPointerDown);

    this.cleanupFns.push(() => {
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerdown', onPointerDown);
    });

    const originalOnUpdate = this.app.onUpdateCallback;
    this.app.onUpdateCallback = () => {
      if (originalOnUpdate) originalOnUpdate();
      this._updateBlobAnimation();
    };
  }

  _updateBlobAnimation() {
    const elapsedTime = this.clock ? this.clock.getElapsedTime() : performance.now() * 0.001;

    // Decay shockwave pulse smoothly
    if (this.pulseTrigger > 0.001) {
      this.pulseTrigger *= 0.94;
    } else {
      this.pulseTrigger = 0.0;
    }

    // Propagate time and pulse values
    this._setAllUniforms('uTime', elapsedTime);
    this._setAllUniforms('uPulse', this.pulseTrigger);

    // Axial rotation of mega-blob
    if (this.blobMesh) {
      this.blobMesh.rotation.y = elapsedTime * 0.15;
      this.blobMesh.rotation.x = Math.sin(elapsedTime * 0.12) * 0.18;
    }

    // Orbit satellites
    this.satelliteBlobs.forEach((blob) => {
      const data = blob.userData;
      const angle = elapsedTime * data.speed + data.offset;
      const r = data.radius + Math.sin(elapsedTime * 1.5 + data.offset) * 0.25;

      blob.position.x = r * Math.cos(angle);
      blob.position.y = Math.sin(angle * 2.0 + data.tilt) * 0.65;
      blob.position.z = r * Math.sin(angle);
    });

    // Orbit Spores
    if (this.spores) {
      this.spores.rotation.y = elapsedTime * 0.06;
      this.spores.rotation.z = Math.sin(elapsedTime * 0.04) * 0.1;
    }
  }

  destroy() {
    this.destroyed = true;

    if (Array.isArray(this.cleanupFns)) {
      for (const cleanup of this.cleanupFns.splice(0)) {
        try {
          cleanup();
        } catch (error) {}
      }
    }

    if (this.controlsDialog && typeof this.controlsDialog.close === 'function') {
      try {
        this.controlsDialog.close();
      } catch (e) {}
      this.controlsDialog = null;
    }

    if (this.app && typeof this.app.destroy === 'function') {
      try {
        this.app.destroy();
      } catch (error) {}
    }

    if (this.rootElement && this.rootElement.parentElement) {
      this.rootElement.parentElement.removeChild(this.rootElement);
    }

    this.rootElement = null;
    this.app = null;
    this.blobMesh = null;
    this.blobMaterial = null;
    this.satelliteBlobs = [];
    this.spores = null;

    if (window.basic3d === this) {
      window.basic3d = null;
    }
  }

  async run(env) {
    if (this.rootElement) {
      this.destroy();
    }

    this.destroyed = false;
    this.cleanupFns = [];
    this.env = env;

    if (!env || !env.container) {
      throw new Error('[Basic3d] run() requires an environment object with a valid container.');
    }

    let parentElement;
    if (env && typeof env.createContainer === 'function') {
      const containers = env.createContainer();
      this.outerContainer = containers.element;
      parentElement = containers.contentElement;
    } else {
      parentElement = env.container;
      parentElement.style.position = 'relative';
      parentElement.style.width = '100%';
      parentElement.style.height = '100%';
      parentElement.style.margin = '0';
      parentElement.style.padding = '0';
      parentElement.style.overflow = 'hidden';
      parentElement.style.background = '#05070d';
    }

    const canvasId = 'basic3d-canvas-' + Math.random().toString(36).slice(2);
    const canvasContainer = document.createElement('div');
    canvasContainer.id = canvasId;
    canvasContainer.style.cssText = 'position:absolute; top:0; left:0; right:0; bottom:0; overflow:hidden; background:#05070d;';
    parentElement.appendChild(canvasContainer);
    this.rootElement = canvasContainer;

    if (!parentElement._vibesAppResizeObserver && typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          if (typeof this.onResize === 'function') {
            this.onResize(entry.contentRect.width, entry.contentRect.height);
          }
        }
      });
      ro.observe(parentElement);
      parentElement._vibesAppResizeObserver = ro;
    }

    if (typeof ThreeJSLoader === 'undefined') {
      throw new Error('ThreeJSLoader library module not loaded on scope.');
    }

    this.app = new ThreeJSLoader(canvasId, {
      cameraPos: { x: 0, y: 0.8, z: 3.6 },
      enableControls: true,
      useThickLines: false,
      useRaycaster: false,
      commonLoaders: false,
      hdrPath: null,
    });

    await this.app.init(canvasContainer);

    const THREE = this.app.getTHREE ? this.app.getTHREE() : this.app.THREE || window.THREE;
    this.clock = new THREE.Clock();

    if (this.app.scene) {
      this.app.scene.background = new THREE.Color(0x05070d);
    }

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x05070d, 0.8);
    this.app.scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight.position.set(5, 8, 5);
    this.app.scene.add(dirLight);

    this._buildEntities();
    this._setupUI();
    this._setupInteractivity();

    const initialRect = parentElement.getBoundingClientRect();
    if (initialRect.width > 0 && initialRect.height > 0) {
      this.onResize(initialRect.width, initialRect.height);
    }

    window.threeApp = this.app;
    window.basic3d = this;

    return this;
  }

  onResize(width, height) {
    if (width <= 0 || height <= 0) return;

    if (this.app) {
      if (this.app.camera) {
        const aspect = width / Math.max(1, height);
        this.app.camera.aspect = aspect;

        if (aspect < 1.0) {
          this.app.camera.fov = Math.min(85, 45 / aspect);
        } else {
          this.app.camera.fov = 45;
        }

        this.app.camera.updateProjectionMatrix();
      }

      if (typeof this.app.resize === 'function') {
        this.app.resize(width, height);
      }
    }
  }
}

globalThis.Basic3d = Basic3d;
if (typeof module !== 'undefined' && module.exports) module.exports = Basic3d;