import * as THREE from 'three';
import { Evidence3DSubVariant } from './propClassifier';

/**
 * Procedural 3D Crowbar (ชะแลงเหล็กงัดแงะ 3D — reserved strictly for actual crowbar showcase/card)
 */
export function createProcedural3DCrowbar(scale = 1): THREE.Group {
  const group = new THREE.Group();

  const redPaintMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.38,
    metalness: 0.72,
  });
  const rawSteelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.22,
    metalness: 0.92,
  });
  const darkGripMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.65,
    metalness: 0.25,
  });

  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.62, 0.04, 0),
    new THREE.Vector3(-0.2, 0.04, 0),
    new THREE.Vector3(0.32, 0.05, 0),
    new THREE.Vector3(0.52, 0.14, 0),
    new THREE.Vector3(0.56, 0.28, 0),
    new THREE.Vector3(0.42, 0.34, 0),
  ]);
  const shaftGeo = new THREE.TubeGeometry(path, 32, 0.045, 10, false);
  const shaftMesh = new THREE.Mesh(shaftGeo, redPaintMat);
  shaftMesh.castShadow = true;
  group.add(shaftMesh);

  const gripGeo = new THREE.CylinderGeometry(0.054, 0.054, 0.44, 12);
  gripGeo.rotateZ(Math.PI / 2);
  const gripMesh = new THREE.Mesh(gripGeo, darkGripMat);
  gripMesh.position.set(-0.08, 0.04, 0);
  gripMesh.castShadow = true;
  group.add(gripMesh);

  const chiselGeo = new THREE.BoxGeometry(0.18, 0.022, 0.11);
  const chiselMesh = new THREE.Mesh(chiselGeo, rawSteelMat);
  chiselMesh.position.set(-0.68, 0.035, 0);
  chiselMesh.rotation.z = 0.14;
  chiselMesh.castShadow = true;
  group.add(chiselMesh);

  const leftProng = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.026, 0.042),
    rawSteelMat
  );
  leftProng.position.set(0.34, 0.34, 0.034);
  leftProng.rotation.z = -0.18;
  group.add(leftProng);

  const rightProng = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.026, 0.042),
    rawSteelMat
  );
  rightProng.position.set(0.34, 0.34, -0.034);
  rightProng.rotation.z = -0.18;
  group.add(rightProng);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Car & House Keys with Keyring, Fob or Plushie Mascot (พวงกุญแจรถ / พวงกุญแจตุ๊กตา 3D)
 */
export function createProcedural3DKeys(
  metalHex = 0xfbbf24,
  fobHex = 0x1e293b,
  scale = 1,
  subVariant: Evidence3DSubVariant = 'keys_car_fob'
): THREE.Group {
  const group = new THREE.Group();

  const brassMat = new THREE.MeshStandardMaterial({
    color: metalHex,
    roughness: 0.18,
    metalness: 0.92,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.15,
    metalness: 0.95,
  });
  const fobMat = new THREE.MeshStandardMaterial({
    color: fobHex,
    roughness: 0.4,
    metalness: 0.3,
  });

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.022, 12, 28),
    chromeMat
  );
  ring.rotation.x = Math.PI * 0.35;
  ring.position.set(0, 0.26, -0.16);
  group.add(ring);

  if (subVariant === 'keys_plush_mascot') {
    const plushHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 20, 20),
      brassMat
    );
    plushHead.position.set(0, 0.22, 0.08);
    group.add(plushHead);

    const earGeo = new THREE.SphereGeometry(0.075, 14, 14);
    const leftEar = new THREE.Mesh(earGeo, fobMat);
    leftEar.position.set(-0.14, 0.38, 0.08);
    group.add(leftEar);

    const rightEar = leftEar.clone();
    rightEar.position.x = 0.14;
    group.add(rightEar);

    group.scale.setScalar(scale);
    return group;
  }

  const keyGroup = new THREE.Group();
  const keyBow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.13, 0.03, 16),
    brassMat
  );
  keyBow.position.set(0, 0, -0.05);
  keyGroup.add(keyBow);

  const keyBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.025, 0.38),
    brassMat
  );
  keyBlade.position.set(0, 0, 0.2);
  keyGroup.add(keyBlade);

  for (let i = 0; i < 3; i++) {
    const tooth = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.025, 0.045),
      brassMat
    );
    tooth.position.set(0.045, 0, 0.16 + i * 0.08);
    keyGroup.add(tooth);
  }
  keyGroup.position.set(-0.14, 0.14, 0.04);
  keyGroup.rotation.set(0.2, -0.35, 0.1);
  group.add(keyGroup);

  const fobGroup = new THREE.Group();
  const fobBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.08, 0.38),
    fobMat
  );
  fobGroup.add(fobBody);

  const lockBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.025, 14),
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 0.35,
    })
  );
  lockBtn.position.set(0, 0.045, -0.04);
  fobGroup.add(lockBtn);

  fobGroup.position.set(0.16, 0.13, 0.08);
  fobGroup.rotation.set(0.18, 0.32, -0.08);
  group.add(fobGroup);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Smartphone / iPad Tablet with Case, Griptok, Powerbank, Cable & Face-Down Variants
 */
