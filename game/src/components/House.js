import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const HOUSE_COUNT = 3;
const HOUSE_SCALE = 65;
const MAP_LIMIT = 380;
const MIN_DISTANCE_BETWEEN_HOUSES = 220;
const MIN_DISTANCE_FROM_CENTER = 180;
const HOUSE_COLLISION_RADIUS = 35;

function getRandomHousePosition(existingHouses) {
    const maxAttempts = 100;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        const position = new THREE.Vector3(
            THREE.MathUtils.randFloat(-MAP_LIMIT, MAP_LIMIT),
            THREE.MathUtils.randFloat(-MAP_LIMIT, MAP_LIMIT),
            0,
        );

        const distanceFromCenter = new THREE.Vector2(position.x, position.y).length();

        if (distanceFromCenter < MIN_DISTANCE_FROM_CENTER) {
            continue;
        }

        const isTooCloseToOtherHouse = existingHouses.some((house) => {
            const distance = new THREE.Vector2(
                position.x - house.position.x,
                position.y - house.position.y,
            ).length();

            return distance < MIN_DISTANCE_BETWEEN_HOUSES;
        });

        if (!isTooCloseToOtherHouse) {
            return position;
        }
    }

    return new THREE.Vector3(
        THREE.MathUtils.randFloat(-MAP_LIMIT, MAP_LIMIT),
        THREE.MathUtils.randFloat(-MAP_LIMIT, MAP_LIMIT),
        0,
    );
}

function getRandomRightAngleRotation() {
    const rotationSteps = [0, 1, 2, 3];
    const randomStep = rotationSteps[Math.floor(Math.random() * rotationSteps.length)];

    return randomStep * (Math.PI / 2);
}

function createFallbackHouse() {
    const house = new THREE.Group();

    const body = new THREE.Mesh(
        new THREE.BoxGeometry(90, 90, 70),
        new THREE.MeshStandardMaterial({ color: 0x8b4513 }),
    );

    body.position.z = 35;

    const roof = new THREE.Mesh(
        new THREE.ConeGeometry(75, 55, 4),
        new THREE.MeshStandardMaterial({ color: 0x8b0000 }),
    );

    roof.position.z = 97;
    roof.rotation.z = Math.PI / 4;

    house.add(body);
    house.add(roof);

    return house;
}

function updateHouseCollisionData(house) {
    house.userData.collisionRadius = HOUSE_COLLISION_RADIUS;
}

function placeHouseOnGround(houseModel) {
    houseModel.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(houseModel);
    houseModel.position.z -= box.min.z;
}

function loadHouseModel(house) {
    const loader = new GLTFLoader();

    loader.load(
        '/models/small_house.glb',
        (gltf) => {
            const model = gltf.scene;

            model.rotation.x = Math.PI / 2;
            model.rotation.y = getRandomRightAngleRotation();
            model.scale.setScalar(HOUSE_SCALE);
            model.updateMatrixWorld(true);

            placeHouseOnGround(model);

            house.add(model);
            updateHouseCollisionData(house);
        },
        undefined,
        (error) => {
            console.error('Could not load house model:', error);

            const fallbackHouse = createFallbackHouse();

            house.add(fallbackHouse);
            updateHouseCollisionData(house);
        },
    );
}

export function createHouses(parentGroup) {
    const houses = [];

    for (let index = 0; index < HOUSE_COUNT; index += 1) {
        const house = new THREE.Group();

        house.name = `House_${index + 1}`;
        house.position.copy(getRandomHousePosition(houses));
        house.userData.collisionRadius = HOUSE_COLLISION_RADIUS;

        loadHouseModel(house);

        houses.push(house);
        parentGroup.add(house);
    }

    return houses;
}

export function isPositionCollidingWithHouse(position, houses, radius = 35) {
    return houses.some((house) => {
        const collisionRadius = house.userData.collisionRadius ?? HOUSE_COLLISION_RADIUS;

        const distance = new THREE.Vector2(
            position.x - house.position.x,
            position.y - house.position.y,
        ).length();

        return distance < collisionRadius + radius;
    });
}