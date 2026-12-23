// js/home-avatar.js — Renders base_avatar.vrm on the Home page when wardrobe is empty
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const BASE_MODEL_PATH = "assets/models/base_avatar.vrm";
const WARDROBE_STORAGE_KEY = "fitcheck_wardrobe";

const DEFAULT_OUTFIT = {
  top: "#ffffff",    // White tee
  bottom: "#1d1d22", // Black baggy pants
  shoes: "#ffffff"   // White sneakers
};

const DEFAULT_POSE = {
  leftUpperArm:  { x: 0.12, y: 0.08,  z: -1.18 },
  leftLowerArm:  { x: -0.25, y: 0.15, z: -0.55 },
  rightUpperArm: { x: 0.12, y: -0.08, z: 1.18 },
  rightLowerArm: { x: -0.25, y: -0.15, z: 0.55 },
  leftUpperLeg:  { x: -0.08, y: 0.05, z: 0.08 },
  leftLowerLeg:  { x: 0.18,  y: 0.0,  z: 0.0 },
  rightUpperLeg: { x: 0.02,  y: -0.05, z: -0.04 },
  rightLowerLeg: { x: 0.06,  y: 0.0,  z: 0.0 },
  spine:         { x: 0.02,  y: -0.06, z: 0.02 },
  head:          { x: 0.03,  y: 0.08,  z: -0.05 }
};

function hasWardrobeClothes() {
  try {
    const raw = localStorage.getItem(WARDROBE_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0;
  } catch {
    return false;
  }
}

const stage = document.getElementById("home-avatar-stage");
if (stage && !hasWardrobeClothes()) {
  const scene = new THREE.Scene();

  const width = Math.max(stage.clientWidth, 300);
  const height = Math.max(stage.clientHeight, 440);

  const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 100);
  camera.position.set(0, 1.0, 3.6);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  stage.innerHTML = "";
  stage.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enableZoom = false;
  controls.target.set(0, 0.92, 0);
  controls.maxPolarAngle = Math.PI * 0.56;

  scene.add(new THREE.AmbientLight(0xffffff, 0.85));

  const keyLight = new THREE.DirectionalLight(0xfff8f4, 1.15);
  keyLight.position.set(2.5, 4, 3);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xffdde3, 0.45);
  rimLight.position.set(-2.5, 2, -2.5);
  scene.add(rimLight);

  function applyRigAndDefaultOutfit(root) {
    const rigBones = {};

    root.traverse((obj) => {
      if (obj.isBone) {
        obj.rotation.order = "YXZ";
        const n = obj.name.toLowerCase();

        if (n.includes("leftupperarm") || n.includes("j_bip_l_upperarm")) rigBones.leftUpperArm = obj;
        else if (n.includes("leftlowerarm") || n.includes("leftforearm") || n.includes("j_bip_l_lowerarm")) rigBones.leftLowerArm = obj;
        else if (n.includes("rightupperarm") || n.includes("j_bip_r_upperarm")) rigBones.rightUpperArm = obj;
        else if (n.includes("rightlowerarm") || n.includes("rightforearm") || n.includes("j_bip_r_lowerarm")) rigBones.rightLowerArm = obj;
        else if (n.includes("leftupperleg") || n.includes("j_bip_l_upperleg")) rigBones.leftUpperLeg = obj;
        else if (n.includes("leftlowerleg") || n.includes("j_bip_l_lowerleg")) rigBones.leftLowerLeg = obj;
        else if (n.includes("rightupperleg") || n.includes("j_bip_r_upperleg")) rigBones.rightUpperLeg = obj;
        else if (n.includes("rightlowerleg") || n.includes("j_bip_r_lowerleg")) rigBones.rightLowerLeg = obj;
        else if (n.includes("spine") || n.includes("j_bip_c_spine")) rigBones.spine = obj;
        else if (n.includes("head") || n.includes("j_bip_c_head")) rigBones.head = obj;
      }

      if (obj.isMesh && obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((mat) => {
          const name = (mat.name || "").toLowerCase();
          if (name.includes("top") || name.includes("shirt") || name.includes("coat") || name.includes("jacket")) {
            mat.color?.set(DEFAULT_OUTFIT.top);
          } else if (name.includes("bottom") || name.includes("pant") || name.includes("jean")) {
            mat.color?.set(DEFAULT_OUTFIT.bottom);
          } else if (name.includes("shoe") || name.includes("boot") || name.includes("sneaker")) {
            mat.color?.set(DEFAULT_OUTFIT.shoes);
          }
        });
      }
    });

    Object.entries(DEFAULT_POSE).forEach(([key, targetRot]) => {
      const bone = rigBones[key];
      if (bone) bone.rotation.set(targetRot.x, targetRot.y, targetRot.z);
    });
  }

  const loader = new GLTFLoader();
  loader.load(
    BASE_MODEL_PATH,
    (gltf) => {
      const avatarRoot = gltf.scene;
      const box = new THREE.Box3().setFromObject(avatarRoot);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());

      const baseScale = size.y > 0 ? 1.45 / size.y : 1;
      avatarRoot.scale.set(baseScale, baseScale, baseScale);
      avatarRoot.position.set(
        -center.x * baseScale,
        -box.min.y * baseScale,
        -center.z * baseScale
      );

      applyRigAndDefaultOutfit(avatarRoot);
      scene.add(avatarRoot);
    },
    undefined,
    (err) => {
      console.error("Failed to load default avatar:", err);
      stage.innerHTML = `<p>Could not load default avatar.</p>`;
    }
  );

  window.addEventListener("resize", () => {
    const w = Math.max(stage.clientWidth, 300);
    const h = Math.max(stage.clientHeight, 440);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });

  function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
  }
  animate();
}