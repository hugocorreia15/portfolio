import * as THREE from "three";
import { getSurface, getTexture } from "@/lib/textures";

/** Brick texture repeats per unit of wall. */
export const BRICK_TILE = 1.2;

/** Materials shared by the hand-modelled town islands. */
function create() {
  // on the Aveiro map every island lies flush with the city ground: win the tie
  const flush = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 };
  return {
    ground: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, map: getTexture("sand"), ...flush }),
    paving: new THREE.MeshStandardMaterial({ color: "#f2ede2", ...getSurface("calcada"), ...flush }),
    quay: new THREE.MeshStandardMaterial({ color: "#d6cdbb", roughness: 0.95, map: getTexture("ashlar") }),
    solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }),
    roof: new THREE.MeshStandardMaterial({ color: "#ffb48c", ...getSurface("roofTiles") }),
    // lifted toward the orange of Aveiro's own clay
    brick: new THREE.MeshStandardMaterial({ vertexColors: true, color: new THREE.Color(1.35, 1.12, 0.95), ...getSurface("brick") }),
    water: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.07, metalness: 0.15, envMapIntensity: 1.3 }),
  };
}

let materials: ReturnType<typeof create> | null = null;
export const islandMaterials = () => (materials ??= create());
