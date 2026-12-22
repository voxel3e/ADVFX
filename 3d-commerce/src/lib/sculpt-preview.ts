import * as THREE from "three";

// Only treat opaque, pale, unpainted prints as clay. In particular a white
// glTF base color can be a multiplier for vertex paint or a texture.
export function isSculptMaterial(material: THREE.Material) {
  const m = material as THREE.MeshStandardMaterial;
  if (!m.isMeshStandardMaterial || m.map || m.vertexColors || m.transparent ||
      m.alphaMap || m.normalMap || m.bumpMap || m.metalnessMap || m.roughnessMap ||
      m.emissiveMap || m.emissive.getHex() !== 0 || m.metalness > 0.15 ||
      (m as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial) return false;
  const { r, g, b } = m.color;
  const low = Math.min(r, g, b);
  return low >= 0.55 && Math.max(r, g, b) - low < 0.06;
}

export function prepareSculpt(model: THREE.Object3D, lowMemory = false, shadows = true) {
  // Use a separate geometry wrapper per source, sharing the immutable position
  // and index buffers. Never write normals into the scene cached by useGLTF.
  const generated = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  let verticesLeft = lowMemory ? 400_000 : 1_250_000; // 15 MB of additional float normals across the scene
  const meshes: THREE.Mesh[] = [];
  model.traverse(object => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh && mesh.material) meshes.push(mesh);
  });
  const useStudio = meshes.length > 0 && meshes.every(mesh =>
    (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).every(isSculptMaterial)
  );

  if (useStudio) for (const mesh of meshes) {
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mesh.castShadow = mesh.receiveShadow = shadows;

    const source = mesh.geometry;
    const position = source.getAttribute("position");
    const index = source.index;
    // Keep deliberate hard facets on simple models. Non-indexed triangles
    // have no shared vertices, so computing normals cannot smooth them.
    if (!position || !index || source.hasAttribute("normal") || index.count < 60000 ||
        index.count < position.count * 2 || index.count > 7500000 ||
        Object.keys(source.morphAttributes).length || (mesh as THREE.SkinnedMesh).isSkinnedMesh) continue;
    let geometry = generated.get(source);
    if (!geometry) {
      if (position.count > verticesLeft) continue;
      verticesLeft -= position.count;
      geometry = new THREE.BufferGeometry();
      geometry.setIndex(index);
      geometry.attributes = { ...source.attributes };
      geometry.groups = source.groups.slice();
      geometry.setDrawRange(source.drawRange.start, source.drawRange.count);
      geometry.computeVertexNormals();
      generated.set(source, geometry);
    }
    mesh.geometry = geometry;
    for (const material of materials) {
      (material as THREE.MeshStandardMaterial).flatShading = false;
      material.needsUpdate = true;
    }
  }
  return {
    useStudio,
    dispose: () => { for (const geometry of generated.values()) geometry.dispose(); },
  };
}

// The hero rotates continuously. Keep the geometry shared where possible and
// use directional lighting without rendering a shadow map on every frame.
export function prepareHeroModel(model: THREE.Object3D, lowMemory = false) {
  const materials: THREE.Material[] = [];
  function copy(source: THREE.Material) {
    const material = source.clone();
    materials.push(material);
    return material;
  }
  model.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    object.frustumCulled = true;
    object.material = Array.isArray(object.material)
      ? object.material.map(copy) : copy(object.material);
  });

  // Detect clay before enabling the slide's transparency.
  const sculpt = prepareSculpt(model, lowMemory, false);
  for (const material of materials) {
    if (sculpt.useStudio) {
      const clay = material as THREE.MeshStandardMaterial;
      clay.color.multiplyScalar(0.74);
      clay.roughness = Math.max(0.68, clay.roughness);
    }
    material.transparent = true;
  }
  return {
    materials,
    useStudio: sculpt.useStudio,
    dispose() {
      sculpt.dispose();
      for (const material of materials) material.dispose();
    },
  };
}