export function createProcedural3DPhoneTablet(
  chassisHex = 0x1e293b,
  screenHex = 0x38bdf8,
  scale = 1,
  subVariant: Evidence3DSubVariant = 'phone_clear_case'
): THREE.Group {
  const group = new THREE.Group();

  const isTablet = subVariant === 'tablet_ipad';
  const isClear = subVariant === 'phone_clear_case';

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: chassisHex,
    roughness: isClear ? 0.12 : 0.25,
    metalness: isClear ? 0.2 : 0.75,
    transparent: isClear,
    opacity: isClear ? 0.68 : 1.0,
    clearcoat: 0.8,
  });
  const screenMat = new THREE.MeshPhysicalMaterial({
    color: screenHex,
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    emissive: screenHex,
    emissiveIntensity: 0.38,
  });
  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    roughness: 0.18,
    metalness: 0.25,
  });

  const phoneW = isTablet ? 0.62 : 0.44;
  const phoneL = isTablet ? 0.82 : 0.76;

  const phoneGroup = new THREE.Group();

  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(phoneW, 0.056, phoneL),
    bodyMat
  );
  chassis.castShadow = true;
  phoneGroup.add(chassis);

  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(phoneW - 0.04, 0.008, phoneL - 0.05),
    bezelMat
  );
  bezel.position.y = 0.032;
  phoneGroup.add(bezel);

  const screen = new THREE.Mesh(
    new THREE.BoxGeometry(phoneW - 0.08, 0.004, phoneL - 0.11),
    screenMat
  );
  screen.position.y = 0.038;
  phoneGroup.add(screen);

  const camIsland = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.016, 0.16),
    bezelMat
  );
  camIsland.position.set(-0.11, -0.035, -0.24);
  phoneGroup.add(camIsland);

  if (subVariant === 'phone_griptok') {
    const griptokStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.07, 16),
      bezelMat
    );
    griptokStem.position.set(0, -0.065, 0.04);
    phoneGroup.add(griptokStem);

    const griptokDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.025, 24),
      screenMat
    );
    griptokDisc.position.set(0, -0.105, 0.04);
    phoneGroup.add(griptokDisc);
  } else if (subVariant === 'phone_stickers') {
    const stickerColors = [0xf43f5e, 0xfacc15, 0x38bdf8];
    stickerColors.forEach((col, idx) => {
      const st = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.065, 0.01, 6 + idx * 4),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.3 })
      );
      st.position.set(-0.08 + idx * 0.09, -0.033, 0.04 + (idx - 1) * 0.12);
      phoneGroup.add(st);
    });
  } else if (subVariant === 'phone_powerbank') {
    const powerbank = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.09, 0.52),
      screenMat
    );
    powerbank.position.set(0.34, -0.02, 0.08);
    phoneGroup.add(powerbank);

    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, phoneL / 2),
      new THREE.Vector3(0.16, 0.04, phoneL / 2 + 0.12),
      new THREE.Vector3(0.34, -0.02, 0.34),
    ]);
    const cable = new THREE.Mesh(
      new THREE.TubeGeometry(cableCurve, 20, 0.016, 8, false),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc })
    );
    phoneGroup.add(cable);
  } else if (subVariant === 'phone_long_cable') {
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, phoneL / 2),
      new THREE.Vector3(0.18, -0.08, phoneL / 2 + 0.18),
      new THREE.Vector3(-0.22, -0.12, phoneL / 2 + 0.32),
      new THREE.Vector3(0.26, -0.14, phoneL / 2 + 0.44),
    ]);
    const cable = new THREE.Mesh(
      new THREE.TubeGeometry(cableCurve, 28, 0.018, 8, false),
      screenMat
    );
    phoneGroup.add(cable);
  } else if (subVariant === 'phone_tilted_cup') {
    const propCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.11, 0.38, 20),
      screenMat
    );
    propCup.position.set(0, 0.06, -0.18);
    group.add(propCup);
  }

  phoneGroup.position.y = 0.22;
  if (
    subVariant === 'phone_face_down' ||
    subVariant === 'phone_griptok' ||
    subVariant === 'phone_stickers'
  ) {
    phoneGroup.rotation.set(Math.PI - 0.32, 0.25, 0.12);
  } else if (subVariant === 'phone_tilted_cup') {
    phoneGroup.position.set(0, 0.24, 0.08);
    phoneGroup.rotation.set(0.85, 0, 0);
  } else {
    phoneGroup.rotation.set(0.32, -0.25, 0.12);
  }

  group.add(phoneGroup);
  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Cafe Drink Cup, Boba Tea, Ceramic Hot Mug, Water Bottle & Stainless Hydro Flask
 */
