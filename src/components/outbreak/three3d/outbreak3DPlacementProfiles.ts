import { OutbreakTileTypeId } from '../../../data/outbreakData';

export type OutbreakTileLayoutKind = 'rear_building' | 'open_plaza' | 'elevated_rooftop' | 'elevated_bridge';

export interface OutbreakLocationPlacementProfile {
  layoutKind: OutbreakTileLayoutKind;
  /** Standing Y elevation for actors on this tile when revealed */
  actorBaseY: number;
  /** Z-shift applied to the building group so it sits cleanly behind the front apron */
  buildingOffsetZ: number;
  /** Scale applied to enclosed buildings to guarantee generous front/side walkways */
  buildingScale: number;
  /** Whether to draw a subtle paved front sidewalk plaza strip */
  showFrontApron: boolean;
}

const PROFILES: Record<OutbreakTileTypeId, OutbreakLocationPlacementProfile> = {
  crossroads_start: {
    layoutKind: 'open_plaza',
    actorBaseY: 0.04,
    buildingOffsetZ: 0,
    buildingScale: 1,
    showFrontApron: false,
  },
  rescue_parking: {
    layoutKind: 'open_plaza',
    actorBaseY: 0.04,
    buildingOffsetZ: -0.06,
    buildingScale: 0.96,
    showFrontApron: false,
  },
  mall_rooftop: {
    layoutKind: 'elevated_rooftop',
    actorBaseY: 0.465,
    buildingOffsetZ: -0.04,
    buildingScale: 0.96,
    showFrontApron: false,
  },
  river_bridge: {
    layoutKind: 'elevated_bridge',
    actorBaseY: 0.27,
    buildingOffsetZ: -0.04,
    buildingScale: 0.96,
    showFrontApron: false,
  },
  gas_station: {
    layoutKind: 'open_plaza',
    actorBaseY: 0.04,
    buildingOffsetZ: -0.22,
    buildingScale: 0.82,
    showFrontApron: true,
  },
  subway_station: {
    layoutKind: 'open_plaza',
    actorBaseY: 0.04,
    buildingOffsetZ: -0.22,
    buildingScale: 0.82,
    showFrontApron: true,
  },
  military_checkpoint: {
    layoutKind: 'open_plaza',
    actorBaseY: 0.04,
    buildingOffsetZ: -0.2,
    buildingScale: 0.86,
    showFrontApron: true,
  },
  high_school: {
    layoutKind: 'rear_building',
    actorBaseY: 0.04,
    buildingOffsetZ: -0.34,
    buildingScale: 0.76,
    showFrontApron: true,
  },
  convenience_store: {
    layoutKind: 'rear_building',
    actorBaseY: 0.04,
    buildingOffsetZ: -0.36,
    buildingScale: 0.76,
    showFrontApron: true,
  },
  clinic_pharmacy: {
    layoutKind: 'rear_building',
    actorBaseY: 0.04,
    buildingOffsetZ: -0.36,
    buildingScale: 0.76,
    showFrontApron: true,
  },
  police_box: {
    layoutKind: 'rear_building',
    actorBaseY: 0.04,
    buildingOffsetZ: -0.36,
    buildingScale: 0.78,
    showFrontApron: true,
  },
  general_hospital: {
    layoutKind: 'rear_building',
    actorBaseY: 0.04,
    buildingOffsetZ: -0.34,
    buildingScale: 0.74,
    showFrontApron: true,
  },
  fresh_market: {
    layoutKind: 'rear_building',
    actorBaseY: 0.04,
    buildingOffsetZ: -0.34,
    buildingScale: 0.76,
    showFrontApron: true,
  },
  arcade_shop: {
    layoutKind: 'rear_building',
    actorBaseY: 0.04,
    buildingOffsetZ: -0.36,
    buildingScale: 0.78,
    showFrontApron: true,
  },
  hardware_store: {
    layoutKind: 'rear_building',
    actorBaseY: 0.04,
    buildingOffsetZ: -0.36,
    buildingScale: 0.76,
    showFrontApron: true,
  },
  broadcast_tower: {
    layoutKind: 'rear_building',
    actorBaseY: 0.04,
    buildingOffsetZ: -0.32,
    buildingScale: 0.78,
    showFrontApron: true,
  },
  church: {
    layoutKind: 'rear_building',
    actorBaseY: 0.04,
    buildingOffsetZ: -0.34,
    buildingScale: 0.74,
    showFrontApron: true,
  },
  abandoned_alley_house: {
    layoutKind: 'rear_building',
    actorBaseY: 0.04,
    buildingOffsetZ: -0.34,
    buildingScale: 0.78,
    showFrontApron: true,
  },
};

export function getLocationPlacementProfile(
  typeId: OutbreakTileTypeId,
  revealed: boolean
): OutbreakLocationPlacementProfile {
  if (!revealed) {
    return {
      layoutKind: 'rear_building',
      actorBaseY: 0.04,
      buildingOffsetZ: -0.1,
      buildingScale: 1,
      showFrontApron: false,
    };
  }
  return PROFILES[typeId];
}

