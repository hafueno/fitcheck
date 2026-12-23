// js/avatar.js — Loads a sculpted VRoid .vrm/.glb manhwa avatar
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const MODEL_PATH = "assets/models/base_avatar.vrm";

const DEFAULT_AVATAR = {
  height: 175,
  build: "standard",
  skin: "#f2cbb4",
  hairColor: "#23202a"
};

const BUILD_SCALES = {
  standard: { x: 1.0, z: 1.0 },
  slim: { x: 0.92, z: 0.92 },
  athletic: { x: 1.06, z: 1.03 },
  broad: { x: 1.12, z: 1.06 }
};

function loadAvatarState() {
  try {
    const raw = localStorage.getItem("fitcheck_avatar");
    if (raw) return { ...DEFAULT_AVATAR, ...JSON.parse(raw) };
  } catch (err) {
    console.warn("Could not load avatar state:", err);
  }
  return { ...DEFAULT_AVATAR };
}

function saveAvatarState(state) {
  localStorage.setItem("fitcheck_avatar", JSON.stringify(state));
}

const stage = document.getElementById("avatar-3d-stage");
if (stage) {
  let state = loadAvatarState();
  let avatarRoot = null;
  let baseScale = 1;

  // Track materials by name so swatches can tint them live
  const skinMaterials = [];
  const hairMaterials = [];

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    32,
    stage.clientWidth / Math.max(stage.clientHeight, 1),
    0.1,
    100
  );
  camera.position.set(0, 1.35, 3.2);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(stage.clientWidth, stage.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  stage.innerHTML = "";
  stage.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.target.set(0, 1.05, 0);
  controls.minDistance = 1.4;
  controls.maxDistance = 5.5;
  controls.maxPolarAngle = Math.PI * 0.56;

  // Clean lighting so VRoid textures look crisp
  scene.add(new THREE.AmbientLight(0xffffff, 0.9));

  const keyLight = new THREE.DirectionalLight(0xfff8f4, 1.1);
  keyLight.position.set(2.5, 4, 3);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xffdde3, 0.45);
  rimLight.position.set(-2.5, 2, -2.5);
  scene.add(rimLight);

  function applyStateToModel() {
    if (!avatarRoot) return;

    const hScale = state.height / 175;
    const b = BUILD_SCALES[state.build] || BUILD_SCALES.standard;
    avatarRoot.scale.set(baseScale * b.x, baseScale * hScale, baseScale * b.z);

    skinMaterials.forEach((mat) => mat.color?.set(state.skin));
    hairMaterials.forEach((mat) => mat.color?.set(state.hairColor));
  }

  function syncUIControls() {
    const heightInput = document.getElementById("height-range");
    const heightReadout = document.getElementById("height-readout");
    if (heightInput) heightInput.value = state.height;
    if (heightReadout) heightReadout.textContent = state.height;

    document.querySelectorAll("#build-options .option-pill").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.build === state.build);
    });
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

  // Load the .vrm / .glb file
  const loader = new GLTFLoader();
  loader.load(
    MODEL_PATH,
    (gltf) => {
      avatarRoot = gltf.scene;

      // Normalize height so the model fits cleanly inside the frame
      const box = new THREE.Box3().setFromObject(avatarRoot);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());

      baseScale = size.y > 0 ? 1.85 / size.y : 1;
      avatarRoot.position.x = -center.x;
      avatarRoot.position.y = -box.min.y;
      avatarRoot.position.z = -center.z;

      // Collect skin & hair materials by name for live swatch tinting
      avatarRoot.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((mat) => {
          const name = (mat.name || "").toLowerCase();
          if (name.includes("skin") || name.includes("face") || name.includes("body")) {
            if (!skinMaterials.includes(mat)) skinMaterials.push(mat);
          }
          if (name.includes("hair")) {
            if (!hairMaterials.includes(mat)) hairMaterials.push(mat);
          }
        });
      });

      scene.add(avatarRoot);
      applyStateToModel();
    },
    undefined,
    (err) => {
      console.error("Failed to load avatar model:", err);
      stage.innerHTML = `<p style="padding:1rem;text-align:center;">Could not load <code>${MODEL_PATH}</code>. Check the file name and run with Live Server.</p>`;
    }
  );

  // Controls
  const heightInput = document.getElementById("height-range");
  const heightReadout = document.getElementById("height-readout");
  heightInput?.addEventListener("input", () => {
    state.height = Number(heightInput.value);
    if (heightReadout) heightReadout.textContent = state.height;
    applyStateToModel();
  });

  document.getElementById("build-options")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".option-pill");
    if (!btn) return;
    state.build = btn.dataset.build;
    syncUIControls();
    applyStateToModel();
  });

  document.getElementById("skin-swatches")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".swatch");
    if (!btn) return;
    state.skin = btn.dataset.skin;
    syncUIControls();
    applyStateToModel();
  });

  document.getElementById("hair-colors")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".swatch");
    if (!btn) return;
    state.hairColor = btn.dataset.hairColor;
    syncUIControls();
    applyStateToModel();
  });

  // Front / Side / Back camera snap
  document.querySelector(".view-controls")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".view-btn");
    if (!btn) return;
    document.querySelectorAll(".view-btn").forEach((b) => b.classList.remove("is-active"));
    btn.classList.add("is-active");

    const view = btn.dataset.view;
    if (view === "side") {
      camera.position.set(3.0, 1.35, 0);
    } else if (view === "back") {
      camera.position.set(0, 1.35, -3.2);
    } else {
      camera.position.set(0, 1.35, 3.2);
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

  window.addEventListener("resize", () => {
    if (!stage.clientWidth || !stage.clientHeight) return;
    camera.aspect = stage.clientWidth / stage.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(stage.clientWidth, stage.clientHeight);
  });

  syncUIControls();

  function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
  }
  animate();
}