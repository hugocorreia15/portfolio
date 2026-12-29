import { useGLTF } from "@react-three/drei";

/**
 * Runtime GLBs baked by scripts/bake-models.mjs from assets-src/models
 * (credits in data/credits.ts). Props are centred, grounded and unit-height.
 */
export const MODELS = {
  bridge: "/models/ponte-carcavelos.glb",
  church: "/models/igreja-barrocas.glb",
  treeA: "/models/tree-a.glb",
  treeB: "/models/tree-b.glb",
  bush: "/models/bush.glb",
  lamp: "/models/street-lamp.glb",
} as const;

const preload = (urls: string[]) => urls.forEach((url) => useGLTF.preload(url));

/** Start the downloads both maps need as soon as the scene module loads. */
export const preloadModels = () => preload([MODELS.bridge, MODELS.church, MODELS.lamp]);

/** The city's trees: 800 KB that only the Aveiro map asks for. */
export const preloadCityModels = () => preload([MODELS.treeA, MODELS.treeB, MODELS.bush]);
