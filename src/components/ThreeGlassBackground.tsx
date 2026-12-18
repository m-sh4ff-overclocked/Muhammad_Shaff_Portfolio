import { useEffect, useRef } from 'react';
import * as THREE from 'three';

export type BackgroundShaderMode = 'glass-particles' | 'particles-only' | 'glass-only';

interface ThreeGlassBackgroundProps {
  isDark: boolean;
  mode?: BackgroundShaderMode;
}

const _pointerTarget = new THREE.Vector2(0, 0);
const _pointerSmooth = new THREE.Vector2(0, 0);

/**
 * Refined Magma Infinity Castle (Mugenjo) WebGL Background
 * Clean 3D obsidian-wood architecture, volcanic red magma depth, and warm
 * amber-gold lanterns with zero hover distortion or scroll-velocity jitter.
 */
export function ThreeGlassBackground({
  isDark,
  mode = 'glass-particles',
}: ThreeGlassBackgroundProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const darkRef = useRef<boolean>(isDark);
  const modeRef = useRef<BackgroundShaderMode>(mode);

  useEffect(() => {
    darkRef.current = isDark;
  }, [isDark]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    // Theme palettes
    const darkBgColor = new THREE.Color('#090406');
    const lightBgColor = new THREE.Color('#eaf1ef');
    const darkFogColor = new THREE.Color('#130608');
    const lightFogColor = new THREE.Color('#dfeae6');

    const darkBeamColor = new THREE.Color('#160c0e');
    const lightBeamColor = new THREE.Color('#bdd3cc');
    const darkTrimColor = new THREE.Color('#7f1d1d');
    const lightTrimColor = new THREE.Color('#5a9a8c');
    const darkLanternColor = new THREE.Color('#fbbf24');
    const lightLanternColor = new THREE.Color('#0d9488');
    const darkMagmaColor = new THREE.Color('#dc2626');
    const lightMagmaColor = new THREE.Color('#2dd4bf');
    const darkShojiColor = new THREE.Color('#451a03');
    const lightShojiColor = new THREE.Color('#f4faf8');
    const darkAmbientColor = new THREE.Color('#3b1518');
    const lightAmbientColor = new THREE.Color('#d5e6e0');
    const darkUnderLightColor = new THREE.Color('#ef4444');
    const lightUnderLightColor = new THREE.Color('#14b8a6');
    const darkKeyLightColor = new THREE.Color('#f59e0b');
    const lightKeyLightColor = new THREE.Color('#99f6e4');

    const scene = new THREE.Scene();
    scene.background = (darkRef.current ? darkBgColor : lightBgColor).clone();
    const fog = new THREE.FogExp2(darkRef.current ? 0x130608 : 0xdfeae6, 0.036);
    scene.fog = fog;

    const camera = new THREE.PerspectiveCamera(46, width / Math.max(1, height), 0.1, 90);
    camera.position.set(0, 0.6, 12);

    // Calm atmospheric lighting
    const ambientLight = new THREE.AmbientLight(
      darkRef.current ? '#3b1518' : '#d5e6e0',
      darkRef.current ? 0.9 : 1.35
    );
    scene.add(ambientLight);

    const magmaUnderLight = new THREE.PointLight(
      darkRef.current ? '#ef4444' : '#14b8a6',
      darkRef.current ? 3.2 : 1.1,
      42
    );
    magmaUnderLight.position.set(0, -10, -8);
    scene.add(magmaUnderLight);

    const lanternKeyLight = new THREE.PointLight(
      darkRef.current ? '#f59e0b' : '#99f6e4',
      darkRef.current ? 2.4 : 0.9,
      36
    );
    lanternKeyLight.position.set(0, 6, -4);
    scene.add(lanternKeyLight);

    // Shared materials
    const beamMat = new THREE.MeshStandardMaterial({
      color: (darkRef.current ? darkBeamColor : lightBeamColor).clone(),
      roughness: 0.88,
      metalness: 0.15,
    });

    const trimMat = new THREE.MeshStandardMaterial({
      color: (darkRef.current ? darkTrimColor : lightTrimColor).clone(),
      emissive: (darkRef.current ? darkMagmaColor : lightMagmaColor).clone(),
      emissiveIntensity: darkRef.current ? 0.28 : 0.08,
      roughness: 0.65,
      metalness: 0.2,
    });

    const lanternMat = new THREE.MeshBasicMaterial({
      color: (darkRef.current ? darkLanternColor : lightLanternColor).clone(),
    });

    const shojiMat = new THREE.MeshBasicMaterial({
      color: darkRef.current ? '#451a03' : '#f4faf8',
      transparent: true,
      opacity: darkRef.current ? 0.24 : 0.45,
    });

    // Castle architecture group (flanking corridors + receding arches, leaving center calm for cards)
    const castleGroup = new THREE.Group();
    scene.add(castleGroup);

    const pillarGeo = new THREE.BoxGeometry(0.46, 18, 0.46);
    const beamGeo = new THREE.BoxGeometry(16, 0.34, 0.42);
    const sideDeckGeo = new THREE.BoxGeometry(4.4, 0.28, 7.5);
    const trimGeo = new THREE.BoxGeometry(4.5, 0.08, 0.12);
    const shojiGeo = new THREE.PlaneGeometry(3.2, 4.2);
    const lanternBodyGeo = new THREE.BoxGeometry(0.32, 0.52, 0.32);
    const lanternCapGeo = new THREE.BoxGeometry(0.42, 0.07, 0.42);

    interface LanternRig {
      group: THREE.Group;
      baseY: number;
      phase: number;
    }
    const lanterns: LanternRig[] = [];

    const bayCount = 6;
    const baySpacing = 7.2;

    for (let i = 0; i < bayCount; i++) {
      const z = 3.5 - i * baySpacing;
      const tierShift = (i % 2 === 0 ? 1 : -1) * 0.45;
      const bayGroup = new THREE.Group();
      bayGroup.position.set(0, tierShift, z);
      castleGroup.add(bayGroup);

      // Left and right corridor pillars (kept wide so center reading column stays clean)
      for (const side of [-1, 1]) {
        const xOuter = side * 7.4;
        const xInner = side * 4.9;

        const outerPillar = new THREE.Mesh(pillarGeo, beamMat);
        outerPillar.position.set(xOuter, 0, 0);
        bayGroup.add(outerPillar);

        const innerPillar = new THREE.Mesh(pillarGeo, beamMat);
        innerPillar.position.set(xInner, 0, -1.6);
        bayGroup.add(innerPillar);

        // Elevated walkway decks
        for (const yLevel of [-4.2, 3.6]) {
          const deck = new THREE.Mesh(sideDeckGeo, beamMat);
          deck.position.set(side * 6.2, yLevel, -0.5);
          bayGroup.add(deck);

          const magmaTrim = new THREE.Mesh(trimGeo, trimMat);
          magmaTrim.position.set(side * 6.2, yLevel + 0.16, 3.22);
          bayGroup.add(magmaTrim);
        }

        // Subtle shoji panel on outer wall
        const shoji = new THREE.Mesh(shojiGeo, shojiMat);
        shoji.position.set(side * 7.15, -0.4, -1.4);
        shoji.rotation.y = side * -Math.PI * 0.5;
        bayGroup.add(shoji);

        // Suspended lantern
        const lanternGroup = new THREE.Group();
        const ly = (i % 2 === 0 ? 1.8 : -1.2) + (side === 1 ? 0.4 : -0.2);
        lanternGroup.position.set(side * 4.55, ly, -0.4);

        const body = new THREE.Mesh(lanternBodyGeo, lanternMat);
        const topCap = new THREE.Mesh(lanternCapGeo, beamMat);
        topCap.position.y = 0.29;
        const botCap = new THREE.Mesh(lanternCapGeo, beamMat);
        botCap.position.y = -0.29;
        lanternGroup.add(body, topCap, botCap);

        bayGroup.add(lanternGroup);
        lanterns.push({ group: lanternGroup, baseY: ly, phase: i * 1.1 + side });
      }

      // High overhead crossbeam connecting the bay
      const topBeam = new THREE.Mesh(beamGeo, beamMat);
      topBeam.position.set(0, 5.8, -0.6);
      bayGroup.add(topBeam);
    }

    // Subtle rising magma embers / dust motes
    const emberCount = isSoftwareGl ? 60 : 120;
    const emberGeo = new THREE.BufferGeometry();
    const emberPositions = new Float32Array(emberCount * 3);
    const emberSeeds = new Float32Array(emberCount * 2);
    for (let i = 0; i < emberCount; i++) {
      emberPositions[i * 3] = (Math.random() - 0.5) * 22;
      emberPositions[i * 3 + 1] = (Math.random() - 0.5) * 16;
      emberPositions[i * 3 + 2] = 4 - Math.random() * 34;
      emberSeeds[i * 2] = 0.35 + Math.random() * 0.65;
      emberSeeds[i * 2 + 1] = Math.random() * Math.PI * 2;
    }
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
    emberGeo.setAttribute('aSeed', new THREE.BufferAttribute(emberSeeds, 2));

    const emberMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: dpr },
        uIsDark: { value: darkRef.current ? 1.0 : 0.0 },
        uOpacity: { value: modeRef.current === 'glass-only' ? 0.0 : 1.0 },
      },
      vertexShader: `
        attribute vec2 aSeed;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vAlpha;
        varying float vHue;
        void main() {
          vec3 p = position;
          float speed = aSeed.x;
          float phase = aSeed.y;
          p.y = mod(p.y + uTime * speed * 0.45 + 8.0, 16.0) - 8.0;
          p.x += sin(uTime * 0.4 + phase) * 0.35;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((16.0 / max(1.0, -mv.z)) * uPixelRatio, 1.5, 5.0);
          vAlpha = smoothstep(8.0, 4.5, abs(p.y)) * (0.45 + 0.35 * sin(uTime * 1.4 + phase));
          vHue = fract(phase * 0.3183);
        }
      `,
      fragmentShader: `
        uniform float uIsDark;
        uniform float uOpacity;
        varying float vAlpha;
        varying float vHue;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r = length(d);
          if (r > 0.5) discard;
          float soft = smoothstep(0.5, 0.05, r);
          vec3 darkCol = mix(vec3(1.0, 0.28, 0.12), vec3(1.0, 0.78, 0.22), vHue);
          vec3 lightCol = vec3(0.08, 0.62, 0.54);
          vec3 col = mix(lightCol, darkCol, uIsDark);
          gl_FragColor = vec4(col, soft * vAlpha * uOpacity * mix(0.35, 0.75, uIsDark));
        }
      `,
    });

    const emberPoints = new THREE.Points(emberGeo, emberMat);
    scene.add(emberPoints);

    let scrollRatioTarget = 0;
    let scrollRatioSmooth = 0;

    const onScroll = () => {
      const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollRatioTarget = window.scrollY / docH;
    };

    const onPointerMove = (e: PointerEvent) => {
      _pointerTarget.set(
        (e.clientX / Math.max(1, width) - 0.5) * 2,
        (e.clientY / Math.max(1, height) - 0.5) * 2
      );
    };

    const onResize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height);
      emberMat.uniforms.uPixelRatio.value = dpr;
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const renderPass = (elapsed: number, delta: number) => {
      const isDarkNow = darkRef.current;
      const themeAlpha = 1 - Math.exp(-delta * 6);

      // Smooth theme color transitions
      (scene.background as THREE.Color).lerp(isDarkNow ? darkBgColor : lightBgColor, themeAlpha);
      fog.color.lerp(isDarkNow ? darkFogColor : lightFogColor, themeAlpha);
      beamMat.color.lerp(isDarkNow ? darkBeamColor : lightBeamColor, themeAlpha);
      trimMat.color.lerp(isDarkNow ? darkTrimColor : lightTrimColor, themeAlpha);
      trimMat.emissive.lerp(isDarkNow ? darkMagmaColor : lightMagmaColor, themeAlpha);
      trimMat.emissiveIntensity = THREE.MathUtils.lerp(
        trimMat.emissiveIntensity,
        isDarkNow ? 0.28 : 0.08,
        themeAlpha
      );
      lanternMat.color.lerp(isDarkNow ? darkLanternColor : lightLanternColor, themeAlpha);
      shojiMat.color.lerp(isDarkNow ? darkShojiColor : lightShojiColor, themeAlpha);
      shojiMat.opacity = THREE.MathUtils.lerp(shojiMat.opacity, isDarkNow ? 0.24 : 0.45, themeAlpha);
      ambientLight.color.lerp(isDarkNow ? darkAmbientColor : lightAmbientColor, themeAlpha);
      magmaUnderLight.color.lerp(
        isDarkNow ? darkUnderLightColor : lightUnderLightColor,
        themeAlpha
      );
      magmaUnderLight.intensity = THREE.MathUtils.lerp(
        magmaUnderLight.intensity,
        isDarkNow ? 3.2 : 1.1,
        themeAlpha
      );
      lanternKeyLight.color.lerp(isDarkNow ? darkKeyLightColor : lightKeyLightColor, themeAlpha);

      // Ultra-calm damped camera parallax (no warping or jitter on hover/scroll)
      _pointerSmooth.x = THREE.MathUtils.damp(_pointerSmooth.x, _pointerTarget.x, 3.2, delta);
      _pointerSmooth.y = THREE.MathUtils.damp(_pointerSmooth.y, _pointerTarget.y, 3.2, delta);
      scrollRatioSmooth = THREE.MathUtils.damp(scrollRatioSmooth, scrollRatioTarget, 4.5, delta);

      camera.position.x = _pointerSmooth.x * 0.22;
      camera.position.y = 0.6 - _pointerSmooth.y * 0.14 - scrollRatioSmooth * 1.4;
      camera.position.z = 12 - scrollRatioSmooth * 3.2;
      camera.lookAt(0, -scrollRatioSmooth * 1.2, -10);

      // Gentle lantern bobbing
      for (const l of lanterns) {
        l.group.position.y = l.baseY + Math.sin(elapsed * 0.9 + l.phase) * 0.14;
      }

      emberMat.uniforms.uTime.value = elapsed;
      emberMat.uniforms.uIsDark.value = isDarkNow ? 1.0 : 0.0;
      emberMat.uniforms.uOpacity.value = modeRef.current === 'glass-only' ? 0.0 : 1.0;

      renderer.render(scene, camera);
    };

    if (prefersReducedMotion) {
      renderPass(0, 0.016);
    } else {
      const tick = () => {
        if (disposed) return;
        const delta = Math.min(0.05, clock.getDelta());
        const elapsed = clock.getElapsedTime();
        renderPass(elapsed, delta);
        frameId = requestAnimationFrame(tick);
      };
      tick();
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);

      pillarGeo.dispose();
      beamGeo.dispose();
      sideDeckGeo.dispose();
      trimGeo.dispose();
      shojiGeo.dispose();
      lanternBodyGeo.dispose();
      lanternCapGeo.dispose();
      emberGeo.dispose();
      beamMat.dispose();
      trimMat.dispose();
      lanternMat.dispose();
      shojiMat.dispose();
      emberMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 z-0 pointer-events-none select-none"
      aria-hidden="true"
    />
  );
}