export function createProcedural3DDrinkCup(
  cupHex = 0xf43f5e,
  sleeveHex = 0xd97706,
  scale = 1,
  subVariant: Evidence3DSubVariant = 'cup_iced_coffee'
): THREE.Group {
  const group = new THREE.Group();

  if (subVariant === 'cup_hot_mug') {
    const mugMat = new THREE.MeshStandardMaterial({
      color: cupHex,
      roughness: 0.22,
      metalness: 0.12,
    });
    const mugBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.19, 0.44, 28),
      mugMat
    );
    mugBody.position.y = 0.22;
    mugBody.castShadow = true;
    group.add(mugBody);

    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.12, 0.028, 12, 24, Math.PI),
      mugMat
    );
    handle.rotation.z = -Math.PI / 2;
    handle.position.set(0.21, 0.22, 0);
    group.add(handle);

    const coffeeTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 0.015, 24),
      new THREE.MeshStandardMaterial({ color: 0x3b1f10, roughness: 0.15 })
    );
    coffeeTop.position.y = 0.435;
    group.add(coffeeTop);

    group.scale.setScalar(scale);
    return group;
  }

  if (subVariant === 'bottle_plastic_water' || subVariant === 'flask_stainless_hydro') {
    const isFlask = subVariant === 'flask_stainless_hydro';
    const bottleMat = new THREE.MeshPhysicalMaterial({
      color: cupHex,
      roughness: isFlask ? 0.22 : 0.08,
      metalness: isFlask ? 0.78 : 0.05,
      transparent: !isFlask,
      opacity: isFlask ? 1.0 : 0.65,
      clearcoat: 0.9,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: sleeveHex,
      roughness: 0.3,
    });

    const cylinder = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.56, 24),
      bottleMat
    );
    cylinder.position.y = 0.28;
    group.add(cylinder);

    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.17, 0.1, 20),
      bottleMat
    );
    neck.position.y = 0.61;
    group.add(neck);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.095, 0.08, 20),
      capMat
    );
    cap.position.y = 0.69;
    group.add(cap);

    group.scale.setScalar(scale);
    return group;
  }

  const isBoba = subVariant === 'cup_boba_tea';
  const cupMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.28,
    metalness: 0.08,
  });
  const coffeeMat = new THREE.MeshPhysicalMaterial({
    color: isBoba ? 0xd97706 : 0x3b1f10,
    roughness: 0.12,
    clearcoat: 0.9,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: sleeveHex,
    roughness: 0.78,
  });
  const strawMat = new THREE.MeshStandardMaterial({
    color: cupHex,
    roughness: 0.24,
  });
  const domeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.46,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.17, 0.56, 28),
    cupMat
  );
  body.position.y = 0.28;
  body.castShadow = true;
  group.add(body);

  const coffeeSurface = new THREE.Mesh(
    new THREE.CylinderGeometry(0.228, 0.228, 0.015, 24),
    coffeeMat
  );
  coffeeSurface.position.y = 0.556;
  group.add(coffeeSurface);

  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.236, 0.204, 0.22, 28, 1, true),
    sleeveMat
  );
  sleeve.position.y = 0.29;
  group.add(sleeve);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.236, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.48),
    domeMat
  );
  dome.position.y = 0.565;
  group.add(dome);

  const strawRadius = isBoba ? 0.042 : 0.024;
  const straw = new THREE.Mesh(
    new THREE.CylinderGeometry(strawRadius, strawRadius, 0.48, 16),
    strawMat
  );
  straw.position.set(0.05, 0.69, 0);
  straw.rotation.z = -0.2;
  group.add(straw);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Miniature Table Seating Diagram (ผังโต๊ะระบุตำแหน่งที่นั่งผู้ต้องสงสัย 3D)
 */
