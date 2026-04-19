import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three/webgpu';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { USDZLoader } from 'three/addons/loaders/USDZLoader.js';
// @ts-ignore
import Stats from 'stats-gl';
import * as dat from 'dat.gui';
import { Settings, Save, RotateCcw, Play, Pause } from 'lucide-react';

const modelData = [
  { model: 'urus/source/2025_lamborghini_urus_se.glb', x: 0, y: -0.6, z: 0, scale: 0.8, rotationOffset: 0, type: 'gltf' },
  { model: 'maybach/scene.gltf', x: 0, y: -0.8, z: 0, scale: 0.8, rotationOffset: 0, type: 'gltf' },
  { model: 'mclaren/source/2019_mclaren_600lt.glb', x: 0, y: -0.6, z: 0, scale: 0.8, rotationOffset: 0, type: 'gltf' }
];

const sections = [
  {
    label: "01 — Redline Performance",
    title: "Lamborghini\nUrus SE",
    desc: "The world's first Super SUV, now hitting the Redline. A perfect fusion of supercar performance and versatile luxury.",
    tags: ["Hybrid V8", "Performance SUV", "Redline Edition"],
    color: "#050505",
    accent: "#FF0000"
  },
  {
    label: "02 — Sovereign Stature",
    title: "Mercedes\nMaybach GLS",
    desc: "Unmatched presence. The Maybach GLS 600 redefined the SUV as a palace on wheels for Miami's most discerning elites.",
    tags: ["Biturbo V8", "First Class", "Sovereign"],
    color: "#080808",
    accent: "#FF0000"
  },
  {
    label: "03 — Velocity Defined",
    title: "McLaren\n600LT",
    desc: "Pushing the boundaries of response. The 600LT delivers a raw, visceral connection between driver and road.",
    tags: ["Twin-Turbo V8", "Longtail", "Track Bred"],
    color: "#0a0a0a",
    accent: "#FF0000"
  }
];

