'use client';
import React, { useRef, useEffect, useState, useCallback } from 'react';
import * as THREE from 'three';
// @ts-ignore
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
// @ts-ignore
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SleeveLength, FabricType, DesignPlacement } from '@/types';

interface ThreeViewerProps {
    shirtColor: string;
    designTexture: string | null;
    sleeveLength: SleeveLength;
    fabricType: FabricType;
    designPlacement: DesignPlacement;
    onMount?: (captureScreenshot: () => string | null) => void;
}

/* ═══════════════════════════════════════════════════════════════
   PLACEMENT RECTS — defines where each placement option draws
   the design on the UV canvas.
   Coordinates are fractions of the canvas (0–1).
   ═══════════════════════════════════════════════════════════════ */
interface PlacementRect { x: number; y: number; w: number; h: number; }

function getPlacementRect(placement: DesignPlacement): PlacementRect {
    /*
       UV Map Layout (typical for shirt_baked.glb):
       - Front panel: U = 0.0 → 0.5  (front center ≈ U=0.25)
       - Back panel:  U = 0.5 → 1.0  (back center  ≈ U=0.75)
       - V = 0.0 is top (collar), V = 1.0 is bottom (hem)
    */
    switch (placement) {
        case DesignPlacement.FULL:
            // Full front panel only
            return { x: 0.0, y: 0.0, w: 0.5, h: 1.0 };

        case DesignPlacement.CENTER_CHEST:
            // Centered on front panel (front center = U=0.25)
            return { x: 0.125, y: 0.15, w: 0.25, h: 0.22 };

        case DesignPlacement.LEFT_CHEST:
            // Wearer's left = viewer's right side of front panel
            // Front panel spans 0→0.5, so right side of front = U≈0.30→0.42
            return { x: 0.30, y: 0.15, w: 0.12, h: 0.12 };

        case DesignPlacement.LARGE_FRONT:
            // Large coverage across the front panel center
            return { x: 0.05, y: 0.10, w: 0.40, h: 0.50 };
    }
}
/* ═══════════════════════════════════════════════════════════════
   CANVAS COMPOSITING — draws the shirt color + design at the
   correct placement on an offscreen canvas, then returns a
   CanvasTexture to use as the material's map.
   ═══════════════════════════════════════════════════════════════ */
function compositeDesignTexture(
    shirtColor: string,
    designImg: HTMLImageElement,
    placement: DesignPlacement,
    canvasSize: number = 2048, // Increased to 2048 for sharper detail
): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = canvasSize;
    canvas.height = canvasSize;
    const ctx = canvas.getContext('2d')!;

    // Fill entire canvas with shirt color
    ctx.fillStyle = shirtColor;
    ctx.fillRect(0, 0, canvasSize, canvasSize);

    // Get the placement rect (in 0–1 coords) and scale to canvas pixels
    const rect = getPlacementRect(placement);
    const dx = rect.x * canvasSize;
    const dy = rect.y * canvasSize;
    const dw = rect.w * canvasSize;
    const dh = rect.h * canvasSize;

    // Draw the design image at the placement area, maintaining aspect ratio
    const imgAspect = designImg.width / designImg.height;
    const slotAspect = dw / dh;

    let drawW: number, drawH: number, drawX: number, drawY: number;

    if (imgAspect > slotAspect) {
        // Image is wider — fit to width, centre vertically
        drawW = dw;
        drawH = dw / imgAspect;
        drawX = dx;
        drawY = dy + (dh - drawH) / 2;
    } else {
        // Image is taller — fit to height, centre horizontally
        drawH = dh;
        drawW = dh * imgAspect;
        drawX = dx + (dw - drawW) / 2;
        drawY = dy;
    }

    ctx.drawImage(designImg, drawX, drawY, drawW, drawH);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false; // GLTF convention
    // Improved texture sampling for sharpness
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 16;
    tex.needsUpdate = true;
    return tex;
}