export function createProcedural3DTableSeating(
  highlightHex = 0x10b981,
  accentHex = 0xfbbf24,
  scale = 1,
  subVariant: Evidence3DSubVariant = 'seat_left'
): THREE.Group {
  const group = new THREE.Group();

  const tableMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.4,
    metalness: 0.35,
  });
  const victimMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    emissive: 0xe11d48,
    emissiveIntensity: 0.35,
  });
  const suspectMat = new THREE.MeshStandardMaterial({
    color: highlightHex,
    emissive: highlightHex,
    emissiveIntensity: 0.6,
  });
  const normalSeatMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.5,
  });

  const tableDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.34, 0.08, 28),
    tableMat
  );
  tableDisc.position.y = 0.16;
  group.add(tableDisc);

  const seatAngles = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
  const targetIdx =
    subVariant === 'seat_left'
      ? 3
      : subVariant === 'seat_right'
      ? 1
      : subVariant === 'seat_opposite'
      ? 2
      : 1;

  seatAngles.forEach((ang, idx) => {
    const isVictim = idx === 0;
    const isSuspect = idx === targetIdx && subVariant !== 'seat_center';
    const seatMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.085, isSuspect ? 0.24 : 0.14, 16),
      isVictim ? victimMat : isSuspect ? suspectMat : normalSeatMat
    );
    seatMesh.position.set(
      Math.sin(ang) * 0.46,
      isSuspect ? 0.22 : 0.15,
      Math.cos(ang) * 0.46
    );
    group.add(seatMesh);
  });

  if (subVariant === 'seat_center') {
    const centerBeacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      suspectMat
    );
    centerBeacon.position.set(0, 0.36, 0);
    group.add(centerBeacon);
  } else if (subVariant === 'seat_near_door') {
    const doorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.38, 0.05),
      new THREE.MeshStandardMaterial({ color: accentHex, metalness: 0.6 })
    );
    doorFrame.position.set(0.46, 0.24, -0.35);
    group.add(doorFrame);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Snacks & Stationery (ตลับลูกอม / ซองขนม / สมุดโน้ตและปากกา 3D)
 */
export function createProcedural3DSnackStationery(
  primaryHex = 0x06b6d4,
  accentHex = 0xfef9c3,
  scale = 1,
  subVariant: Evidence3DSubVariant = 'stationery_notepad_pen'
): THREE.Group {
  const group = new THREE.Group();

  const mainMat = new THREE.MeshStandardMaterial({
    color: primaryHex,
    roughness: 0.35,
    metalness: 0.25,
  });
  const subMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.45,
  });

  if (subVariant === 'snack_mints_box') {
    const tinBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.44, 0.14),
      mainMat
    );
    tinBox.position.y = 0.24;
    group.add(tinBox);

    const mint1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.03, 16),
      subMat
    );
    mint1.position.set(0.24, 0.08, 0.12);
    group.add(mint1);
  } else if (subVariant === 'snack_chips_bag') {
    const bag = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.22, 0.48, 18),
      mainMat
    );
    bag.scale.set(1.2, 1, 0.55);
    bag.position.y = 0.26;
    group.add(bag);

    const sealTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.05, 0.06),
      subMat
    );
    sealTop.position.y = 0.51;
    group.add(sealTop);
  } else {
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.05, 0.54),
      subMat
    );
    pad.position.y = 0.12;
    group.add(pad);

    const pen = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.48, 14),
      mainMat
    );
    pen.rotation.set(0.2, 0.4, Math.PI / 2 - 0.25);
    pen.position.set(0.06, 0.22, 0);
    group.add(pen);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Detective Magnifying Glass (แว่นขยายสืบสวนทองเหลือง 3D)
 */
export function createProcedural3DMagnifyingGlass(
  rimHex = 0xd97706,
  glassHex = 0x38bdf8,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const brassMat = new THREE.MeshStandardMaterial({
    color: rimHex,
    roughness: 0.18,
    metalness: 0.92,
  });
  const woodHandleMat = new THREE.MeshStandardMaterial({
    color: 0x451a03,
    roughness: 0.46,
    metalness: 0.12,
  });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: glassHex,
    roughness: 0.04,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  const magGroup = new THREE.Group();

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.032, 16, 36),
    brassMat
  );
  rim.position.set(0, 0.25, 0);
  rim.castShadow = true;
  magGroup.add(rim);

  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.228, 0.228, 0.022, 28),
    lensMat
  );
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, 0.25, 0);
  magGroup.add(lens);

  const ferrule = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.048, 0.08, 16),
    brassMat
  );
  ferrule.position.set(0, -0.02, 0);
  magGroup.add(ferrule);

  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.05, 0.36, 18),
    woodHandleMat
  );
  handle.position.set(0, -0.23, 0);
  handle.castShadow = true;
  magGroup.add(handle);

  const endCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 14, 14),
    brassMat
  );
  endCap.position.set(0, -0.41, 0);
  magGroup.add(endCap);

  magGroup.rotation.x = -Math.PI * 0.34;
  magGroup.position.set(0, 0.25, 0.04);
  group.add(magGroup);

  group.scale.setScalar(scale);
  return group;
}
