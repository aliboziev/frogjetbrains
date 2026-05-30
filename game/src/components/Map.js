import * as THREE from 'three';

const MAP_SIZE = 1000;
const TILE_SIZE = 100;
const DARK_GREEN = '#228B22';
const LIGHT_GREEN = '#90EE90';

export function createMap() {
    const map = new THREE.Group();
    map.name = 'GameMap';

    const tileCount = MAP_SIZE / TILE_SIZE;
    const startOffset = -MAP_SIZE / 2 + TILE_SIZE / 2;

    for (let row = 0; row < tileCount; row += 1) {
        for (let column = 0; column < tileCount; column += 1) {
            const isDarkTile = (row + column) % 2 === 0;

            const tile = new THREE.Mesh(
                new THREE.PlaneGeometry(TILE_SIZE, TILE_SIZE),
                new THREE.MeshStandardMaterial({
                    color: isDarkTile ? DARK_GREEN : LIGHT_GREEN,
                    side: THREE.DoubleSide,
                }),
            );

            tile.position.set(
                startOffset + column * TILE_SIZE,
                startOffset + row * TILE_SIZE,
                0,
            );

            map.add(tile);
        }
    }

    return map;
}