/* ═══════════════════════════════════════════════════════════════
   COMPONENT
   ═══════════════════════════════════════════════════════════════ */
const ThreeViewer: React.FC<ThreeViewerProps> = ({
    shirtColor, designTexture, sleeveLength, fabricType, designPlacement, onMount,
}) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const controlsRef = useRef<any>(null);
    const modelRef = useRef<THREE.Object3D | null>(null);
    const designImgRef = useRef<HTMLImageElement | null>(null);
    const animIdRef = useRef<number>(0);
    const [webglError, setWebglError] = useState(false);
    const [loading, setLoading] = useState(true);

    /* ── Helper: create fabric material ── */
    const makeMaterial = useCallback((color: string, fab: FabricType, tex?: THREE.Texture | null) => {
        let roughness = 0.9;
        let sheenVal = 0.2;
        let sheenRough = 0.75;
        if (fab === FabricType.POLYESTER) { roughness = 0.5; sheenVal = 0.35; sheenRough = 0.4; }
        if (fab === FabricType.SILK) { roughness = 0.15; sheenVal = 0.8; sheenRough = 0.2; }

        const col = new THREE.Color(color);
        // When using a composited canvas texture, the color is baked in, so set material white.
        const displayCol = tex ? new THREE.Color('#ffffff') : col;

        return new THREE.MeshPhysicalMaterial({
            color: displayCol,
            map: tex || null,
            roughness,
            metalness: 0.0,
            side: THREE.DoubleSide,
            sheen: sheenVal,
            sheenColor: displayCol.clone().offsetHSL(0, 0, 0.12),
            sheenRoughness: sheenRough,
        });
    }, []);

    /* ── Helper: apply material to entire model ── */
    const applyMaterialToModel = useCallback((tex?: THREE.Texture | null) => {
        const model = modelRef.current;
        if (!model) return;
        model.traverse((child: any) => {
            if (child instanceof THREE.Mesh) {
                child.material = makeMaterial(shirtColor, fabricType, tex);
            }
        });
    }, [shirtColor, fabricType, makeMaterial]);

    /* ── Rebuild the composited texture (called when design, color, or placement changes) ── */
    // const UV_DEBUG = true; // TEMP: set to false after mapping is done

    const rebuildTexture = useCallback(() => {
        // if (UV_DEBUG) {
        //     // Create a debug grid showing UV coordinates
        //     const S = 1024;
        //     const canvas = document.createElement('canvas');
        //     canvas.width = S;
        //     canvas.height = S;
        //     const ctx = canvas.getContext('2d')!;

        //     // Background
        //     ctx.fillStyle = '#e8e8e8';
        //     ctx.fillRect(0, 0, S, S);

        //     // Draw 8x8 grid with labeled cells
        //     const cols = 8;
        //     const rows = 8;
        //     const cw = S / cols;
        //     const ch = S / rows;
        //     const colors = ['#ff6b6b', '#4ecdc4', '#45b7d1', '#f9ca24', '#6c5ce7', '#fd79a8', '#00b894', '#e17055'];

        //     for (let r = 0; r < rows; r++) {
        //         for (let c = 0; c < cols; c++) {
        //             const x = c * cw;
        //             const y = r * ch;

        //             // Alternating colored cells
        //             ctx.fillStyle = colors[(r + c) % colors.length];
        //             ctx.globalAlpha = 0.3;
        //             ctx.fillRect(x, y, cw, ch);
        //             ctx.globalAlpha = 1;

        //             // Grid lines
        //             ctx.strokeStyle = '#333';
        //             ctx.lineWidth = 1;
        //             ctx.strokeRect(x, y, cw, ch);

        //             // Label: "R{row}C{col}"
        //             ctx.fillStyle = '#000';
        //             ctx.font = 'bold 18px Arial';
        //             ctx.textAlign = 'center';
        //             ctx.textBaseline = 'middle';
        //             ctx.fillText(`R${r}C${c}`, x + cw / 2, y + ch / 2);
        //         }
        //     }

        //     // Draw major quadrant lines
        //     ctx.strokeStyle = '#ff0000';
        //     ctx.lineWidth = 3;
        //     ctx.beginPath();
        //     ctx.moveTo(S / 2, 0); ctx.lineTo(S / 2, S); // vertical center
        //     ctx.moveTo(0, S / 2); ctx.lineTo(S, S / 2); // horizontal center
        //     ctx.stroke();

        //     // Label corners
        //     ctx.fillStyle = '#ff0000';
        //     ctx.font = 'bold 28px Arial';
        //     ctx.textAlign = 'left';
        //     ctx.fillText('U=0,V=0', 10, 30);
        //     ctx.textAlign = 'right';
        //     ctx.fillText('U=1,V=0', S - 10, 30);
        //     ctx.textAlign = 'left';
        //     ctx.fillText('U=0,V=1', 10, S - 10);
        //     ctx.textAlign = 'right';
        //     ctx.fillText('U=1,V=1', S - 10, S - 10);

        //     const tex = new THREE.CanvasTexture(canvas);
        //     tex.colorSpace = THREE.SRGBColorSpace;
        //     tex.flipY = false;
        //     tex.needsUpdate = true;
        //     applyMaterialToModel(tex);
        //     return;
        // }

        const designImg = designImgRef.current;
        if (!designImg) {
            applyMaterialToModel(null);
            return;
        }
        const canvasTex = compositeDesignTexture(shirtColor, designImg, designPlacement);
        applyMaterialToModel(canvasTex);
    }, [shirtColor, designPlacement, applyMaterialToModel]);

    /* ── One-time scene init ── */
    useEffect(() => {
        if (!containerRef.current) return;
        const container = containerRef.current;
        const W = container.clientWidth || 640;
        const H = container.clientHeight || 520;

        /* Scene */
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0xf4f4f0);
        sceneRef.current = scene;

        /* Camera */
        const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 100);
        camera.position.set(0, 0, 5.0);
        cameraRef.current = camera;

        /* Renderer */
        let renderer: THREE.WebGLRenderer;
        try {
            renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
        } catch {
            setWebglError(true);
            return;
        }
        renderer.setSize(W, H);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.1;
        rendererRef.current = renderer;
        container.appendChild(renderer.domElement);

        /* Lights — 4-point studio rig */
        scene.add(new THREE.AmbientLight(0xffffff, 0.50));

        const key = new THREE.DirectionalLight(0xfff8ee, 1.5);
        key.position.set(3, 5, 5);
        key.castShadow = true;
        key.shadow.mapSize.set(2048, 2048);
        scene.add(key);

        const fill = new THREE.DirectionalLight(0xc8dcff, 0.55);
        fill.position.set(-4, 2, 3);
        scene.add(fill);

        const rim = new THREE.DirectionalLight(0xffffff, 0.30);
        rim.position.set(0, -2, -4);
        scene.add(rim);

        const top = new THREE.DirectionalLight(0xffffff, 0.35);
        top.position.set(0, 7, 1);
        scene.add(top);

        /* OrbitControls */
        const ctrl = new OrbitControls(camera, renderer.domElement);
        ctrl.enableDamping = true;
        ctrl.dampingFactor = 0.06;
        ctrl.minDistance = 1.5;
        ctrl.maxDistance = 8.0;
        ctrl.target.set(0, 0, 0);
        ctrl.autoRotate = true;
        ctrl.autoRotateSpeed = 0.6;
        ctrl.enablePan = false;
        ctrl.update();
        controlsRef.current = ctrl;

        renderer.domElement.addEventListener('pointerdown', () => {
            ctrl.autoRotate = false;
        });

        /* Load the real t-shirt GLTF model */
        const loader = new GLTFLoader();
        loader.load(
            '/shirt_baked.glb',
            (gltf: any) => {
                const model = gltf.scene;

                // Apply initial material
                console.log('--- Scene Hierarchy ---');
                model.traverse((child: any) => {
                    console.log(`${child.type}: ${child.name}`);
                    if (child instanceof THREE.Mesh) {
                        child.castShadow = true;
                        child.receiveShadow = true;
                        child.material = makeMaterial(shirtColor, fabricType);
                    }
                });
                console.log('-----------------------');

                // Centre and scale
                const box = new THREE.Box3().setFromObject(model);
                const center = box.getCenter(new THREE.Vector3());
                const size = box.getSize(new THREE.Vector3());
                const maxDim = Math.max(size.x, size.y, size.z);
                const scale = 1.6 / maxDim;

                model.position.sub(center);
                model.scale.setScalar(scale);

                scene.add(model);
                modelRef.current = model;
                setLoading(false);
                // Apply any pending texture (or debug grid) now that model is ready
                setTimeout(() => rebuildTexture(), 100);
            },
            undefined,
            (error: any) => {
                console.error('Failed to load t-shirt model:', error);
                setLoading(false);
            }
        );

        /* Render loop */
        const animate = () => {
            animIdRef.current = requestAnimationFrame(animate);
            ctrl.update();
            renderer.render(scene, camera);
        };
        animate();

        /* Resize */
        const onResize = () => {
            const w = container.clientWidth || 640;
            const h = container.clientHeight || 520;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
        };
        window.addEventListener('resize', onResize);

        /* Screenshot hook */
        if (onMount) {
            onMount(() => {
                if (rendererRef.current && sceneRef.current && cameraRef.current) {
                    rendererRef.current.render(sceneRef.current, cameraRef.current);
                    return rendererRef.current.domElement.toDataURL('image/png');
                }
                return null;
            });
        }

        return () => {
            window.removeEventListener('resize', onResize);
            cancelAnimationFrame(animIdRef.current);
            ctrl.dispose();
            renderer.dispose();
            if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    /* ── When design texture source changes: load the image ── */
    useEffect(() => {
        if (!designTexture) {
            designImgRef.current = null;
            rebuildTexture();
            return;
        }

        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            designImgRef.current = img;
            rebuildTexture();
        };
        img.onerror = () => {
            designImgRef.current = null;
            rebuildTexture();
        };
        img.src = designTexture;
    }, [designTexture, rebuildTexture]);

    /* ── When shirt color, fabric, or placement changes: re-composite ── */
    useEffect(() => {
        rebuildTexture();
    }, [shirtColor, fabricType, designPlacement, rebuildTexture]);

    if (webglError) {
        return (
            <div style={{
                width: '100%', height: '100%', minHeight: 420,
                display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center',
                background: '#f5f5f0', color: '#888', gap: 8, fontSize: 13,
            }}>
                <p style={{ fontWeight: 600 }}>WebGL not supported</p>
                <p style={{ fontSize: 11 }}>Enable hardware acceleration in your browser.</p>
            </div>
        );
    }

    return (
        <div ref={containerRef} style={{ width: '100%', height: '100%', minHeight: 420, position: 'relative' }}>
            {loading && (
                <div style={{
                    position: 'absolute', inset: 0,
                    display: 'flex', flexDirection: 'column',
                    alignItems: 'center', justifyContent: 'center',
                    background: '#f4f4f0', gap: 12, zIndex: 10,
                }}>
                    <div style={{
                        width: 28, height: 28,
                        border: '2.5px solid #e0e0dc',
                        borderTop: '2.5px solid #111',
                        borderRadius: '50%',
                        animation: 'spin 0.8s linear infinite',
                    }} />
                    <p style={{ fontSize: 12, color: '#888', fontWeight: 500, letterSpacing: '0.04em' }}>
                        Loading 3D model...
                    </p>
                    <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
                </div>
            )}
        </div>
    );
};

export default ThreeViewer;