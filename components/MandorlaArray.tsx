'use client';

import React, { useEffect, useRef } from "react";
import * as THREE from "three";

export default function MandorlaArray() {
  const leftCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rightCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const animRef = useRef<number | null>(null);

  useEffect(() => {
    const leftCanvas = leftCanvasRef.current!;
    const rightCanvas = rightCanvasRef.current!;
    if (!leftCanvas || !rightCanvas) return;

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);

    // Add a few objects to give depth
    const sphereGeo = new THREE.SphereGeometry(0.8, 48, 48);
    const sphereMat = new THREE.MeshStandardMaterial({ color: 0x88ccff, roughness: 0.35, metalness: 0.05 });
    const sphere = new THREE.Mesh(sphereGeo, sphereMat);
    scene.add(sphere);

    // Add subtle parallax layers
    const nearGeo = new THREE.TorusKnotGeometry(0.4, 0.12, 96, 16);
    const nearMat = new THREE.MeshStandardMaterial({ color: 0xffcc88, roughness: 0.6 });
    const near = new THREE.Mesh(nearGeo, nearMat);
    near.position.set(0.8, -0.4, 1.0);
    scene.add(near);

    const farGeo = new THREE.BoxGeometry(1.2, 1.2, 1.2);
    const farMat = new THREE.MeshStandardMaterial({ color: 0x88ffcc, roughness: 0.8, opacity: 0.85, transparent: true });
    const far = new THREE.Mesh(farGeo, farMat);
    far.position.set(-0.6, 0.6, -0.6);
    scene.add(far);

    // Lights
    const hemi = new THREE.HemisphereLight(0x8888aa, 0x222233, 0.8);
    scene.add(hemi);
    const p = new THREE.PointLight(0xffffff, 0.9, 0, 2);
    p.position.set(3, 3, 3);
    scene.add(p);

    // Cameras
    const fov = 60;
    // Maintain square aspect for each canvas — we'll size the renderer to match the DOM canvas pixel size.
    const leftCam = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
    const rightCam = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);

    const eyeSeparation = 0.06;
    leftCam.position.set(-eyeSeparation / 2, 0, 3);
    rightCam.position.set(eyeSeparation / 2, 0, 3);
    leftCam.lookAt(0, 0, 0);
    rightCam.lookAt(0, 0, 0);

    // Renderers (attach to specific canvas elements)
    const leftRenderer = new THREE.WebGLRenderer({ canvas: leftCanvas, antialias: true, alpha: true });
    const rightRenderer = new THREE.WebGLRenderer({ canvas: rightCanvas, antialias: true, alpha: true });

    // Setup pixel ratios and sizes to match CSS size (responsive)
    function resizeRendererToDisplaySize(renderer: THREE.WebGLRenderer, canvas: HTMLCanvasElement) {
      const dpr = Math.max(1, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(1, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        renderer.setSize(width, height, false);
      }
      return { width, height };
    }

    // Touch / pointer state for potential interactive control
    const state = {
      leftPadPos: { x: 0, y: 0 },
      rightPadPos: { x: 0, y: 0 }
    };

    // Attach simple pointer handlers for left/right overlay pads (they are outside this component but we provide handlers)
    function bindPadHandlers() {
      // left pad: listen to canvas container leftCanvas.parentElement
      const leftWrapper = leftCanvas.parentElement;
      const rightWrapper = rightCanvas.parentElement;
      if (!leftWrapper || !rightWrapper) return;

      leftWrapper.addEventListener("pointermove", (ev: PointerEvent) => {
        const r = leftCanvas.getBoundingClientRect();
        state.leftPadPos = { x: (ev.clientX - r.left) / r.width, y: (ev.clientY - r.top) / r.height };
      });
      rightWrapper.addEventListener("pointermove", (ev: PointerEvent) => {
        const r = rightCanvas.getBoundingClientRect();
        state.rightPadPos = { x: (ev.clientX - r.left) / r.width, y: (ev.clientY - r.top) / r.height };
      });

      // prevent scrolling on touch
      leftWrapper.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
      rightWrapper.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
    }
    bindPadHandlers();

    // Animation
    const clock = new THREE.Clock();
    function render() {
      // resize renderers to CSS size
      const leftSize = resizeRendererToDisplaySize(leftRenderer, leftCanvas);
      const rightSize = resizeRendererToDisplaySize(rightRenderer, rightCanvas);

      // Keep camera aspect in sync with canvas
      leftCam.aspect = leftSize.width / leftSize.height;
      rightCam.aspect = rightSize.width / rightSize.height;
      leftCam.updateProjectionMatrix();
      rightCam.updateProjectionMatrix();

      const t = clock.getElapsedTime();
      // simple motion
      sphere.rotation.y = t * 0.35;
      sphere.rotation.x = Math.sin(t * 0.32) * 0.08;
      near.rotation.y = -t * 0.6;
      far.rotation.x = t * 0.2;

      // apply tiny convergence tweaks based on pad positions (this is optional, but shows how to wire controls)
      const convergeOffset = (state.leftPadPos.x - 0.5) * 0.06; // from left pad
      leftCam.position.x = -eyeSeparation / 2 + convergeOffset;
      rightCam.position.x = eyeSeparation / 2 + (state.rightPadPos.x - 0.5) * 0.06;

      leftCam.lookAt(0, 0, 0);
      rightCam.lookAt(0, 0, 0);

      leftRenderer.render(scene, leftCam);
      rightRenderer.render(scene, rightCam);

      animRef.current = requestAnimationFrame(render);
    }

    render();

    // cleanup
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
      leftRenderer.dispose();
      rightRenderer.dispose();
      sphereGeo.dispose?.();
      sphereMat.dispose?.();
    };
  }, []);

  return (
    <div className="app-root">
      <div className="mandorla-container" style={{ position: "relative" }}>
        <div className="eye-wrapper">
          <canvas ref={leftCanvasRef} className="mandorla-canvas" />
        </div>

        <div className="eye-wrapper">
          <canvas ref={rightCanvasRef} className="mandorla-canvas" />
        </div>

        {/* overlay touch pads — keep them transparent so fingers don't occlude canvas */}
        <div className="touch-pad left" aria-hidden />
        <div className="touch-pad right" aria-hidden />
      </div>
    </div>
  );
}
