// js/avatar.js — Loads base_avatar.vrm with single reference pose & default outfit colors
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const MODEL_PATH = "assets/models/base_avatar.vrm";
const STORAGE_KEY = "fitcheck_avatar";

const DEFAULT_AVATAR = {
  height: 175,
  skin: "#f2cbb4",
  hairColor: "#23202a"
};

// Default outfit colors (recolors existing VRM clothing materials)
const DEFAULT_OUTFIT = {
  top: "#ffffff",    // White tee
  bottom: "#3b5998", // Blue denim jeans
  shoes: "#ffffff"   // White sneakers
};

// Single casual stance matching your reference (slight head tilt, hands near pockets, crossed/relaxed leg stance)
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

function loadAvatarState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_AVATAR, ...JSON.parse(raw) };
    }
  } catch (err) {
    console.warn("Could not load avatar state:", err);
  }
  return { ...DEFAULT_AVATAR };
}

function saveAvatarState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn("Could not save avatar state:", err);
  }
}

const stage = document.getElementById("avatar-3d-stage");
if (stage) {
  let state = loadAvatarState();
  let avatarRoot = null;
  let baseScale = 1;
  let rawMinY = 0;

  const skinMaterials = [];
  const hairMaterials = [];
  const topMaterials = [];
  const bottomMaterials = [];
  const shoeMaterials = [];
  const rigBones = {};

  const scene = new THREE.Scene();

  const initialWidth = Math.max(stage.clientWidth, 300);
  const initialHeight = Math.max(stage.clientHeight, 480);

  const camera = new THREE.PerspectiveCamera(
    32,
    initialWidth / initialHeight,
    0.1,
    100
  );
  camera.position.set(0, 1.0, 3.6);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(initialWidth, initialHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  stage.innerHTML = "";
  stage.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.target.set(0, 0.92, 0);
  controls.minDistance = 1.2;
  controls.maxDistance = 6.0;
  controls.maxPolarAngle = Math.PI * 0.56;

  scene.add(new THREE.AmbientLight(0xffffff, 0.85));

  const keyLight = new THREE.DirectionalLight(0xfff8f4, 1.15);
  keyLight.position.set(2.5, 4, 3);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xffdde3, 0.45);
  rimLight.position.set(-2.5, 2, -2.5);
  scene.add(rimLight);

  function indexAvatarRigAndMaterials(root) {
    skinMaterials.length = 0;
    hairMaterials.length = 0;
    topMaterials.length = 0;
    bottomMaterials.length = 0;
    shoeMaterials.length = 0;
    Object.keys(rigBones).forEach((k) => delete rigBones[k]);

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
          if (name.includes("skin") || name.includes("face") || name.includes("body")) {
            if (!skinMaterials.includes(mat)) skinMaterials.push(mat);
          } else if (name.includes("hair")) {
            if (!hairMaterials.includes(mat)) hairMaterials.push(mat);
          } else if (name.includes("top") || name.includes("shirt") || name.includes("coat") || name.includes("jacket")) {
            if (!topMaterials.includes(mat)) topMaterials.push(mat);
          } else if (name.includes("bottom") || name.includes("pant") || name.includes("jean")) {
            if (!bottomMaterials.includes(mat)) bottomMaterials.push(mat);
          } else if (name.includes("shoe") || name.includes("boot") || name.includes("sneaker")) {
            if (!shoeMaterials.includes(mat)) shoeMaterials.push(mat);
          }
        });
      }
    });
  }

  function applyDefaultPose() {
    Object.entries(DEFAULT_POSE).forEach(([key, targetRot]) => {
      const bone = rigBones[key];
      if (!bone) return;
      bone.rotation.set(targetRot.x, targetRot.y, targetRot.z);
    });
  }

  function applyStateToModel() {
    if (!avatarRoot) return;

    const hScale = state.height / 175;
    const finalScale = baseScale * hScale;

    avatarRoot.scale.set(finalScale, finalScale, finalScale);
    avatarRoot.position.y = -rawMinY * finalScale;

    skinMaterials.forEach((mat) => mat.color?.set(state.skin));
    hairMaterials.forEach((mat) => mat.color?.set(state.hairColor));
    topMaterials.forEach((mat) => mat.color?.set(DEFAULT_OUTFIT.top));
    bottomMaterials.forEach((mat) => mat.color?.set(DEFAULT_OUTFIT.bottom));
    shoeMaterials.forEach((mat) => mat.color?.set(DEFAULT_OUTFIT.shoes));
  }

  function syncUIControls() {
    const heightInput = document.getElementById("height-range");
    const heightReadout = document.getElementById("height-readout");
    if (heightInput) heightInput.value = state.height;
    if (heightReadout) heightReadout.textContent = state.height;

    document.querySelectorAll("#skin-swatches .swatch").forEach((btn) => {
      btn.classList.toggle(
        "is-active",
        btn.dataset.skin.toLowerCase() === state.skin.toLowerCase()
      );
    });

    document.querySelectorAll("#hair-colors .swatch").forEach((btn) => {
      btn.classList.toggle(
        "is-active",
        btn.dataset.hairColor.toLowerCase() === state.hairColor.toLowerCase()
      );
    });
  }

  const loader = new GLTFLoader();
  loader.load(
    MODEL_PATH,
    (gltf) => {
      avatarRoot = gltf.scene;

      const box = new THREE.Box3().setFromObject(avatarRoot);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());

      baseScale = size.y > 0 ? 1.45 / size.y : 1;
      rawMinY = box.min.y;

      avatarRoot.position.x = -center.x * baseScale;
      avatarRoot.position.y = -rawMinY * baseScale;
      avatarRoot.position.z = -center.z * baseScale;

      indexAvatarRigAndMaterials(avatarRoot);
      scene.add(avatarRoot);
      applyDefaultPose();
      applyStateToModel();
    },
    undefined,
    (err) => {
      console.error("Failed to load avatar model:", err);
      stage.innerHTML = `<p style="padding:1rem;text-align:center;">Could not load <code>${MODEL_PATH}</code>. Check the file path and run with Live Server.</p>`;
    }
  );

  const heightInput = document.getElementById("height-range");
  const heightReadout = document.getElementById("height-readout");
  heightInput?.addEventListener("input", () => {
    state.height = Number(heightInput.value);
    if (heightReadout) heightReadout.textContent = state.height;
    applyStateToModel();
  });

  document.getElementById("skin-swatches")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".swatch[data-skin]");
    if (!btn) return;
    state.skin = btn.dataset.skin;
    syncUIControls();
    applyStateToModel();
  });

  document.getElementById("hair-colors")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".swatch[data-hair-color]");
    if (!btn) return;
    state.hairColor = btn.dataset.hairColor;
    syncUIControls();
    applyStateToModel();
  });

  document.querySelector(".view-controls")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".view-btn");
    if (!btn) return;
    document.querySelectorAll(".view-btn").forEach((b) => b.classList.remove("is-active"));
    btn.classList.add("is-active");

    const view = btn.dataset.view;
    if (view === "side") {
      camera.position.set(3.4, 1.0, 0);
    } else if (view === "back") {
      camera.position.set(0, 1.0, -3.6);
    } else {
      camera.position.set(0, 1.0, 3.6);
    }
    controls.update();
  });

  document.getElementById("reset-avatar-btn")?.addEventListener("click", () => {
    state = { ...DEFAULT_AVATAR };
    saveAvatarState(state);
    syncUIControls();
    applyStateToModel();
  });

  const saveBtn = document.getElementById("save-avatar-btn");
  saveBtn?.addEventListener("click", () => {
    saveAvatarState(state);
    saveBtn.textContent = "Saved!";
    setTimeout(() => {
      saveBtn.textContent = "Save Avatar";
    }, 1500);
  });

  function resizeRenderer() {
    const w = Math.max(stage.clientWidth, 300);
    const h = Math.max(stage.clientHeight, 480);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  window.addEventListener("resize", resizeRenderer);

  syncUIControls();

  function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
  }
  animate();
}