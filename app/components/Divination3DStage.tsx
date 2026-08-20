"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

type CastPhase = "idle" | "gather" | "air" | "bounce" | "settle";
type WheelSet = "first" | "second" | "third";

type Divination3DStageProps = {
  labels: Array<string | number>;
  mode: WheelSet;
  phase: CastPhase;
  rolling: boolean;
  ambient?: boolean;
};

type WheelMotion = {
  baseX: number;
  baseZ: number;
  landX: number;
  landZ: number;
  spinX: number;
  spinY: number;
  spinZ: number;
};

const seeded = (seed: number) => {
  const value = Math.sin(seed * 9283.17 + 17.31) * 43758.5453;
  return value - Math.floor(value);
};

export default function Divination3DStage({
  labels,
  mode,
  phase,
  rolling,
  ambient = false,
}: Divination3DStageProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ labels, mode, phase, rolling });
  const castStartedRef = useRef(0);
  const wasRollingRef = useRef(false);
  const updateSceneRef = useRef<
    ((nextLabels: Array<string | number>, nextMode: WheelSet) => void) | null
  >(null);
  const [fallback, setFallback] = useState(false);
  const labelKey = labels.join("|");

  useEffect(() => {
    stateRef.current = {
      labels: labelKey.split("|"),
      mode,
      phase,
      rolling,
    };
  }, [labelKey, mode, phase, rolling]);

  useEffect(() => {
    if (rolling && !wasRollingRef.current) {
      castStartedRef.current = performance.now();
    }
    wasRollingRef.current = rolling;
  }, [rolling]);

  useEffect(() => {
    updateSceneRef.current?.(labelKey.split("|"), mode);
  }, [labelKey, mode]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let frame = 0;
    let resizeObserver: ResizeObserver | null = null;
    const cleanups: Array<() => void> = [];

    const setup = async () => {
      try {
        if (disposed || !host) return;

        const scene = new THREE.Scene();
        scene.fog = new THREE.FogExp2(0x09130f, ambient ? 0.075 : 0.055);

        const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60);
        camera.position.set(0, ambient ? 7.7 : 6.5, ambient ? 9.8 : 8.2);
        camera.lookAt(0, 0.25, 0);

        const renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = ambient ? 0.9 : 1.08;
        renderer.shadowMap.enabled = !ambient;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.domElement.setAttribute("aria-hidden", "true");
        host.appendChild(renderer.domElement);

        const woodTexture = await new THREE.TextureLoader().loadAsync(
          "/images/divination-wheel-wood.webp",
        );
        if (disposed) {
          woodTexture.dispose();
          renderer.dispose();
          renderer.domElement.remove();
          return;
        }
        woodTexture.colorSpace = THREE.SRGBColorSpace;
        woodTexture.wrapS = THREE.RepeatWrapping;
        woodTexture.wrapT = THREE.RepeatWrapping;
        woodTexture.repeat.set(1.35, 2.4);
        woodTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();

        const world = new THREE.Group();
        scene.add(world);

        const clothCanvas = document.createElement("canvas");
        clothCanvas.width = 512;
        clothCanvas.height = 512;
        const clothContext = clothCanvas.getContext("2d");
        if (clothContext) {
          const gradient = clothContext.createRadialGradient(
            240,
            218,
            20,
            256,
            256,
            360,
          );
          gradient.addColorStop(0, "#713f3b");
          gradient.addColorStop(0.45, "#48242a");
          gradient.addColorStop(1, "#1b1218");
          clothContext.fillStyle = gradient;
          clothContext.fillRect(0, 0, 512, 512);
          clothContext.globalAlpha = 0.12;
          for (let index = 0; index < 130; index += 1) {
            clothContext.strokeStyle =
              index % 2 ? "rgba(255,220,186,.22)" : "rgba(12,5,8,.5)";
            clothContext.beginPath();
            const offset = index * 7 - 400;
            clothContext.moveTo(offset, 0);
            clothContext.lineTo(offset + 512, 512);
            clothContext.stroke();
          }
        }
        const clothTexture = new THREE.CanvasTexture(clothCanvas);
        clothTexture.colorSpace = THREE.SRGBColorSpace;
        clothTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();

        const cloth = new THREE.Mesh(
          new THREE.CircleGeometry(4.35, 96),
          new THREE.MeshStandardMaterial({
            map: clothTexture,
            color: 0xffffff,
            roughness: 0.92,
            metalness: 0,
          }),
        );
        cloth.rotation.x = -Math.PI / 2;
        cloth.position.y = -0.06;
        cloth.receiveShadow = true;
        world.add(cloth);

        const clothRim = new THREE.Mesh(
          new THREE.TorusGeometry(4.36, 0.035, 10, 128),
          new THREE.MeshStandardMaterial({
            color: 0x9b7749,
            metalness: 0.72,
            roughness: 0.3,
          }),
        );
        clothRim.rotation.x = Math.PI / 2;
        clothRim.position.y = -0.035;
        world.add(clothRim);

        const altar = new THREE.Mesh(
          new THREE.CylinderGeometry(5.45, 5.9, 0.62, 72),
          new THREE.MeshStandardMaterial({
            color: 0x2b1712,
            roughness: 0.62,
            metalness: 0.05,
          }),
        );
        altar.position.y = -0.42;
        altar.receiveShadow = true;
        world.add(altar);

        const halo = new THREE.Mesh(
          new THREE.RingGeometry(3.15, 3.19, 96),
          new THREE.MeshBasicMaterial({
            color: 0xd2a969,
            transparent: true,
            opacity: ambient ? 0.11 : 0.2,
            side: THREE.DoubleSide,
          }),
        );
        halo.rotation.x = -Math.PI / 2;
        halo.position.y = 0.012;
        world.add(halo);

        const ambientLight = new THREE.HemisphereLight(0xf4d8a5, 0x0b1712, 1.35);
        scene.add(ambientLight);

        const keyLight = new THREE.SpotLight(
          0xffd18a,
          ambient ? 35 : 62,
          25,
          Math.PI / 5.5,
          0.52,
          1.2,
        );
        keyLight.position.set(-3.5, 8, 4.5);
        keyLight.target.position.set(0, 0, 0);
        keyLight.castShadow = !ambient;
        keyLight.shadow.mapSize.set(1024, 1024);
        scene.add(keyLight, keyLight.target);

        const rimLight = new THREE.PointLight(0x5cb89d, 19, 13, 1.6);
        rimLight.position.set(4.2, 2.8, -3.8);
        scene.add(rimLight);

        const warmLight = new THREE.PointLight(0xb84f34, 14, 10, 1.8);
        warmLight.position.set(-4.5, 1.2, -1.5);
        scene.add(warmLight);

        const dustCount = ambient ? 75 : 130;
        const dustPositions = new Float32Array(dustCount * 3);
        for (let index = 0; index < dustCount; index += 1) {
          dustPositions[index * 3] = (seeded(index + 1) - 0.5) * 10;
          dustPositions[index * 3 + 1] = seeded(index + 101) * 4.8 + 0.2;
          dustPositions[index * 3 + 2] = (seeded(index + 201) - 0.5) * 9;
        }
        const dustGeometry = new THREE.BufferGeometry();
        dustGeometry.setAttribute(
          "position",
          new THREE.BufferAttribute(dustPositions, 3),
        );
        const dust = new THREE.Points(
          dustGeometry,
          new THREE.PointsMaterial({
            color: 0xe8c784,
            size: ambient ? 0.025 : 0.035,
            transparent: true,
            opacity: ambient ? 0.25 : 0.52,
            depthWrite: false,
          }),
        );
        scene.add(dust);

        const wheelGroup = new THREE.Group();
        world.add(wheelGroup);
        const wheelMeshes: Array<
          THREE.Group & {
            userData: {
              motion: WheelMotion;
              index: number;
              inscriptionMaterial: THREE.MeshBasicMaterial;
              woodMaterial: THREE.MeshStandardMaterial;
            };
          }
        > = [];
        const textureCache: THREE.Texture[] = [];

        const makeInscription = (label: string) => {
          const canvas = document.createElement("canvas");
          canvas.width = 256;
          canvas.height = 420;
          const context = canvas.getContext("2d");
          if (context) {
            context.clearRect(0, 0, canvas.width, canvas.height);
            const glow = context.createRadialGradient(128, 205, 8, 128, 205, 130);
            glow.addColorStop(0, "rgba(248,211,131,.20)");
            glow.addColorStop(1, "rgba(248,211,131,0)");
            context.fillStyle = glow;
            context.fillRect(0, 0, 256, 420);
            context.textAlign = "center";
            context.textBaseline = "middle";
            context.font =
              label.length > 2
                ? '600 64px "Songti SC", "STSong", serif'
                : '600 92px "Songti SC", "STSong", serif';
            context.shadowColor = "rgba(255,220,148,.34)";
            context.shadowBlur = 8;
            context.fillStyle = "#f0cf88";
            const glyphs = Array.from(label);
            if (glyphs.length <= 2) {
              context.fillText(label, 128, 208);
            } else {
              glyphs.slice(0, 4).forEach((glyph, index) => {
                context.fillText(glyph, 128, 104 + index * 70);
              });
            }
          }
          const texture = new THREE.CanvasTexture(canvas);
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
          textureCache.push(texture);
          return texture;
        };

        const wheelLayout = (index: number, total: number) => {
          const columns = total > 8 ? 5 : total > 4 ? 3 : Math.max(1, total);
          const row = Math.floor(index / columns);
          const column = index % columns;
          const rowLength = Math.min(columns, total - row * columns);
          return {
            x: (column - (rowLength - 1) / 2) * (total > 8 ? 1.06 : 1.28),
            z:
              (row - (Math.ceil(total / columns) - 1) / 2) *
              (total > 8 ? 1.55 : 1.72),
          };
        };

        const buildWheel = (label: string, index: number) => {
          const width = 0.62;
          const height = 1.34;
          const tip = height * 0.2;
          const shape = new THREE.Shape();
          shape.moveTo(0, height / 2);
          shape.lineTo(width / 2, height / 2 - tip);
          shape.lineTo(width / 2, -height / 2 + tip);
          shape.lineTo(0, -height / 2);
          shape.lineTo(-width / 2, -height / 2 + tip);
          shape.lineTo(-width / 2, height / 2 - tip);
          shape.closePath();

          const geometry = new THREE.ExtrudeGeometry(shape, {
            depth: 0.22,
            bevelEnabled: true,
            bevelSegments: 3,
            steps: 1,
            bevelSize: 0.035,
            bevelThickness: 0.025,
          });
          geometry.center();

          const wood = new THREE.MeshStandardMaterial({
            color: 0xd8a085,
            map: woodTexture,
            roughness: 0.54,
            metalness: 0.02,
          });
          const block = new THREE.Mesh(geometry, wood);
          block.castShadow = !ambient;
          block.receiveShadow = true;

          const inscriptionMaterial = new THREE.MeshBasicMaterial({
            map: makeInscription(label),
            transparent: true,
            depthWrite: false,
            toneMapped: false,
          });
          const inscription = new THREE.Mesh(
            new THREE.PlaneGeometry(width * 0.76, height * 0.62),
            inscriptionMaterial,
          );
          inscription.position.z = 0.151;
          block.add(inscription);

          const group = new THREE.Group() as THREE.Group & {
            userData: {
              motion: WheelMotion;
              index: number;
              inscriptionMaterial: THREE.MeshBasicMaterial;
              woodMaterial: THREE.MeshStandardMaterial;
            };
          };
          group.add(block);
          const { x, z } = wheelLayout(index, 10);
          group.userData = {
            index,
            inscriptionMaterial,
            woodMaterial: wood,
            motion: {
              baseX: x,
              baseZ: z,
              landX: x + (seeded(index + 31) - 0.5) * 0.58,
              landZ: z + (seeded(index + 61) - 0.5) * 0.5,
              spinX: (3.4 + seeded(index + 91) * 2.7) * Math.PI,
              spinY: (2.8 + seeded(index + 121) * 2.2) * Math.PI,
              spinZ:
                (seeded(index + 151) > 0.5 ? 1 : -1) *
                (2.6 + seeded(index + 181) * 2.6) *
                Math.PI,
            },
          };
          wheelGroup.add(group);
          wheelMeshes.push(group);
          return group;
        };

        Array.from({ length: 10 }, (_, index) => {
          const wheel = buildWheel(
            String(stateRef.current.labels[index] ?? "察"),
            index,
          );
          wheel.position.set(
            wheel.userData.motion.baseX,
            0.18,
            wheel.userData.motion.baseZ,
          );
          wheel.rotation.set(-Math.PI / 2, 0, (index % 3 - 1) * 0.055);
        });

        updateSceneRef.current = (nextLabels, nextMode) => {
          const total = Math.max(1, Math.min(10, nextLabels.length));
          wheelMeshes.forEach((wheel, index) => {
            wheel.visible = index < total;
            if (index >= total) return;
            const nextLabel = String(nextLabels[index]);
            const oldTexture = wheel.userData.inscriptionMaterial.map;
            wheel.userData.inscriptionMaterial.map = makeInscription(nextLabel);
            wheel.userData.inscriptionMaterial.needsUpdate = true;
            oldTexture?.dispose();
            wheel.userData.woodMaterial.color.setHex(
              nextMode === "second"
                ? 0xd3a17d
                : nextMode === "third"
                  ? 0xc98f78
                  : 0xd8a085,
            );
            const { x, z } = wheelLayout(index, total);
            const motion = wheel.userData.motion;
            motion.baseX = x;
            motion.baseZ = z;
            motion.landX = x + (seeded(index + 31) - 0.5) * 0.58;
            motion.landZ = z + (seeded(index + 61) - 0.5) * 0.5;
            if (!stateRef.current.rolling) {
              wheel.position.set(x, 0.18, z);
              wheel.rotation.set(-Math.PI / 2, 0, (index % 3 - 1) * 0.055);
            }
          });
        };
        updateSceneRef.current(stateRef.current.labels, stateRef.current.mode);

        const skinMaterial = new THREE.MeshStandardMaterial({
          color: 0xb97958,
          roughness: 0.68,
          metalness: 0,
        });
        const nailMaterial = new THREE.MeshStandardMaterial({
          color: 0xd7a28a,
          roughness: 0.56,
        });
        const buildHand = (side: -1 | 1) => {
          const hand = new THREE.Group();
          const palm = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.3, 0.58, 7, 14),
            skinMaterial,
          );
          palm.scale.x = 1.18;
          palm.castShadow = !ambient;
          hand.add(palm);
          const fingerLengths = [0.48, 0.57, 0.61, 0.56];
          fingerLengths.forEach((length, index) => {
            const finger = new THREE.Mesh(
              new THREE.CapsuleGeometry(0.075, length, 5, 9),
              skinMaterial,
            );
            finger.position.set((index - 1.5) * 0.145, 0.56 + length * 0.42, 0);
            finger.rotation.z = (index - 1.5) * -0.035;
            finger.castShadow = !ambient;
            hand.add(finger);
            const nail = new THREE.Mesh(
              new THREE.SphereGeometry(0.057, 10, 8),
              nailMaterial,
            );
            nail.scale.set(0.78, 1.15, 0.24);
            nail.position.set(
              (index - 1.5) * 0.145,
              0.76 + length * 0.62,
              -0.068,
            );
            hand.add(nail);
          });
          const thumb = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.09, 0.36, 5, 10),
            skinMaterial,
          );
          thumb.position.set(side * -0.36, 0.22, 0);
          thumb.rotation.z = side * 0.82;
          thumb.castShadow = !ambient;
          hand.add(thumb);
          hand.scale.set(side, 1, 1);
          hand.rotation.x = -Math.PI / 2;
          hand.visible = false;
          scene.add(hand);
          return hand;
        };
        const leftHand = buildHand(-1);
        const rightHand = buildHand(1);

        const impactRingMaterial = new THREE.MeshBasicMaterial({
          color: 0xe8bd76,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const impactRing = new THREE.Mesh(
          new THREE.RingGeometry(0.8, 0.84, 96),
          impactRingMaterial,
        );
        impactRing.rotation.x = -Math.PI / 2;
        impactRing.position.y = 0.03;
        scene.add(impactRing);

        const pointer = { x: 0, y: 0 };
        const updatePointer = (event: PointerEvent) => {
          const rect = host.getBoundingClientRect();
          pointer.x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
          pointer.y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
        };
        host.addEventListener("pointermove", updatePointer, { passive: true });
        cleanups.push(() => host.removeEventListener("pointermove", updatePointer));

        const clock = new THREE.Clock();
        const easeOut = (value: number) => 1 - Math.pow(1 - value, 3);
        const easeInOut = (value: number) =>
          value < 0.5
            ? 4 * value * value * value
            : 1 - Math.pow(-2 * value + 2, 3) / 2;

        const render = () => {
          if (disposed) return;
          const elapsed = clock.getElapsedTime();
          const active = stateRef.current.rolling;
          const castProgress = active
            ? Math.min(
                1,
                (performance.now() - castStartedRef.current) / 4300,
              )
            : 1;

          wheelMeshes.forEach((wheel) => {
            const { motion, index } = wheel.userData;
            const delay = Math.min(0.1, index * 0.009);
            const progress = Math.max(
              0,
              Math.min(1, (castProgress - delay) / (1 - delay)),
            );
            if (active) {
              if (progress < 0.24) {
                const gather = easeInOut(progress / 0.24);
                wheel.position.x = motion.baseX * (1 - gather * 0.66);
                wheel.position.z = motion.baseZ * (1 - gather * 0.66) + 0.7 * gather;
                wheel.position.y = 0.18 + gather * 0.72;
              } else {
                const flight = (progress - 0.24) / 0.76;
                const move = easeOut(flight);
                wheel.position.x =
                  motion.baseX * 0.34 +
                  (motion.landX - motion.baseX * 0.34) * move;
                wheel.position.z =
                  motion.baseZ * 0.34 +
                  0.7 +
                  (motion.landZ - motion.baseZ * 0.34 - 0.7) * move;
                wheel.position.y =
                  0.18 +
                  Math.sin(Math.min(1, flight) * Math.PI) *
                    (2.25 + seeded(index + 240) * 0.85) *
                    (1 - flight * 0.16) +
                  Math.abs(Math.sin(flight * Math.PI * 4.5)) *
                    0.28 *
                    Math.pow(1 - flight, 2);
                wheel.rotation.x = -Math.PI / 2 + motion.spinX * move;
                wheel.rotation.y = motion.spinY * move;
                wheel.rotation.z = motion.spinZ * move;
              }
            } else {
              wheel.position.x += (motion.landX - wheel.position.x) * 0.08;
              wheel.position.z += (motion.landZ - wheel.position.z) * 0.08;
              wheel.position.y += (0.18 - wheel.position.y) * 0.12;
            }
          });

          const handProgress = castProgress;
          const handsVisible = active && handProgress < 0.58;
          leftHand.visible = handsVisible;
          rightHand.visible = handsVisible;
          if (handsVisible) {
            let handX = 3.7;
            let handZ = 3.35;
            let handY = 0.35;
            let handTilt = -Math.PI / 2;
            if (handProgress < 0.24) {
              const gather = easeInOut(handProgress / 0.24);
              handX = 3.7 - gather * 2.65;
              handZ = 3.35 - gather * 2.05;
              handY = 0.25 + gather * 0.58;
              handTilt = -Math.PI / 2 + gather * 0.08;
            } else {
              const throwProgress = Math.min(1, (handProgress - 0.24) / 0.34);
              const release = easeOut(throwProgress);
              handX = 1.05 + release * 1.15;
              handZ = 1.3 - release * 2.35;
              handY = 0.83 + Math.sin(throwProgress * Math.PI) * 0.8;
              handTilt = -Math.PI / 2 + release * 0.62;
            }
            leftHand.position.set(-handX, handY, handZ);
            rightHand.position.set(handX, handY, handZ);
            leftHand.rotation.set(handTilt, -0.08, -0.18);
            rightHand.rotation.set(handTilt, 0.08, 0.18);
          }

          const impact = active
            ? Math.max(0, 1 - Math.abs(castProgress - 0.67) * 8)
            : 0;
          impactRing.scale.setScalar(1 + impact * 3.8);
          impactRingMaterial.opacity = impact * 0.48;
          cloth.position.y = -0.06 - impact * 0.035;
          halo.rotation.z = elapsed * 0.035;
          dust.rotation.y = elapsed * 0.018;
          dust.position.y = Math.sin(elapsed * 0.23) * 0.08;

          const cameraTargetX = pointer.x * (ambient ? 0.28 : 0.42);
          const cameraTargetY =
            (ambient ? 7.7 : 6.5) + pointer.y * (ambient ? -0.12 : -0.22);
          camera.position.x += (cameraTargetX - camera.position.x) * 0.025;
          camera.position.y += (cameraTargetY - camera.position.y) * 0.025;
          camera.lookAt(pointer.x * 0.18, 0.25, pointer.y * -0.16);

          renderer.render(scene, camera);
          frame = requestAnimationFrame(render);
        };

        const resize = () => {
          const width = Math.max(1, host.clientWidth);
          const height = Math.max(1, host.clientHeight);
          renderer.setSize(width, height, false);
          camera.aspect = width / height;
          camera.updateProjectionMatrix();
        };
        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(host);
        resize();
        render();

        cleanups.push(() => {
          renderer.dispose();
          updateSceneRef.current = null;
          clothTexture.dispose();
          woodTexture.dispose();
          textureCache.forEach((texture) => texture.dispose());
          scene.traverse((item) => {
            const mesh = item as THREE.Mesh;
            mesh.geometry?.dispose?.();
            if (Array.isArray(mesh.material)) {
              mesh.material.forEach((material) => material.dispose());
            } else {
              mesh.material?.dispose?.();
            }
          });
          renderer.domElement.remove();
        });
      } catch (error) {
        console.error("Divination 3D stage failed to initialize", error);
        if (!disposed) setFallback(true);
      }
    };

    setup();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      cleanups.reverse().forEach((cleanup) => cleanup());
    };
  }, [ambient]);

  return (
    <div
      ref={hostRef}
      className={`divination-3d-stage ${ambient ? "ambient" : ""} ${fallback ? "fallback" : ""}`}
      data-phase={phase}
    >
      {fallback && (
        <div className="divination-3d-fallback" aria-hidden="true">
          <div className="fallback-hands">
            <span />
            <span />
          </div>
          <div className="fallback-wheel-set">
            {labels.slice(0, 10).map((label, index) => (
              <i key={`${String(label)}-${index}`}>{label}</i>
            ))}
          </div>
        </div>
      )}
      <div className="game-vignette" aria-hidden="true" />
      <div className="game-scanline" aria-hidden="true" />
    </div>
  );
}