const Showcase: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isEditMode, setIsEditMode] = useState(false);

  useEffect(() => {
    if (!containerRef.current) return;

    let renderer: THREE.WebGPURenderer;
    let scene: THREE.Scene;
    let camera: THREE.PerspectiveCamera;
    let stats: any;
    let gui: dat.GUI | null = null;
    const carGroups: THREE.Group[] = [];
    let pauseAutoSpin = false;

    const init = async () => {
      scene = new THREE.Scene();
      scene.background = null;

      camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 1, 2000);
      camera.position.set(0, 0, 7.5);

      renderer = new THREE.WebGPURenderer({ antialias: true, alpha: true, sampleCount: 4, trackTimestamp: false });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.toneMapping = THREE.AgXToneMapping;
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.autoClear = false;

      const canvas = renderer.domElement;
      canvas.style.position = 'fixed';
      canvas.style.top = '0';
      canvas.style.left = '0';
      canvas.style.zIndex = '10';
      canvas.style.pointerEvents = 'none';
      containerRef.current?.appendChild(canvas);

      await renderer.init();

      stats = new Stats({ trackGPU: false });
      stats.init(renderer);
      stats.dom.style.display = 'none'; 
      document.body.appendChild(stats.dom);

      const gltfLoader = new GLTFLoader();
      const fbxLoader = new FBXLoader();
      const usdzLoader = new USDZLoader();
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      scene.environment = pmremGenerator.fromScene(new RoomEnvironment()).texture;

      // Lights
      const keyLight = new THREE.SpotLight(0xffffff, 10, 30, Math.PI / 4, 0.5, 1);
      keyLight.position.set(4, 3, 5);
      scene.add(keyLight);

      const fillLight = new THREE.SpotLight(0x00A3FF, 5, 30, Math.PI / 3, 0.7, 1);
      fillLight.position.set(-5, 1, 3);
      scene.add(fillLight);

      const rimLight = new THREE.SpotLight(0xffffff, 8, 30, Math.PI / 4, 0.4, 1);
      rimLight.position.set(0, 4, -5);
      scene.add(rimLight);

      // Load models
      for (let i = 0; i < modelData.length; i++) {
        const data = modelData[i];
        try {
          let group: THREE.Group;
          if (data.type === 'fbx') {
            const object = await fbxLoader.loadAsync(`/models/${data.model}`);
            group = object as unknown as THREE.Group;
          } else if (data.type === 'usdz') {
            const object = await usdzLoader.loadAsync(`/models/${data.model}`);
            group = object as unknown as THREE.Group;
          } else {
            const gltf = await gltfLoader.loadAsync(`/models/${data.model}`);
            group = gltf.scene;
          }
          
          group.scale.setScalar(data.scale);
          group.position.set(data.x, data.y, data.z);
          group.userData.rotOffset = data.rotationOffset;
          group.userData.baseRotation = Math.PI / 4 + data.rotationOffset;
          group.rotation.y = group.userData.baseRotation;
          
          group.traverse((child: any) => {
            if (child.isMesh && child.material) {
              const mat = child.material;
              if (typeof mat.metalness === 'number') mat.metalness = Math.max(mat.metalness, 0.5);
              if (typeof mat.roughness === 'number') mat.roughness = Math.min(mat.roughness, 0.1);
              
              // Ensure black panther huracan is actually black if materials are weird
              if (data.model.includes('huracan') && (child.name.toLowerCase().includes('body') || child.name.toLowerCase().includes('paint'))) {
                 if (mat.color) mat.color.setHex(0x0a0a0a);
              }
            }
          });
          
          scene.add(group);
          carGroups.push(group);
          group.visible = false;
        } catch (err) {
          console.error(`Failed to load model: ${data.model}`, err);
          const dummy = new THREE.Group();
          dummy.userData.baseRotation = Math.PI / 4 + data.rotationOffset;
          dummy.position.set(data.x, data.y, data.z);
          dummy.scale.setScalar(data.scale);
          scene.add(dummy);
          carGroups.push(dummy);
        }
      }

      if (carGroups.length > 0) carGroups[0].visible = true;
      await renderer.compileAsync(scene, camera);

      // Setup GUI if edit mode
      if (isEditMode) {
        gui = new dat.GUI({ autoPlace: false, width: 330 });
        gui.domElement.style.cssText = 'position:fixed;right:20px;top:80px;z-index:1000;font-family:monospace;background:rgba(0,0,0,0.9);border-radius:12px;box-shadow:0 0 20px rgba(0,0,0,0.5);overflow:hidden;';
        document.body.appendChild(gui.domElement);

        carGroups.forEach((group, i) => {
          const folder = gui!.addFolder(`#${i} ${modelData[i].model}`);
          folder.add(group.position, 'x', -15, 15, 0.01).name('X');
          folder.add(group.position, 'y', -15, 15, 0.01).name('Y');
          folder.add(group.position, 'z', -15, 15, 0.01).name('Z');
          folder.add(group.scale, 'x', 0, 5, 0.001).name('Scale').onChange(v => group.scale.setScalar(v));
          
          // Ensure property exists before adding to GUI
          if (!group.userData.baseRotation) group.userData.baseRotation = Math.PI / 4;
          
          folder.add(group.userData, 'baseRotation', -Math.PI*2, Math.PI*2, 0.01).name('Base Rot');
          folder.add({ undo: () => {
            const d = modelData[i];
            group.position.set(d.x, d.y, d.z);
            group.scale.setScalar(d.scale);
            group.userData.baseRotation = Math.PI / 4 + d.rotationOffset;
          }}, 'undo').name('↶ RESET');
        });

        const controls = {
          toggleSpin: () => { pauseAutoSpin = !pauseAutoSpin; },
          saveAll: () => {
            const data = carGroups.map((g, i) => ({
              model: modelData[i].model,
              x: Number(g.position.x.toFixed(3)),
              y: Number(g.position.y.toFixed(3)),
              z: Number(g.position.z.toFixed(3)),
              scale: Number(g.scale.x.toFixed(3)),
              rotationOffset: Number((g.userData.baseRotation - Math.PI / 4).toFixed(3))
            }));
            console.log('FINAL SETTINGS:', JSON.stringify(data, null, 2));
            navigator.clipboard.writeText(JSON.stringify(data, null, 2));
            alert('All settings copied to clipboard! Paste into Showcase.tsx modelData.');
          }
        };

        gui.add(controls, 'toggleSpin').name('⏸ TOGGLE SPIN');
        gui.add(controls, 'saveAll').name('💾 SAVE ALL');
        gui.open();
      }

      renderer.setAnimationLoop(animate);
    };

    let mouseX = 0;
    let mouseY = 0;
    const updateMouse = (e: PointerEvent) => {
      mouseX = (e.clientX / window.innerWidth) * 2 - 1;
      mouseY = -(e.clientY / window.innerHeight) * 2 + 1;
    };

    const onWindowResize = () => {
      if (!camera || !renderer) return;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };

    window.addEventListener('resize', onWindowResize);
    window.addEventListener('pointermove', updateMouse);

    let targetRotX = 0;
    let targetRotY = 0;
    let curRotX = 0;
    let curRotY = 0;
    let autoRotation = 0;
    let lastTime = performance.now();

    const animate = () => {
      const now = performance.now();
      const delta = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      targetRotX = -mouseY * 0.2;
      targetRotY = mouseX * 0.2;
      const lerpAlpha = 1 - Math.exp(-4 * delta);
      curRotX += (targetRotX - curRotX) * lerpAlpha;
      curRotY += (targetRotY - curRotY) * lerpAlpha;

      autoRotation += pauseAutoSpin ? 0 : 0.5 * delta;

      carGroups.forEach((group, i) => {
        group.rotation.x = curRotX;
        group.rotation.y = (group.userData.baseRotation || 0) + curRotY + autoRotation;
      });

      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      
      const S = -rect.top;
      const vh = window.innerHeight;
      const vw = window.innerWidth;
      
      // Handle visibility boundary - hide if showroom is above/below or just starting to enter
      // We also update the canvas top to match the showroom entry
      const canvas = renderer.domElement;
      
      // Strict Hero gate: If showing Hero (top of page), hide canvas
      if (rect.top > vh * 0.5) {
        canvas.style.opacity = '0';
        canvas.style.pointerEvents = 'none';
        return;
      }

      if (rect.bottom < 0 || rect.top > vh) {
        canvas.style.opacity = '0';
        return;
      }
      
      // Smoothly fade in/out near boundaries
      // Show only when showroom is partially in view
      const visibilityCutoff = 400; // px margin for aggressive hide
      if (rect.top > vh - visibilityCutoff) {
        canvas.style.opacity = '0';
      } else {
        canvas.style.opacity = '1';
        canvas.style.top = Math.max(0, rect.top) + 'px';
      }

      const topSection = Math.max(0, Math.min(Math.floor(S / vh), sections.length - 1));
      const frac = Math.max(0, Math.min(S / vh - topSection, 1));

      renderer.setScissorTest(false);
      renderer.clear(true, true, true);
      renderer.setScissorTest(true);

      carGroups.forEach(mesh => mesh.visible = false);

      if (frac < 0.001 || topSection >= sections.length - 1) {
        renderer.setScissor(0, 0, vw, vh);
        renderer.setViewport(0, 0, vw, vh);
        if (carGroups[topSection]) carGroups[topSection].visible = true;
        renderer.render(scene, camera);
      } else {
        const topH = Math.ceil(vh * (1 - frac));
        renderer.setScissor(0, 0, vw, topH);
        renderer.setViewport(0, 0, vw, vh);
        if (carGroups[topSection]) carGroups[topSection].visible = true;
        renderer.render(scene, camera);
        carGroups[topSection].visible = false;

        const bottomH = Math.ceil(vh * frac);
        renderer.setScissor(0, vh - bottomH, vw, bottomH);
        renderer.setViewport(0, 0, vw, vh);
        if (carGroups[topSection + 1]) carGroups[topSection + 1].visible = true;
        renderer.render(scene, camera);
        carGroups[topSection + 1].visible = false;
      }

      renderer.setScissorTest(false);
      stats.update();
      // Remove resolveTimestampsAsync as it is often not supported in all WebGPU environments or handled internally
      // and causes tracking warnings if not fully configured.
    };

    init();

    return () => {
      window.removeEventListener('resize', onWindowResize);
      window.removeEventListener('pointermove', updateMouse);
      renderer?.setAnimationLoop(null);
      renderer?.dispose();
      renderer?.domElement?.remove();
      stats?.dom?.remove();
      gui?.destroy();
      gui?.domElement?.remove();
    };
  }, [isEditMode]);

  return (
    <div className="relative z-10 pointer-events-none" ref={containerRef}>
      {/* Edit Mode Toggle */}
      <div className="fixed top-24 right-8 z-100 pointer-events-auto">
        <button
          onClick={() => setIsEditMode(!isEditMode)}
          className={`flex items-center gap-2 px-4 py-2 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all ${
            isEditMode 
              ? 'bg-accent text-luxury-black shadow-[0_0_20px_rgba(197,164,126,0.3)]' 
              : 'bg-white/5 border border-white/10 text-white/60 hover:bg-white/10 hover:text-white'
          }`}
        >
          {isEditMode ? <Save size={14} /> : <Settings size={14} />}
          {isEditMode ? 'Exit & Sync' : 'Edit Mode'}
        </button>
      </div>

      {sections.map((section, i) => (
        <section
          key={i}
          className={`relative w-full h-screen flex items-center p-10 md:p-24 transition-colors duration-1000 ${i % 2 === 0 ? 'justify-start' : 'justify-end'}`}
          style={{ backgroundColor: `${section.color}0D` }}
        >
          {/* Decorative background character */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none select-none overflow-hidden w-full h-full flex items-center justify-center opacity-[0.03]">
            <span className="text-[60vh] font-display font-black tracking-tighter uppercase" style={{ color: section.accent }}>
              {section.title.charAt(0)}
            </span>
          </div>

          <div className={`max-w-xl pointer-events-auto ${i % 2 === 0 ? 'text-left' : 'text-right'}`}>
            <div 
              className="text-[10px] font-bold uppercase tracking-[0.6em] mb-6 transition-colors duration-500"
              style={{ color: section.accent }}
            >
              {section.label}
            </div>
            
            <h2 className="text-5xl md:text-8xl font-display mb-8 leading-[0.85] tracking-tighter whitespace-pre-line uppercase">
              {section.title.split('\n').map((line, idx) => (
                <span key={idx} className="block last:text-white/40">
                  {line}
                </span>
              ))}
            </h2>

            <div className={`flex flex-col gap-8 ${i % 2 === 0 ? 'items-start' : 'items-end'}`}>
              <p className="text-white/70 text-base md:text-lg leading-relaxed max-w-sm font-light">
                {section.desc}
              </p>
              
              <div className="flex flex-wrap gap-3">
                {section.tags.map((tag, j) => (
                  <span 
                    key={j} 
                    className="px-4 py-1.5 border border-white/10 rounded-full text-[9px] uppercase tracking-[0.2em] font-medium transition-all hover:bg-white/5"
                    style={{ borderColor: j === 0 ? `${section.accent}44` : undefined, color: j === 0 ? section.accent : undefined }}
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Subtle highlight line */}
            <div 
              className={`mt-12 h-[1px] w-24 transition-all duration-1000 ${i % 2 === 0 ? 'origin-left' : 'origin-right'}`}
              style={{ backgroundColor: section.accent }}
            />
          </div>
        </section>
      ))}
    </div>
  );
};

export default Showcase;
