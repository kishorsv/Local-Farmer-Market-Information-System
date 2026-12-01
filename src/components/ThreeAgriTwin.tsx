import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';

interface TwinNodeInfo {
  id: string;
  title: string;
  category: string;
  summary: string;
  metrics: string;
}

interface ThreeAgriTwinProps {
  selectedCommodity: string;
  latestModalPrice: number;
  temperatureC: number;
  humidityPct: number;
}

export default function ThreeAgriTwin({
  selectedCommodity,
  latestModalPrice,
  temperatureC,
  humidityPct,
}: ThreeAgriTwinProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cameraPresetRef = useRef<(preset: 'overview' | 'mandi' | 'weather' | 'farm') => void>(
    () => {}
  );
  const [dockOpen, setDockOpen] = useState(true);
  const [activePreset, setActivePreset] = useState<'overview' | 'mandi' | 'weather' | 'farm'>('overview');
  const [selectedNode, setSelectedNode] = useState<TwinNodeInfo>({
    id: 'bandipalya',
    title: 'Mysuru Bandipalya APMC Hub',
    category: 'Primary Agricultural Auction Yard',
    summary: 'Click any 3D structure in the Mysuru basin model to inspect mandi logistics, crop terraces, or weather station status.',
    metrics: `${selectedCommodity} modal baseline ₹${Math.round(latestModalPrice).toLocaleString('en-IN')}/qtl · ${temperatureC}°C`,
  });

  useEffect(() => {
    setSelectedNode((prev) => ({
      ...prev,
      metrics: `${selectedCommodity} modal baseline ₹${Math.round(latestModalPrice).toLocaleString('en-IN')}/qtl · ${temperatureC}°C · ${humidityPct}% RH`,
    }));
  }, [selectedCommodity, latestModalPrice, temperatureC, humidityPct]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 900;
    const height = container.clientHeight || 540;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#071A13');
    scene.fog = new THREE.Fog('#071A13', 28, 72);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 150);
    camera.position.set(16, 12.5, 18);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Detect software WebGL (SwiftShader / llvmpipe) to pace rendering safely
    const gl = renderer.getContext();
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software|Microsoft Basic/i.test(rendererStr);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Environment lighting via PMREMGenerator + RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    const hemiLight = new THREE.HemisphereLight('#d9f9ec', '#12291e', 0.75);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff2d6', 2.0);
    sunLight.position.set(18, 26, 12);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.near = 2;
      sunLight.shadow.camera.far = 65;
      sunLight.shadow.camera.left = -22;
      sunLight.shadow.camera.right = 22;
      sunLight.shadow.camera.top = 22;
      sunLight.shadow.camera.bottom = -22;
      sunLight.shadow.bias = -0.0005;
    }
    scene.add(sunLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2.18;
    controls.minDistance = 8;
    controls.maxDistance = 38;
    controls.target.set(0, 1.0, 0);

    // Track clickable composite groups
    const interactiveGroups: Array<{ group: THREE.Object3D; info: TwinNodeInfo }> = [];

    // 1. Mysuru Basin Terrain Base + Cauvery Irrigation Canal
    const terrainGeo = new THREE.BoxGeometry(34, 0.8, 28);
    const terrainMat = new THREE.MeshStandardMaterial({ color: '#143326', roughness: 0.92, metalness: 0.04 });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.position.y = -0.4;
    terrain.receiveShadow = true;
    scene.add(terrain);

    // Subtle elevation grid lines
    const grid = new THREE.GridHelper(32, 32, '#1e523d', '#113023');
    grid.position.y = 0.01;
    scene.add(grid);

    // Irrigation canal ribbon
    const canalMat = new THREE.MeshStandardMaterial({
      color: '#197b8c',
      roughness: 0.2,
      metalness: 0.15,
    });
    const canal = new THREE.Mesh(new THREE.BoxGeometry(34, 0.08, 1.5), canalMat);
    canal.position.set(0, 0.02, 5.5);
    scene.add(canal);

    // Highway Corridor (Mysuru -> Mandya -> Bengaluru)
    const roadMat = new THREE.MeshStandardMaterial({ color: '#242c2a', roughness: 0.85 });
    const highway = new THREE.Mesh(new THREE.BoxGeometry(34, 0.07, 2.2), roadMat);
    highway.position.set(0, 0.02, -4.5);
    highway.receiveShadow = true;
    scene.add(highway);

    // Dashed centerline
    const dashMat = new THREE.MeshBasicMaterial({ color: '#6ee7b7' });
    for (let x = -15; x <= 15; x += 2.6) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.09, 0.12), dashMat);
      dash.position.set(x, 0.03, -4.5);
      scene.add(dash);
    }

    // 2. Composite Model A: Mysuru Bandipalya APMC Pavilion (8 parts)
    const apmcGroup = new THREE.Group();
    apmcGroup.position.set(-4.5, 0, -9.2);
    const slabMat = new THREE.MeshStandardMaterial({ color: '#374640', roughness: 0.8 });
    const pillarMat = new THREE.MeshStandardMaterial({ color: '#b7c9c1', roughness: 0.5, metalness: 0.25 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.45, metalness: 0.35 });
    const accentMat = new THREE.MeshStandardMaterial({ color: '#10b981', roughness: 0.4, metalness: 0.2 });

    const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.35, 5.2), slabMat);
    baseSlab.position.y = 0.175;
    baseSlab.castShadow = true;
    baseSlab.receiveShadow = true;
    apmcGroup.add(baseSlab);

    // 6 columns
    const colGeo = new THREE.CylinderGeometry(0.14, 0.16, 2.8, 10);
    for (const cx of [-3.6, 0, 3.6]) {
      for (const cz of [-2.0, 2.0]) {
        const col = new THREE.Mesh(colGeo, pillarMat);
        col.position.set(cx, 1.7, cz);
        col.castShadow = true;
        apmcGroup.add(col);
      }
    }

    // Pitched canopy roof (2 sloped plates + ridge)
    const roofSlope1 = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.16, 3.1), roofMat);
    roofSlope1.position.set(0, 3.45, -1.25);
    roofSlope1.rotation.x = -0.26;
    roofSlope1.castShadow = true;
    apmcGroup.add(roofSlope1);

    const roofSlope2 = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.16, 3.1), roofMat);
    roofSlope2.position.set(0, 3.45, 1.25);
    roofSlope2.rotation.x = 0.26;
    roofSlope2.castShadow = true;
    apmcGroup.add(roofSlope2);

    // Auction signboard + produce crate stacks
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.55, 0.14), accentMat);
    signBoard.position.set(0, 3.1, 2.65);
    apmcGroup.add(signBoard);

    const crateMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.7 });
    for (let i = 0; i < 4; i++) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 0.85), crateMat);
      crate.position.set(-2.2 + i * 1.45, 0.68, 0.1);
      crate.castShadow = true;
      apmcGroup.add(crate);
    }
    scene.add(apmcGroup);
    interactiveGroups.push({
      group: apmcGroup,
      info: {
        id: 'bandipalya',
        title: 'Mysuru Bandipalya APMC Hub',
        category: 'Regulated Auction & e-NAM Yard',
        summary: 'Primary southern Karnataka vegetable & grain auction center with cold storage bays and electronic weighbridges.',
        metrics: 'Commission 2.0% · Cold storage enabled · 05:30–14:00 IST',
      },
    });

    // 3. Composite Model B: Cold Storage & Grain Silo Complex (5 parts)
    const siloGroup = new THREE.Group();
    siloGroup.position.set(6.5, 0, -9.2);
    const steelMat = new THREE.MeshStandardMaterial({ color: '#cbd5d1', roughness: 0.35, metalness: 0.65 });
    const darkSteel = new THREE.MeshStandardMaterial({ color: '#2b4039', roughness: 0.5, metalness: 0.5 });

    for (const sx of [-1.5, 1.5]) {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 3.8, 18), steelMat);
      body.position.set(sx, 1.9, 0);
      body.castShadow = true;
      siloGroup.add(body);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.28, 1.0, 18), darkSteel);
      cap.position.set(sx, 4.3, 0);
      cap.castShadow = true;
      siloGroup.add(cap);
    }
    const coldWarehouse = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.2, 2.6), darkSteel);
    coldWarehouse.position.set(0, 1.1, 2.6);
    coldWarehouse.castShadow = true;
    siloGroup.add(coldWarehouse);
    scene.add(siloGroup);
    interactiveGroups.push({
      group: siloGroup,
      info: {
        id: 'storage',
        title: 'Cold Storage & Grain Silos',
        category: 'Post-Harvest Preservation Node',
        summary: 'Reduces perishable spoilage during wait-for-forecast holding scenarios for Tomato, Banana, and Onion lots.',
        metrics: 'Buffer capacity · Supports 7–14 day price-hold strategies',
      },
    });

    // 4. Composite Model C: Irrigated Terraced Crop Plots (6 raised plots)
    const farmGroup = new THREE.Group();
    farmGroup.position.set(-5.0, 0, 1.0);
    const plotColors = ['#1f6f4a', '#2b8a5b', '#1b5e3f', '#328f52', '#267950', '#38995a'];
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        const idx = r * 3 + c;
        const plotBed = new THREE.Mesh(
          new THREE.BoxGeometry(3.4, 0.28 + r * 0.12, 2.8),
          new THREE.MeshStandardMaterial({ color: plotColors[idx], roughness: 0.85 })
        );
        plotBed.position.set((c - 1) * 3.9, 0.14 + r * 0.06, (r - 0.5) * 3.4);
        plotBed.receiveShadow = true;
        farmGroup.add(plotBed);

        // Furrow ridges
        for (let f = -1; f <= 1; f++) {
          const ridge = new THREE.Mesh(
            new THREE.BoxGeometry(3.1, 0.12, 0.25),
            new THREE.MeshStandardMaterial({ color: '#144d33', roughness: 0.9 })
          );
          ridge.position.set((c - 1) * 3.9, 0.31 + r * 0.12, (r - 0.5) * 3.4 + f * 0.85);
          farmGroup.add(ridge);
        }
      }
    }
    scene.add(farmGroup);
    interactiveGroups.push({
      group: farmGroup,
      info: {
        id: 'terraces',
        title: 'Cauvery Basin Irrigated Plots',
        category: 'Mysuru Multi-Crop Production Zone',
        summary: 'Representative smallholder plots cultivating Tomato, Onion, Ragi, and Banana connected to Bandipalya APMC.',
        metrics: 'Canal + drip irrigation · Early-morning harvest dispatch',
      },
    });

    // 5. Composite Model D: Meteorological Station Mast (5 parts)
    const weatherGroup = new THREE.Group();
    weatherGroup.position.set(8.0, 0, 1.5);
    const mastBase = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.4, 1.6), slabMat);
    mastBase.position.y = 0.2;
    weatherGroup.add(mastBase);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 5.2, 10), pillarMat);
    pole.position.y = 2.8;
    pole.castShadow = true;
    weatherGroup.add(pole);

    const solarPanel = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.08, 0.85),
      new THREE.MeshStandardMaterial({ color: '#0e4f66', roughness: 0.25, metalness: 0.7 })
    );
    solarPanel.position.set(0.65, 3.2, 0);
    solarPanel.rotation.z = -0.35;
    weatherGroup.add(solarPanel);

    const rotorGroup = new THREE.Group();
    rotorGroup.position.set(0, 5.45, 0);
    const armMat = new THREE.MeshStandardMaterial({ color: '#22d3ee', roughness: 0.3, metalness: 0.5 });
    const arm1 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.06), armMat);
    const arm2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.5), armMat);
    rotorGroup.add(arm1, arm2);
    weatherGroup.add(rotorGroup);

    scene.add(weatherGroup);
    interactiveGroups.push({
      group: weatherGroup,
      info: {
        id: 'weather_mast',
        title: 'Mysuru Climate Intelligence Node',
        category: 'Open-Meteo Live Weather Anchor',
        summary: 'Tracks live regional temperature, humidity, rainfall, and wind to trigger harvest and transit advisories.',
        metrics: `${temperatureC}°C · ${humidityPct}% RH · Live Open-Meteo verified`,
      },
    });

    // 6. Composite Model E: Produce Freight Truck animating along highway (7 parts)
    const truckGroup = new THREE.Group();
    truckGroup.position.set(-10, 0.38, -4.5);
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.3, 1.15),
      new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.7 })
    );
    truckGroup.add(chassis);

    const cargoBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 1.1, 1.2),
      new THREE.MeshStandardMaterial({ color: '#10b981', roughness: 0.45, metalness: 0.2 })
    );
    cargoBox.position.set(-0.35, 0.65, 0);
    cargoBox.castShadow = true;
    truckGroup.add(cargoBox);

    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.85, 1.12),
      new THREE.MeshStandardMaterial({ color: '#e2f5ee', roughness: 0.4 })
    );
    cab.position.set(0.92, 0.52, 0);
    cab.castShadow = true;
    truckGroup.add(cab);

    const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.16, 12);
    wheelGeo.rotateX(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 });
    for (const wx of [-0.85, 0.85]) {
      for (const wz of [-0.58, 0.58]) {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.position.set(wx, -0.14, wz);
        truckGroup.add(w);
      }
    }
    scene.add(truckGroup);
    interactiveGroups.push({
      group: truckGroup,
      info: {
        id: 'freight',
        title: 'Mandi Freight Corridor Truck',
        category: 'Mysuru → Mandya → Bengaluru Logistics',
        summary: 'Models per-km transport cost impact on farmer net realization across southern Karnataka highways.',
        metrics: 'Default freight baseline ₹2.8/km/quintal · Live optimizer linked',
      },
    });

    // 7. Instanced Coconut Palms along the Cauvery Canal
    const palmCount = 16;
    const trunkGeo = new THREE.CylinderGeometry(0.09, 0.16, 2.8, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b4f3a', roughness: 0.9 });
    const crownGeo = new THREE.ConeGeometry(0.95, 1.15, 7);
    const crownMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.75 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palmCount);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, palmCount);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < palmCount; i++) {
      const px = -14.5 + i * 1.95;
      const pz = i % 2 === 0 ? 7.3 : 8.4;
      dummy.position.set(px, 1.4, pz);
      dummy.rotation.set(0, i * 0.7, (i % 3 - 1) * 0.05);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(px, 3.05, pz);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
    }
    scene.add(trunks, crowns);

    // Camera Presets
    const presets: Record<'overview' | 'mandi' | 'weather' | 'farm', { pos: THREE.Vector3; target: THREE.Vector3 }> = {
      overview: { pos: new THREE.Vector3(16, 12.5, 18), target: new THREE.Vector3(0, 1.0, 0) },
      mandi: { pos: new THREE.Vector3(-4.5, 6.5, 2.0), target: new THREE.Vector3(-4.5, 1.8, -9.2) },
      weather: { pos: new THREE.Vector3(14.0, 6.2, 7.5), target: new THREE.Vector3(8.0, 3.2, 1.5) },
      farm: { pos: new THREE.Vector3(-12.5, 7.2, 9.5), target: new THREE.Vector3(-5.0, 0.5, 1.0) },
    };

    let targetCamPos: THREE.Vector3 | null = null;
    let targetLookAt: THREE.Vector3 | null = null;

    cameraPresetRef.current = (preset) => {
      setActivePreset(preset);
      targetCamPos = presets[preset].pos.clone();
      targetLookAt = presets[preset].target.clone();
    };

    // Raycaster for clicking 3D structures
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onPointerDown = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      for (const entry of interactiveGroups) {
        const hits = raycaster.intersectObject(entry.group, true);
        if (hits.length > 0) {
          setSelectedNode(entry.info);
          break;
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    // ResizeObserver
    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 900;
      const h = container.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // Paced Animation Loop (safe on software WebGL via setTimeout after draw)
    let disposed = false;
    let rafId = 0;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    const clock = new THREE.Clock();

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.1);

      // Gentle motion: anemometer spin + freight truck corridor transit
      rotorGroup.rotation.y += dt * 2.4;
      truckGroup.position.x += dt * 2.1;
      if (truckGroup.position.x > 15.5) truckGroup.position.x = -15.5;

      if (targetCamPos && targetLookAt) {
        camera.position.lerp(targetCamPos, 0.08);
        controls.target.lerp(targetLookAt, 0.08);
        if (camera.position.distanceTo(targetCamPos) < 0.12) {
          targetCamPos = null;
          targetLookAt = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        timerId = setTimeout(tick, 90);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (timerId) clearTimeout(timerId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      controls.dispose();
      envTarget.dispose();
      pmremGenerator.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [temperatureC, humidityPct]);

  return (
    <div className="relative w-full h-[560px] rounded-2xl overflow-hidden border border-emerald-500/25 bg-[#071A13]">
      <div ref={containerRef} className="w-full h-full" />

      {/* Top-Left Compact Inspection Card (solid rgba, zero backdrop-filter over WebGL) */}
      <div className="absolute top-4 left-4 max-w-xs rounded-xl bg-[#071A13]/92 border border-emerald-500/30 p-3.5 space-y-1 pointer-events-auto">
        <p className="text-[11px] font-mono uppercase tracking-wider text-cyan-300">
          {selectedNode.category}
        </p>
        <h3 className="font-display text-sm font-bold text-white">{selectedNode.title}</h3>
        <p className="text-xs text-emerald-100/75 leading-relaxed">{selectedNode.summary}</p>
        <p className="text-[11px] font-mono text-emerald-300 pt-1">{selectedNode.metrics}</p>
      </div>

      {/* Collapsible Bottom Control Dock (<= 15% height, solid rgba, zero backdrop-filter) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[94%] max-w-2xl rounded-xl bg-[#071A13]/95 border border-emerald-500/30 px-3.5 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-mono uppercase tracking-wider text-emerald-100/75">
            Mysuru 3D Basin Digital Twin · Schematic Decision-Support Model
          </p>
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:text-white"
          >
            <span>{dockOpen ? 'Collapse' : 'Controls'}</span>
            {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
        </div>

        {dockOpen && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'overview', label: 'Basin Overview' },
                  { id: 'mandi', label: 'Bandipalya APMC' },
                  { id: 'farm', label: 'Cauvery Terraces' },
                  { id: 'weather', label: 'Weather Mast' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => cameraPresetRef.current(p.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                    activePreset === p.id
                      ? 'bg-emerald-500 text-[#071A13]'
                      : 'bg-[#0B241B] text-emerald-100/80 border border-emerald-500/25 hover:border-emerald-400'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => cameraPresetRef.current('overview')}
              className="inline-flex items-center gap-1 text-xs text-emerald-100/75 hover:text-white"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Camera
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
