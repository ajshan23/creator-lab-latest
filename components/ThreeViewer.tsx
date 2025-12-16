'use client';
import React, { useRef, useEffect } from 'react';
import * as THREE from 'three';
// @ts-ignore
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SleeveLength, FabricType } from '@/types';

interface ThreeViewerProps {
    shirtColor: string;
    designTexture: string | null;
    sleeveLength: SleeveLength;
    fabricType: FabricType;
    onMount?: (captureScreenshot: () => string | null) => void;
}

const ThreeViewer: React.FC<ThreeViewerProps> = ({
    shirtColor,
    designTexture,
    sleeveLength,
    fabricType,
    onMount
}) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const controlsRef = useRef<any>(null);
    const shirtGroupRef = useRef<THREE.Group | null>(null);
    const printMeshRef = useRef<THREE.Mesh | null>(null);
    const animationIdRef = useRef<number>(0);

    useEffect(() => {
        if (!containerRef.current) return;

        const container = containerRef.current;
        const width = container.clientWidth;
        const height = container.clientHeight || 500;

        console.log('Creating T-shirt 3D model...');

        // Scene
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0xf5f5f5);
        sceneRef.current = scene;

        // Camera
        const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
        camera.position.set(0, 0.8, 3);
        cameraRef.current = camera;

        // Renderer
        const renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setSize(width, height);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.shadowMap.enabled = true;
        rendererRef.current = renderer;
        container.appendChild(renderer.domElement);

        // Lights
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
        scene.add(ambientLight);

        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.6);
        directionalLight.position.set(5, 10, 5);
        directionalLight.castShadow = true;
        scene.add(directionalLight);

        const fillLight = new THREE.DirectionalLight(0xffffff, 0.3);
        fillLight.position.set(-5, 5, -5);
        scene.add(fillLight);

        // T-shirt Group
        const shirtGroup = new THREE.Group();
        scene.add(shirtGroup);
        shirtGroupRef.current = shirtGroup;

        const shirtColor3D = new THREE.Color(shirtColor);
        const fabricMaterial = new THREE.MeshStandardMaterial({
            color: shirtColor3D,
            roughness: 0.8,
            metalness: 0.05,
        });

        // Create proper t-shirt body using BoxGeometry for main torso
        const torsoGeometry = new THREE.BoxGeometry(1.4, 1.5, 0.35);
        const torsoMesh = new THREE.Mesh(torsoGeometry, fabricMaterial.clone());
        torsoMesh.position.set(0, 0.75, 0);
        torsoMesh.castShadow = true;
        shirtGroup.add(torsoMesh);

        // Create shoulders (wider top part)
        const shoulderGeometry = new THREE.BoxGeometry(1.7, 0.2, 0.35);
        const shoulderMesh = new THREE.Mesh(shoulderGeometry, fabricMaterial.clone());
        shoulderMesh.position.set(0, 1.55, 0);
        shoulderMesh.castShadow = true;
        shirtGroup.add(shoulderMesh);

        // Create sleeves based on sleeve length selection
        const createSleeve = (isLeft: boolean) => {
            const sleeveGroup = new THREE.Group();

            // Determine sleeve length and dimensions
            let sleeveHeight = 0.5; // Short by default
            let bottomRadius = 0.15;

            if (sleeveLength === 'Sleeveless') {
                return null; // No sleeves
            } else if (sleeveLength === 'Half Sleeve') {
                sleeveHeight = 0.8;
                bottomRadius = 0.14;
            } else if (sleeveLength === '3/4 Sleeve') {
                sleeveHeight = 1.1;
                bottomRadius = 0.13;
            } else if (sleeveLength === 'Long Sleeve') {
                sleeveHeight = 1.4;
                bottomRadius = 0.12;
            }

            // Sleeve geometry (tapered cylinder)
            const sleeveGeo = new THREE.CylinderGeometry(0.18, bottomRadius, sleeveHeight, 16);
            const sleeve = new THREE.Mesh(sleeveGeo, fabricMaterial.clone());
            sleeve.rotation.z = Math.PI / 2;
            sleeve.castShadow = true;
            sleeveGroup.add(sleeve);

            return sleeveGroup;
        };

        const leftSleeveGroup = createSleeve(true);
        if (leftSleeveGroup) {
            leftSleeveGroup.position.set(-0.95, 1.5, 0);
            shirtGroup.add(leftSleeveGroup);
        }

        const rightSleeveGroup = createSleeve(false);
        if (rightSleeveGroup) {
            rightSleeveGroup.position.set(0.95, 1.5, 0);
            shirtGroup.add(rightSleeveGroup);
        }

        // Neckline (circular collar)
        const neckGeometry = new THREE.CylinderGeometry(0.25, 0.25, 0.1, 32);
        const neckMesh = new THREE.Mesh(neckGeometry, fabricMaterial.clone());
        neckMesh.position.set(0, 1.7, 0);
        shirtGroup.add(neckMesh);

        // Design Print Area (front of shirt)
        const printGeometry = new THREE.PlaneGeometry(1.0, 1.0);
        const printMaterial = new THREE.MeshBasicMaterial({
            color: 0xffffff, // White background
            side: THREE.FrontSide,
            transparent: false,
        });
        const printPlane = new THREE.Mesh(printGeometry, printMaterial);
        printPlane.position.set(0, 0.75, 0.18);
        shirtGroup.add(printPlane);
        printMeshRef.current = printPlane;

        // Controls
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.05;
        controls.minDistance = 1.5;
        controls.maxDistance = 6;
        controls.target.set(0, 0.8, 0);
        controls.update();
        controlsRef.current = controls;

        // Animation
        const animate = () => {
            animationIdRef.current = requestAnimationFrame(animate);
            controls.update();
            renderer.render(scene, camera);
        };
        animate();

        // Resize handler
        const handleResize = () => {
            if (!container || !camera || !renderer) return;
            const w = container.clientWidth;
            const h = container.clientHeight || 500;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
        };
        window.addEventListener('resize', handleResize);

        console.log('T-shirt 3D model created successfully');

        // Expose screenshot capture function to parent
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
            window.removeEventListener('resize', handleResize);
            cancelAnimationFrame(animationIdRef.current);
            controls?.dispose();
            renderer?.dispose();
            if (container.contains(renderer.domElement)) {
                container.removeChild(renderer.domElement);
            }
        };
    }, []);

    // Rebuild shirt when sleeve length or fabric changes
    useEffect(() => {
        if (!shirtGroupRef.current || !sceneRef.current) return;

        // Store current texture before clearing
        const currentTexture = printMeshRef.current?.material instanceof THREE.MeshBasicMaterial
            ? printMeshRef.current.material.map
            : null;

        // Clear existing shirt
        while (shirtGroupRef.current.children.length > 0) {
            const child = shirtGroupRef.current.children[0];
            if (child instanceof THREE.Mesh) {
                child.geometry?.dispose();
                if (child.material instanceof THREE.Material && child !== printMeshRef.current) {
                    child.material.dispose();
                }
            }
            shirtGroupRef.current.remove(child);
        }

        const shirtColor3D = new THREE.Color(shirtColor);
        const fabricMaterial = new THREE.MeshStandardMaterial({
            color: shirtColor3D,
            roughness: 0.8,
            metalness: 0.05,
        });

        // Recreate torso
        const torsoGeometry = new THREE.BoxGeometry(1.4, 1.5, 0.35);
        const torsoMesh = new THREE.Mesh(torsoGeometry, fabricMaterial.clone());
        torsoMesh.position.set(0, 0.75, 0);
        torsoMesh.castShadow = true;
        shirtGroupRef.current.add(torsoMesh);

        // Recreate shoulders
        const shoulderGeometry = new THREE.BoxGeometry(1.7, 0.2, 0.35);
        const shoulderMesh = new THREE.Mesh(shoulderGeometry, fabricMaterial.clone());
        shoulderMesh.position.set(0, 1.55, 0);
        shoulderMesh.castShadow = true;
        shirtGroupRef.current.add(shoulderMesh);

        // Recreate sleeves based on current selection
        const createSleeve = () => {
            let sleeveHeight = 0.5;
            let bottomRadius = 0.15;

            if (sleeveLength === 'Sleeveless') {
                return null;
            } else if (sleeveLength === 'Half Sleeve') {
                sleeveHeight = 0.8;
                bottomRadius = 0.14;
            } else if (sleeveLength === '3/4 Sleeve') {
                sleeveHeight = 1.1;
                bottomRadius = 0.13;
            } else if (sleeveLength === 'Long Sleeve') {
                sleeveHeight = 1.4;
                bottomRadius = 0.12;
            }

            const sleeveGeo = new THREE.CylinderGeometry(0.18, bottomRadius, sleeveHeight, 16);
            const sleeve = new THREE.Mesh(sleeveGeo, fabricMaterial.clone());
            sleeve.rotation.z = Math.PI / 2;
            sleeve.castShadow = true;
            return sleeve;
        };

        const leftSleeve = createSleeve();
        if (leftSleeve) {
            leftSleeve.position.set(-0.95, 1.5, 0);
            shirtGroupRef.current.add(leftSleeve);
        }

        const rightSleeve = createSleeve();
        if (rightSleeve) {
            rightSleeve.position.set(0.95, 1.5, 0);
            shirtGroupRef.current.add(rightSleeve);
        }

        // Recreate neckline
        const neckGeometry = new THREE.CylinderGeometry(0.25, 0.25, 0.1, 32);
        const neckMesh = new THREE.Mesh(neckGeometry, fabricMaterial.clone());
        neckMesh.position.set(0, 1.7, 0);
        shirtGroupRef.current.add(neckMesh);

        // Recreate print area with preserved texture
        const printGeometry = new THREE.PlaneGeometry(1.0, 1.0);
        const printMaterial = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            side: THREE.FrontSide,
            transparent: currentTexture ? true : false,
            map: currentTexture, // Reapply existing texture
        });
        const printPlane = new THREE.Mesh(printGeometry, printMaterial);
        printPlane.position.set(0, 0.75, 0.18);
        shirtGroupRef.current.add(printPlane);
        printMeshRef.current = printPlane;

    }, [sleeveLength, fabricType, shirtColor]);

    // Update shirt color
    useEffect(() => {
        if (!shirtGroupRef.current) return;

        const color = new THREE.Color(shirtColor);
        shirtGroupRef.current.traverse((child) => {
            if (child instanceof THREE.Mesh && child !== printMeshRef.current) {
                if (child.material instanceof THREE.MeshStandardMaterial) {
                    child.material.color.copy(color);
                    child.material.needsUpdate = true;
                }
            }
        });

        if (
            printMeshRef.current &&
            printMeshRef.current.material instanceof THREE.MeshBasicMaterial &&
            !designTexture
        ) {
            printMeshRef.current.material.color.copy(color);
            printMeshRef.current.material.needsUpdate = true;
        }
    }, [shirtColor, designTexture]);

    // Update design texture
    useEffect(() => {
        if (!printMeshRef.current || !designTexture) return;

        const loader = new THREE.TextureLoader();
        loader.load(designTexture, (texture) => {
            if (
                printMeshRef.current &&
                printMeshRef.current.material instanceof THREE.MeshBasicMaterial
            ) {
                printMeshRef.current.material.map = texture;
                printMeshRef.current.material.color.setHex(0xffffff); // Keep white to show true colors
                printMeshRef.current.material.transparent = true;
                printMeshRef.current.material.needsUpdate = true;
            }
        });
    }, [designTexture]);

    return <div ref={containerRef} style={{ width: '100%', height: '500px' }} />;
};

export default ThreeViewer;