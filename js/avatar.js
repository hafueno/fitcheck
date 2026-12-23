// js/avatar.js — Interactive 3D Cel-Shaded Manhwa Avatar
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const DEFAULT_AVATAR = {
    height: 175,
    build: "standard", // "standard" | "slim" | "athletic" | "broad"
    skin: "#f2cbb4",
    hair: "messy", // "messy" | "wolfcut" | "sidepart" | "spiky"
    hairColor: "#23202a",
    expression: "calm", // "calm" | "smirk"
    glasses: false
};

const BUILD_SCALES = {
    standard: { torsoX: 1.0, torsoZ: 0.92, limb: 1.0 },
    slim: { torsoX: 0.86, torsoZ: 0.82, limb: 0.88 },
    athletic: { torsoX: 1.12, torsoZ: 1.0, limb: 1.12 },
    broad: { torsoX: 1.24, torsoZ: 1.08, limb: 1.18 }
};

function loadAvatarState() {
    try {
        const raw = localStorage.getItem("fitcheck_avatar");
        if (raw) {
            return { ...DEFAULT_AVATAR, ...JSON.parse(raw) };
        }
    } catch (err) {
        console.warn("Could not load avatar state:", err);
    }
    return { ...DEFAULT_AVATAR };
}

function saveAvatarState(state) {
    localStorage.setItem("fitcheck_avatar", JSON.stringify(state));
}

// Create a crisp 2-tone cel gradient map for manhwa shading
function createToonGradient() {
    const colors = new Uint8Array([
        155, 155, 155, 255,
        255, 255, 255, 255
    ]);
    const tex = new THREE.DataTexture(colors, 2, 1, THREE.RGBAFormat);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    return tex;
}

function makeToonMat(hexColor, gradientMap) {
    return new THREE.MeshToonMaterial({
        color: new THREE.Color(hexColor),
        gradientMap
    });
}

// Add an inverted-hull dark ink outline around a mesh
function addInkOutline(mesh, thickness = 0.025) {
    const outlineMat = new THREE.MeshBasicMaterial({
        color: 0x17141b,
        side: THREE.BackSide
    });
    const outline = new THREE.Mesh(mesh.geometry, outlineMat);
    outline.scale.setScalar(1 + thickness);
    mesh.add(outline);
}

