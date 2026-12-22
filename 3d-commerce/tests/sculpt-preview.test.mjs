import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { prepareSculpt } from "../src/lib/sculpt-preview.ts";

function clay(geometry) {
  const color = new THREE.Color(0.8, 0.8, 0.8);
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, flatShading: true }));
}

test("dense prints get smooth normals without changing cached positions or topology", () => {
  const source = new THREE.SphereGeometry(1, 160, 96);
  source.deleteAttribute("normal");
  const a = clay(source), b = clay(source);
  const studio = prepareSculpt(new THREE.Group().add(a, b));
  assert.equal(studio.useStudio, true);
  assert.equal(a.castShadow && a.receiveShadow, true);
  assert.equal(a.material.flatShading, false);
  assert.equal(a.geometry, b.geometry);
  assert.notEqual(a.geometry, source);
  assert.equal(a.geometry.index, source.index);
  assert.equal(a.geometry.attributes.position, source.attributes.position);
  assert.equal(source.hasAttribute("normal"), false);
  const { position, normal } = a.geometry.attributes;
  const v = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 1; i < position.count - 1; i += 47) {
    assert.ok(v.fromBufferAttribute(position, i).dot(n.fromBufferAttribute(normal, i)) > 0.99);
  }
  let released = 0;
  a.geometry.addEventListener("dispose", () => released++);
  studio.dispose();
  assert.equal(released, 1);
});

test("authored normals and low-poly facets are retained", () => {
  const sculpt = new THREE.SphereGeometry(1, 160, 96);
  const box = new THREE.BoxGeometry();
  box.deleteAttribute("normal");
  for (const geometry of [sculpt, box]) {
    const mesh = clay(geometry);
    const normal = geometry.attributes.normal;
    assert.equal(prepareSculpt(mesh).useStudio, true);
    assert.equal(mesh.geometry, geometry);
    assert.equal(geometry.attributes.normal, normal);
  }
});

test("textured, painted, metal and mixed scenes keep their original shading", () => {
  for (const options of [{ map: new THREE.Texture() }, { vertexColors: true },
    { metalness: 1 }, { transparent: true }, { color: 0x2266ff }]) {
    const plain = clay(new THREE.BoxGeometry());
    const other = new THREE.Mesh(plain.geometry, new THREE.MeshStandardMaterial(options));
    const scene = new THREE.Group().add(plain, other);
    assert.equal(prepareSculpt(scene).useStudio, false);
    assert.equal(plain.castShadow || other.castShadow, false);
  }
});