export function getSurvivorSlotOffset(
  typeId: OutbreakTileTypeId,
  revealed: boolean,
  slotIndex: number,
  totalCount: number
): { x: number; y: number; z: number } {
  const profile = getLocationPlacementProfile(typeId, revealed);
  const count = Math.max(1, totalCount);

  if (profile.layoutKind === 'elevated_rooftop') {
    // Stand ON TOP of the helipad deck along the front/side perimeter rim,
    // leaving the central "H" landing pad clear for helicopter skids.
    const rimSlots: Array<[number, number]> = [
      [-0.36, 0.36],
      [0.36, 0.36],
      [0, 0.44],
      [-0.46, 0.06],
      [0.46, 0.06],
      [-0.44, -0.34],
      [0.44, -0.34],
      [0, -0.44],
    ];
    const [rx, rz] = rimSlots[slotIndex % rimSlots.length];
    return { x: rx, y: profile.actorBaseY, z: rz };
  }

  if (profile.layoutKind === 'elevated_bridge') {
    // Stand cleanly ON the bridge roadway (width ~0.75) in tidy rows
    const row = Math.floor(slotIndex / 2);
    const col = slotIndex % 2;
    const x = count === 1 ? 0 : (col === 0 ? -0.18 : 0.18);
    const z = 0.36 - row * 0.24;
    return { x, y: profile.actorBaseY, z };
  }

  if (profile.layoutKind === 'open_plaza' && typeId === 'crossroads_start') {
    // Spacious intersection layout keeping traffic light (NE) & stalled car (SW) clear
    const crossSlots: Array<[number, number]> = [
      [-0.26, -0.12],
      [0.24, 0.14],
      [-0.02, 0.36],
      [0.44, 0.34],
      [-0.44, -0.32],
      [0.18, -0.26],
      [0.46, -0.02],
      [-0.46, 0.44],
    ];
    const [cx, cz] = crossSlots[slotIndex % crossSlots.length];
    return { x: cx, y: profile.actorBaseY, z: cz };
  }

  // Rear-anchored buildings & plazas: wide unobstructed front sidewalk/courtyard apron
  // (z from +0.20 to +0.46 — completely in front of building wall and behind plaque at z=+0.74)
  if (count === 1) {
    return { x: 0, y: profile.actorBaseY, z: 0.34 };
  }
  const perRow = Math.min(4, count);
  const row = Math.floor(slotIndex / perRow);
  const col = slotIndex % perRow;
  const rowCount = Math.min(perRow, count - row * perRow);
  const spanX = Math.min(1.12, (rowCount - 1) * 0.36);
  const x = rowCount === 1 ? 0 : -spanX / 2 + (col / (rowCount - 1)) * spanX;
  const z = 0.38 - row * 0.2;
  return { x, y: profile.actorBaseY, z };
}

export function getZombieSlotOffset(
  typeId: OutbreakTileTypeId,
  revealed: boolean,
  slotIndex: number,
  totalCount: number
): { x: number; y: number; z: number } {
  const profile = getLocationPlacementProfile(typeId, revealed);

  if (profile.layoutKind === 'elevated_rooftop') {
    const roofZSlots: Array<[number, number]> = [
      [-0.42, -0.38],
      [0.42, -0.38],
      [0, -0.46],
      [-0.48, -0.08],
    ];
    const [zx, zz] = roofZSlots[slotIndex % roofZSlots.length];
    return { x: zx, y: profile.actorBaseY, z: zz };
  }

  if (profile.layoutKind === 'elevated_bridge') {
    const bridgeZSlots: Array<[number, number]> = [
      [-0.18, -0.36],
      [0.18, -0.36],
      [-0.18, -0.14],
      [0.18, -0.14],
    ];
    const [zx, zz] = bridgeZSlots[slotIndex % bridgeZSlots.length];
    return { x: zx, y: profile.actorBaseY, z: zz };
  }

  // Place zombies along the visible left/right front-flank walkways (never buried inside rear buildings!)
  const flankSlots: Array<[number, number]> = [
    [-0.64, 0.14],
    [0.64, 0.14],
    [-0.64, -0.16],
    [0.64, -0.16],
  ];
  const [fx, fz] = flankSlots[slotIndex % Math.max(1, Math.min(4, totalCount))];
  return { x: fx, y: profile.actorBaseY, z: fz };
}

export function getTankSlotOffset(
  typeId: OutbreakTileTypeId,
  revealed: boolean
): { x: number; y: number; z: number } {
  const profile = getLocationPlacementProfile(typeId, revealed);
  if (profile.layoutKind === 'elevated_rooftop') {
    return { x: 0.46, y: profile.actorBaseY, z: -0.32 };
  }
  if (profile.layoutKind === 'elevated_bridge') {
    return { x: 0, y: profile.actorBaseY, z: -0.44 };
  }
  return { x: 0.6, y: profile.actorBaseY, z: 0.04 };
}