const stage = document.getElementById("avatar-3d-stage");
if (stage) {
    let state = loadAvatarState();

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
        36,
        stage.clientWidth / Math.max(stage.clientHeight, 1),
        0.1,
        100
    );
    camera.position.set(0, 1.35, 3.8);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(stage.clientWidth, stage.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    stage.innerHTML = "";
    stage.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.target.set(0, 1.15, 0);
    controls.minDistance = 2.0;
    controls.maxDistance = 6.0;
    controls.maxPolarAngle = Math.PI * 0.56;

    // Lighting tuned for soft manhwa cel shading
    const ambient = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff6f2, 1.15);
    keyLight.position.set(2.5, 4.2, 3.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffccd5, 0.45);
    rimLight.position.set(-3, 2, -2.5);
    scene.add(rimLight);

    const gradientMap = createToonGradient();

    const skinMat = makeToonMat(state.skin, gradientMap);
    const hairMat = makeToonMat(state.hairColor, gradientMap);
    const jacketMat = makeToonMat("#1e1e24", gradientMap);
    const sweaterMat = makeToonMat("#8b0015", gradientMap);
    const pantsMat = makeToonMat("#26272e", gradientMap);
    const shoeMat = makeToonMat("#121215", gradientMap);
    const glassMat = new THREE.MeshStandardMaterial({
        color: 0xd8b467,
        metalness: 0.7,
        roughness: 0.25
    });

    // Character root
    const avatarGroup = new THREE.Group();
    scene.add(avatarGroup);

    const bodyRig = new THREE.Group();
    avatarGroup.add(bodyRig);

    // Legs & Shoes
    const legGeo = new THREE.CylinderGeometry(0.085, 0.075, 0.78, 16);
    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.set(-0.12, 0.42, 0);
    addInkOutline(leftLeg, 0.03);

    const rightLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg.position.set(0.12, 0.42, 0);
    addInkOutline(rightLeg, 0.03);

    const shoeGeo = new THREE.BoxGeometry(0.14, 0.09, 0.25);
    const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
    leftShoe.position.set(-0.12, 0.045, 0.04);
    addInkOutline(leftShoe, 0.03);

    const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
    rightShoe.position.set(0.12, 0.045, 0.04);
    addInkOutline(rightShoe, 0.03);

    bodyRig.add(leftLeg, rightLeg, leftShoe, rightShoe);

    // Torso (inner sweater + open manhwa jacket panels)
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 1.05, 0);
    bodyRig.add(torsoGroup);

    const torsoGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.52, 20);
    const torso = new THREE.Mesh(torsoGeo, sweaterMat);
    addInkOutline(torso, 0.025);
    torsoGroup.add(torso);

    const panelGeo = new THREE.BoxGeometry(0.085, 0.53, 0.19);
    const leftCoat = new THREE.Mesh(panelGeo, jacketMat);
    leftCoat.position.set(-0.145, 0, 0.01);
    addInkOutline(leftCoat, 0.025);

    const rightCoat = new THREE.Mesh(panelGeo, jacketMat);
    rightCoat.position.set(0.145, 0, 0.01);
    addInkOutline(rightCoat, 0.025);

    torsoGroup.add(leftCoat, rightCoat);

    // Arms
    const armGeo = new THREE.CylinderGeometry(0.055, 0.048, 0.48, 14);
    const leftArm = new THREE.Mesh(armGeo, jacketMat);
    leftArm.position.set(-0.24, 1.06, 0.02);
    leftArm.rotation.z = 0.12;
    addInkOutline(leftArm, 0.03);

    const rightArm = new THREE.Mesh(armGeo, jacketMat);
    rightArm.position.set(0.24, 1.06, 0.02);
    rightArm.rotation.z = -0.12;
    addInkOutline(rightArm, 0.03);

    const handGeo = new THREE.SphereGeometry(0.052, 14, 14);
    const leftHand = new THREE.Mesh(handGeo, skinMat);
    leftHand.position.set(0, -0.26, 0);
    leftArm.add(leftHand);

    const rightHand = new THREE.Mesh(handGeo, skinMat);
    rightHand.position.set(0, -0.26, 0);
    rightArm.add(rightHand);

    bodyRig.add(leftArm, rightArm);

    // Neck & Manhwa Head (slightly tapered jaw)
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.12, 14), skinMat);
    neck.position.set(0, 1.34, 0);
    bodyRig.add(neck);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.54, 0.01);
    bodyRig.add(headGroup);

    const headGeo = new THREE.SphereGeometry(0.185, 24, 24);
    headGeo.scale(0.92, 1.08, 0.96);
    const headMesh = new THREE.Mesh(headGeo, skinMat);
    addInkOutline(headMesh, 0.025);
    headGroup.add(headMesh);

    // Eyes & Brows
    const eyeGeo = new THREE.SphereGeometry(0.022, 12, 12);
    eyeGeo.scale(1.25, 0.85, 0.6);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x16131a });

    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.062, -0.01, 0.165);

    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.062, -0.01, 0.165);

    const browGeo = new THREE.BoxGeometry(0.055, 0.014, 0.02);
    const leftBrow = new THREE.Mesh(browGeo, hairMat);
    leftBrow.position.set(-0.062, 0.032, 0.168);

    const rightBrow = new THREE.Mesh(browGeo, hairMat);
    rightBrow.position.set(0.062, 0.032, 0.168);

    // Mouth
    const mouthGeo = new THREE.BoxGeometry(0.045, 0.012, 0.015);
    const mouthMat = new THREE.MeshBasicMaterial({ color: 0x9e4747 });
    const mouth = new THREE.Mesh(mouthGeo, mouthMat);
    mouth.position.set(0, -0.082, 0.168);

    // Optional Thin Glasses
    const glassesGroup = new THREE.Group();
    glassesGroup.position.set(0, -0.008, 0.175);
    const frameGeo = new THREE.TorusGeometry(0.042, 0.006, 8, 20);
    const leftLens = new THREE.Mesh(frameGeo, glassMat);
    leftLens.position.set(-0.062, 0, 0);
    const rightLens = new THREE.Mesh(frameGeo, glassMat);
    rightLens.position.set(0.062, 0, 0);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.007, 0.008), glassMat);
    glassesGroup.add(leftLens, rightLens, bridge);
    glassesGroup.visible = state.glasses;

    headGroup.add(leftEye, rightEye, leftBrow, rightBrow, mouth, glassesGroup);

    // Hairstyle Container (rebuilt cleanly when hair style changes)
    const hairGroup = new THREE.Group();
    headGroup.add(hairGroup);

    function rebuildHair(style) {
        while (hairGroup.children.length > 0) {
            hairGroup.remove(hairGroup.children[0]);
        }

        const cap = new THREE.Mesh(
            new THREE.SphereGeometry(0.195, 22, 22, 0, Math.PI * 2, 0, Math.PI * 0.62),
            hairMat
        );
        cap.position.set(0, 0.02, -0.01);
        addInkOutline(cap, 0.025);
        hairGroup.add(cap);

        const strandCount = style === "wolfcut" ? 14 : style === "spiky" ? 10 : 12;
        for (let i = 0; i < strandCount; i++) {
            const angle = (i / strandCount) * Math.PI * 2;
            const len =
                style === "wolfcut"
                    ? 0.22 + (i % 3) * 0.05
                    : style === "spiky"
                        ? 0.12 + (i % 2) * 0.04
                        : 0.16 + (i % 2) * 0.03;

            const strandGeo = new THREE.ConeGeometry(0.042, len, 7);
            const strand = new THREE.Mesh(strandGeo, hairMat);
            const r = 0.175;
            strand.position.set(
                Math.cos(angle) * r,
                style === "spiky" ? 0.14 : 0.04,
                Math.sin(angle) * r
            );
            strand.rotation.z = -Math.cos(angle) * 0.65 + Math.PI;
            strand.rotation.x = Math.sin(angle) * 0.65;
            if (style === "sidepart") {
                strand.rotation.y = 0.35;
            }
            hairGroup.add(strand);
        }
    }

    function applyAvatarToModel() {
        skinMat.color.set(state.skin);
        hairMat.color.set(state.hairColor);
        glassesGroup.visible = Boolean(state.glasses);

        // Height scale (175cm = 1.0)
        const heightScale = state.height / 175;
        const buildCfg = BUILD_SCALES[state.build] || BUILD_SCALES.standard;

        bodyRig.scale.set(buildCfg.torsoX, heightScale, buildCfg.torsoZ);
        leftArm.scale.set(buildCfg.limb / buildCfg.torsoX, 1, buildCfg.limb / buildCfg.torsoZ);
        rightArm.scale.set(buildCfg.limb / buildCfg.torsoX, 1, buildCfg.limb / buildCfg.torsoZ);

        // Expression tweaks
        if (state.expression === "smirk") {
            mouth.position.set(0.015, -0.08, 0.17);
            mouth.rotation.z = 0.18;
            rightBrow.position.y = 0.04;
            leftBrow.position.y = 0.03;
        } else {
            mouth.position.set(0, -0.082, 0.168);
            mouth.rotation.z = 0;
            leftBrow.position.y = 0.032;
            rightBrow.position.y = 0.032;
        }

        rebuildHair(state.hair);
    }

    // Sync UI controls from saved state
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

        document.querySelectorAll("#hair-options .option-pill").forEach((btn) => {
            btn.classList.toggle("is-active", btn.dataset.hair === state.hair);
        });

        document.querySelectorAll("#hair-colors .swatch").forEach((btn) => {
            btn.classList.toggle(
                "is-active",
                btn.dataset.hairColor.toLowerCase() === state.hairColor.toLowerCase()
            );
        });

        document.querySelectorAll("#face-options .option-pill").forEach((btn) => {
            if (btn.dataset.expression) {
                btn.classList.toggle("is-active", btn.dataset.expression === state.expression);
            } else if (btn.dataset.accessory) {
                const wantsGlasses = btn.dataset.accessory === "glasses";
                btn.classList.toggle("is-active", state.glasses === wantsGlasses);
            }
        });
    }

    // Event listeners for instant 3D updates
    const heightInput = document.getElementById("height-range");
    const heightReadout = document.getElementById("height-readout");
    heightInput?.addEventListener("input", () => {
        state.height = Number(heightInput.value);
        if (heightReadout) heightReadout.textContent = state.height;
        applyAvatarToModel();
    });

    document.getElementById("build-options")?.addEventListener("click", (e) => {
        const btn = e.target.closest(".option-pill");
        if (!btn) return;
        state.build = btn.dataset.build;
        syncUIControls();
        applyAvatarToModel();
    });

    document.getElementById("skin-swatches")?.addEventListener("click", (e) => {
        const btn = e.target.closest(".swatch");
        if (!btn) return;
        state.skin = btn.dataset.skin;
        syncUIControls();
        applyAvatarToModel();
    });

    document.getElementById("hair-options")?.addEventListener("click", (e) => {
        const btn = e.target.closest(".option-pill");
        if (!btn) return;
        state.hair = btn.dataset.hair;
        syncUIControls();
        applyAvatarToModel();
    });

    document.getElementById("hair-colors")?.addEventListener("click", (e) => {
        const btn = e.target.closest(".swatch");
        if (!btn) return;
        state.hairColor = btn.dataset.hairColor;
        syncUIControls();
        applyAvatarToModel();
    });

    document.getElementById("face-options")?.addEventListener("click", (e) => {
        const btn = e.target.closest(".option-pill");
        if (!btn) return;
        if (btn.dataset.expression) {
            state.expression = btn.dataset.expression;
        } else if (btn.dataset.accessory) {
            state.glasses = btn.dataset.accessory === "glasses";
        }
        syncUIControls();
        applyAvatarToModel();
    });

    // Front / Side / Back angle buttons
    document.querySelector(".view-controls")?.addEventListener("click", (e) => {
        const btn = e.target.closest(".view-btn");
        if (!btn) return;
        document.querySelectorAll(".view-btn").forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");

        const view = btn.dataset.view;
        if (view === "side") {
            camera.position.set(3.6, 1.35, 0);
        } else if (view === "back") {
            camera.position.set(0, 1.35, -3.8);
        } else {
            camera.position.set(0, 1.35, 3.8);
        }
        controls.update();
    });

    // Reset & Save buttons
    document.getElementById("reset-avatar-btn")?.addEventListener("click", () => {
        state = { ...DEFAULT_AVATAR };
        saveAvatarState(state);
        syncUIControls();
        applyAvatarToModel();
    });

    const saveBtn = document.getElementById("save-avatar-btn");
    saveBtn?.addEventListener("click", () => {
        saveAvatarState(state);
        saveBtn.textContent = "Saved!";
        setTimeout(() => {
            saveBtn.textContent = "Save Avatar";
        }, 1500);
    });

    // Resize handling
    window.addEventListener("resize", () => {
        if (!stage.clientWidth || !stage.clientHeight) return;
        camera.aspect = stage.clientWidth / stage.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(stage.clientWidth, stage.clientHeight);
    });

    syncUIControls();
    applyAvatarToModel();

    function animate() {
        requestAnimationFrame(animate);
        controls.update();
        renderer.render(scene, camera);
    }
    animate();
}