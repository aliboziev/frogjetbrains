import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createMap } from './Map.js';
import { createHouses, isPositionCollidingWithHouse } from './House.js';

const PLAYER_JUMP_HEIGHT = 35;
const PLAYER_JUMP_DISTANCE = 65;
const PLAYER_JUMP_DURATION = 280;
const PLAYER_COLLISION_RADIUS = 22;
const PLAYER_HIT_RADIUS = 35;
const PLAYER_MAX_HEALTH = 3;
const PLAYER_DAMAGE_INVINCIBILITY_TIME = 700;

const DASH_DISTANCE = 150;
const DASH_DURATION = 120;
const DASH_COOLDOWN = 1800;
const DASH_TRAIL_VISIBLE_TIME = 180;

const BASE_ENEMY_SPEED = 0.8;
const ENEMY_SPEED_PER_LEVEL = 0.15;
const ENEMY_SCALE = 5;
const BASE_ENEMY_SPAWN_DELAY = 4000;
const ENEMY_SPAWN_DELAY_REDUCTION_PER_LEVEL = 300;
const MIN_ENEMY_SPAWN_DELAY = 1200;
const ENEMY_COLLISION_RADIUS = 24;

const BOSS_TRIGGER_LEVEL = 6;
const BOSS_HEALTH_MAX = 5;
const BOSS_SCALE = 18;
const BOSS_SPEED = 0.42;
const BOSS_COLLISION_RADIUS = 85;
const BOSS_HIT_RADIUS = 95;
const BOSS_SCORE_REWARD = 25;
const BOSS_WARNING_TIME = 2200;

const SCORE_PER_LEVEL = 5;

const ATTACK_RADIUS = 90;
const ATTACK_COOLDOWN = 1000;
const ATTACK_VISIBLE_TIME = 150;

const MAP_LIMIT = 470;

const inputQueue = [];
const enemies = [];

let houses = [];
let boss = null;
let bossHealth = BOSS_HEALTH_MAX;
let bossSpawned = false;
let bossWarningStarted = false;
let bossWarningElement = null;

let currentMove = null;
let currentDash = null;
let playerModel = null;
let playerVisual = null;

let lastEnemySpawnTime = 0;
let lastAttackTime = 0;
let lastDashTime = -Infinity;
let lastPlayerDamageTime = 0;
let lastMoveDirection = new THREE.Vector3(0, 1, 0);

let score = 0;
let level = 1;
let playerHealth = PLAYER_MAX_HEALTH;
let isGameOver = false;
let isVictory = false;

let hudElement = null;
let gameOverElement = null;

const enemySpawnPositions = [
    new THREE.Vector3(-450, -450, 0),
    new THREE.Vector3(450, -450, 0),
    new THREE.Vector3(-450, 450, 0),
    new THREE.Vector3(450, 450, 0),
];

function getCurrentLevel() {
    return Math.floor(score / SCORE_PER_LEVEL) + 1;
}

function getCurrentEnemySpeed() {
    return BASE_ENEMY_SPEED + (level - 1) * ENEMY_SPEED_PER_LEVEL;
}

function getCurrentEnemySpawnDelay() {
    return Math.max(
        MIN_ENEMY_SPAWN_DELAY,
        BASE_ENEMY_SPAWN_DELAY - (level - 1) * ENEMY_SPAWN_DELAY_REDUCTION_PER_LEVEL,
    );
}

function updateLevel() {
    level = getCurrentLevel();
}

function createHud() {
    hudElement = document.createElement('div');
    hudElement.style.position = 'fixed';
    hudElement.style.left = '20px';
    hudElement.style.top = '20px';
    hudElement.style.padding = '12px 16px';
    hudElement.style.borderRadius = '12px';
    hudElement.style.background = 'rgba(0, 0, 0, 0.55)';
    hudElement.style.color = '#ffffff';
    hudElement.style.fontFamily = 'Arial, sans-serif';
    hudElement.style.fontSize = '18px';
    hudElement.style.zIndex = '10';
    hudElement.style.userSelect = 'none';
    document.body.appendChild(hudElement);

    gameOverElement = document.createElement('div');
    gameOverElement.style.position = 'fixed';
    gameOverElement.style.left = '50%';
    gameOverElement.style.top = '50%';
    gameOverElement.style.transform = 'translate(-50%, -50%)';
    gameOverElement.style.padding = '28px 36px';
    gameOverElement.style.borderRadius = '18px';
    gameOverElement.style.background = 'rgba(0, 0, 0, 0.78)';
    gameOverElement.style.color = '#ffffff';
    gameOverElement.style.fontFamily = 'Arial, sans-serif';
    gameOverElement.style.fontSize = '32px';
    gameOverElement.style.textAlign = 'center';
    gameOverElement.style.zIndex = '20';
    gameOverElement.style.display = 'none';
    gameOverElement.style.userSelect = 'none';
    document.body.appendChild(gameOverElement);

    updateHud();
}

function updateHud() {
    if (!hudElement) {
        return;
    }

    const currentTime = performance.now();
    const attackReady = currentTime - lastAttackTime >= ATTACK_COOLDOWN;
    const dashReady = currentTime - lastDashTime >= DASH_COOLDOWN;
    const hearts = '❤️'.repeat(playerHealth) + '🖤'.repeat(PLAYER_MAX_HEALTH - playerHealth);

    const bossInfo = bossSpawned && boss
        ? `<br><strong>Boss HP:</strong> ${'🦟'.repeat(bossHealth)}${'⚫'.repeat(BOSS_HEALTH_MAX - bossHealth)}`
        : '';

    hudElement.innerHTML = `
        <strong>Score:</strong> ${score}<br>
        <strong>Level:</strong> ${level}<br>
        <strong>HP:</strong> ${hearts}<br>
        <strong>Attack:</strong> ${attackReady ? 'Ready' : 'Cooldown'}<br>
        <strong>Dash:</strong> ${dashReady ? 'Ready' : 'Cooldown'}${bossInfo}<br>
        <small>WASD / Arrows — jump, Space — attack, Shift — dash</small>
    `;
}

function showGameOver() {
    if (!gameOverElement) {
        return;
    }

    gameOverElement.innerHTML = `
        <strong>Game Over</strong><br>
        <span style="font-size: 22px;">Total Score: ${score}</span><br>
        <span style="font-size: 22px;">Level: ${level}</span><br>
        <span style="font-size: 16px;">Press R to restart</span>
    `;

    gameOverElement.style.display = 'block';
}

function showVictory() {
    if (!gameOverElement) {
        return;
    }

    gameOverElement.innerHTML = `
        <strong style="color: #ff69b4;">Victory!</strong><br>
        <span style="font-size: 24px;">Giant Mosquito defeated</span><br>
        <span style="font-size: 22px;">Total Score: ${score}</span><br>
        <span style="font-size: 22px;">Final Level: ${level}</span><br>
        <span style="font-size: 16px;">Press R to play again</span>
    `;

    gameOverElement.style.display = 'block';
}

function showBossWarning(scene) {
    if (bossWarningStarted || bossSpawned) {
        return;
    }

    bossWarningStarted = true;

    bossWarningElement = document.createElement('div');
    bossWarningElement.style.position = 'fixed';
    bossWarningElement.style.left = '50%';
    bossWarningElement.style.top = '28%';
    bossWarningElement.style.transform = 'translate(-50%, -50%)';
    bossWarningElement.style.padding = '24px 36px';
    bossWarningElement.style.borderRadius = '18px';
    bossWarningElement.style.background = 'rgba(80, 0, 0, 0.82)';
    bossWarningElement.style.color = '#ffffff';
    bossWarningElement.style.fontFamily = 'Arial, sans-serif';
    bossWarningElement.style.fontSize = '34px';
    bossWarningElement.style.textAlign = 'center';
    bossWarningElement.style.zIndex = '30';
    bossWarningElement.style.userSelect = 'none';
    bossWarningElement.innerHTML = `
        <strong style="color: #ff3333;">WARNING</strong><br>
        <span style="font-size: 24px;">GIANT MOSQUITO IS COMING</span>
    `;

    document.body.appendChild(bossWarningElement);

    setTimeout(() => {
        if (bossWarningElement) {
            bossWarningElement.remove();
            bossWarningElement = null;
        }

        if (!isGameOver && !isVictory) {
            spawnBoss(scene);
        }
    }, BOSS_WARNING_TIME);
}

function endGame() {
    if (isGameOver || isVictory) {
        return;
    }

    isGameOver = true;
    inputQueue.length = 0;
    showGameOver();
}

function winGame() {
    if (isGameOver || isVictory) {
        return;
    }

    isVictory = true;
    inputQueue.length = 0;
    showVictory();
}

function clampPlayerTargetPosition(position) {
    position.x = THREE.MathUtils.clamp(position.x, -MAP_LIMIT, MAP_LIMIT);
    position.y = THREE.MathUtils.clamp(position.y, -MAP_LIMIT, MAP_LIMIT);

    return position;
}

function removeEnemy(scene, enemy) {
    const enemyIndex = enemies.indexOf(enemy);

    if (enemyIndex !== -1) {
        enemies.splice(enemyIndex, 1);
    }

    scene.remove(enemy);
}

function damagePlayer(scene, enemy) {
    const currentTime = performance.now();

    if (currentTime - lastPlayerDamageTime < PLAYER_DAMAGE_INVINCIBILITY_TIME) {
        return;
    }

    lastPlayerDamageTime = currentTime;
    playerHealth = Math.max(playerHealth - 1, 0);

    if (enemy) {
        removeEnemy(scene, enemy);
    }

    updateHud();

    if (playerHealth <= 0) {
        endGame();
    }
}

function createDashTrail(scene, startPosition, targetPosition) {
    const direction = targetPosition.clone().sub(startPosition);
    const length = direction.length();

    if (length <= 0) {
        return;
    }

    const trail = new THREE.Mesh(
        new THREE.PlaneGeometry(18, length),
        new THREE.MeshBasicMaterial({
            color: 0x00d9ff,
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide,
        }),
    );

    const middlePosition = startPosition.clone().lerp(targetPosition, 0.5);

    trail.position.set(middlePosition.x, middlePosition.y, 1);
    trail.rotation.z = Math.atan2(direction.y, direction.x) - Math.PI / 2;

    scene.add(trail);

    setTimeout(() => {
        scene.remove(trail);
        trail.geometry.dispose();
        trail.material.dispose();
    }, DASH_TRAIL_VISIBLE_TIME);
}

function createHitFlash(scene, position, color = 0xff1493, radius = 45) {
    const flash = new THREE.Mesh(
        new THREE.CircleGeometry(radius, 48),
        new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide,
        }),
    );

    flash.position.set(position.x, position.y, 2);
    scene.add(flash);

    setTimeout(() => {
        scene.remove(flash);
        flash.geometry.dispose();
        flash.material.dispose();
    }, 140);
}

function dash(scene, player) {
    if (isGameOver || isVictory || currentDash) {
        return;
    }

    const currentTime = performance.now();

    if (currentTime - lastDashTime < DASH_COOLDOWN) {
        return;
    }

    const direction = lastMoveDirection.clone();

    if (direction.length() === 0) {
        direction.set(0, 1, 0);
    }

    direction.normalize();

    const targetPosition = player.position.clone().add(
        direction.clone().multiplyScalar(DASH_DISTANCE),
    );

    clampPlayerTargetPosition(targetPosition);

    if (isPositionCollidingWithHouse(targetPosition, houses, PLAYER_COLLISION_RADIUS)) {
        return;
    }

    currentMove = null;
    inputQueue.length = 0;
    lastDashTime = currentTime;

    currentDash = {
        startPosition: player.position.clone(),
        targetPosition,
        startTime: currentTime,
        progress: 0,
    };

    if (playerVisual) {
        playerVisual.rotation.z = Math.atan2(direction.y, direction.x) + Math.PI / 2;
    }

    createDashTrail(scene, player.position.clone(), targetPosition.clone());
}

function createPlayer() {
    const player = new THREE.Group();
    player.position.set(0, 0, 0);

    const visual = new THREE.Group();
    playerVisual = visual;
    player.add(visual);

    const loader = new GLTFLoader();

    loader.load(
        '/models/tode.glb',
        (gltf) => {
            const model = gltf.scene;

            model.rotation.x = Math.PI / 2;
            model.rotation.z = 0;
            model.scale.setScalar(20);
            model.updateMatrixWorld(true);

            const box = new THREE.Box3().setFromObject(model);
            model.position.z = -box.min.z;
            model.userData.baseHeight = model.position.z;

            playerModel = model;
            visual.add(model);
            console.log('Frog loaded');
        },
        undefined,
        (error) => {
            console.error('Could not load frog model:', error);

            const fallbackFrog = new THREE.Mesh(
                new THREE.SphereGeometry(25, 32, 32),
                new THREE.MeshStandardMaterial({ color: 0x00ff00 }),
            );

            fallbackFrog.position.z = 25;
            fallbackFrog.userData.baseHeight = fallbackFrog.position.z;

            playerModel = fallbackFrog;
            visual.add(fallbackFrog);
        },
    );

    return player;
}

function createEnemy(position) {
    const enemy = new THREE.Group();
    enemy.position.copy(position);

    const loader = new GLTFLoader();

    loader.load(
        '/models/enemy.glb',
        (gltf) => {
            const model = gltf.scene;

            model.rotation.x = Math.PI / 2;
            model.scale.setScalar(ENEMY_SCALE);
            model.updateMatrixWorld(true);

            const box = new THREE.Box3().setFromObject(model);
            model.position.z = -box.min.z;

            enemy.add(model);
        },
        undefined,
        (error) => {
            console.error('Could not load enemy model:', error);

            const fallbackEnemy = new THREE.Mesh(
                new THREE.SphereGeometry(15, 24, 24),
                new THREE.MeshStandardMaterial({ color: 0xff0000 }),
            );

            fallbackEnemy.position.z = 15;
            enemy.add(fallbackEnemy);
        },
    );

    return enemy;
}

function createBossModelFallback() {
    const group = new THREE.Group();

    const bodyMaterial = new THREE.MeshStandardMaterial({
        color: 0x240024,
        roughness: 0.35,
        metalness: 0.15,
    });

    const wingMaterial = new THREE.MeshStandardMaterial({
        color: 0xaeefff,
        transparent: true,
        opacity: 0.58,
        roughness: 0.2,
        metalness: 0.05,
        side: THREE.DoubleSide,
    });

    const eyeMaterial = new THREE.MeshStandardMaterial({
        color: 0xff0000,
        emissive: 0xff0000,
        emissiveIntensity: 1.2,
    });

    const legMaterial = new THREE.MeshStandardMaterial({
        color: 0x111111,
        roughness: 0.5,
    });

    const body = new THREE.Mesh(
        new THREE.SphereGeometry(52, 36, 28),
        bodyMaterial,
    );
    body.scale.set(0.9, 1.55, 0.75);
    body.position.z = 58;

    const head = new THREE.Mesh(
        new THREE.SphereGeometry(34, 28, 20),
        bodyMaterial,
    );
    head.position.set(0, 70, 65);

    const leftWing = new THREE.Mesh(
        new THREE.PlaneGeometry(115, 62),
        wingMaterial,
    );
    leftWing.position.set(-72, 0, 78);
    leftWing.rotation.z = 0.35;

    const rightWing = new THREE.Mesh(
        new THREE.PlaneGeometry(115, 62),
        wingMaterial,
    );
    rightWing.position.set(72, 0, 78);
    rightWing.rotation.z = -0.35;

    const stinger = new THREE.Mesh(
        new THREE.ConeGeometry(12, 70, 18),
        legMaterial,
    );
    stinger.position.set(0, 125, 65);
    stinger.rotation.x = Math.PI / 2;

    const leftEye = new THREE.Mesh(
        new THREE.SphereGeometry(8, 16, 12),
        eyeMaterial,
    );
    leftEye.position.set(-13, 92, 76);

    const rightEye = new THREE.Mesh(
        new THREE.SphereGeometry(8, 16, 12),
        eyeMaterial,
    );
    rightEye.position.set(13, 92, 76);

    const leftLeg1 = new THREE.Mesh(
        new THREE.CylinderGeometry(3, 3, 95, 10),
        legMaterial,
    );
    leftLeg1.position.set(-55, 20, 35);
    leftLeg1.rotation.z = 0.8;

    const rightLeg1 = new THREE.Mesh(
        new THREE.CylinderGeometry(3, 3, 95, 10),
        legMaterial,
    );
    rightLeg1.position.set(55, 20, 35);
    rightLeg1.rotation.z = -0.8;

    const leftLeg2 = new THREE.Mesh(
        new THREE.CylinderGeometry(3, 3, 95, 10),
        legMaterial,
    );
    leftLeg2.position.set(-55, -20, 35);
    leftLeg2.rotation.z = 1.1;

    const rightLeg2 = new THREE.Mesh(
        new THREE.CylinderGeometry(3, 3, 95, 10),
        legMaterial,
    );
    rightLeg2.position.set(55, -20, 35);
    rightLeg2.rotation.z = -1.1;

    group.add(body);
    group.add(head);
    group.add(leftWing);
    group.add(rightWing);
    group.add(stinger);
    group.add(leftEye);
    group.add(rightEye);
    group.add(leftLeg1);
    group.add(rightLeg1);
    group.add(leftLeg2);
    group.add(rightLeg2);

    return group;
}

function createBoss(position) {
    const bossGroup = new THREE.Group();

    bossGroup.name = 'GiantMosquitoBoss';
    bossGroup.position.copy(position);
    bossGroup.userData.isBoss = true;

    const loader = new GLTFLoader();

    loader.load(
        '/models/enemy.glb',
        (gltf) => {
            const model = gltf.scene;

            model.rotation.x = Math.PI / 2;
            model.scale.setScalar(BOSS_SCALE);
            model.updateMatrixWorld(true);

            const box = new THREE.Box3().setFromObject(model);
            model.position.z = -box.min.z;

            bossGroup.add(model);
        },
        undefined,
        (error) => {
            console.error('Could not load boss model:', error);

            const fallbackBoss = createBossModelFallback();
            bossGroup.add(fallbackBoss);
        },
    );

    return bossGroup;
}

function spawnEnemy(scene) {
    if (isGameOver || isVictory || bossSpawned || bossWarningStarted) {
        return;
    }

    const spawnIndex = Math.floor(Math.random() * enemySpawnPositions.length);
    const enemy = createEnemy(enemySpawnPositions[spawnIndex]);

    enemies.push(enemy);
    scene.add(enemy);
}

function spawnBoss(scene) {
    if (bossSpawned) {
        return;
    }

    bossSpawned = true;
    bossHealth = BOSS_HEALTH_MAX;

    for (let index = enemies.length - 1; index >= 0; index -= 1) {
        scene.remove(enemies[index]);
        enemies.splice(index, 1);
    }

    boss = createBoss(new THREE.Vector3(0, 430, 0));
    scene.add(boss);

    createHitFlash(scene, boss.position, 0xff00ff, 130);
    updateHud();
}

function createCamera() {
    const camera = new THREE.PerspectiveCamera(
        30,
        window.innerWidth / window.innerHeight,
        0.1,
        9000,
    );

    camera.position.set(300, -300, 300);
    camera.up.set(0, 0, 1);
    camera.lookAt(0, 0, 0);

    return camera;
}

function createRenderer() {
    const canvas = document.querySelector('canvas.game');

    const renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
    });

    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);

    return renderer;
}

function damageBoss(scene) {
    if (!boss) {
        return;
    }

    bossHealth = Math.max(bossHealth - 1, 0);
    createHitFlash(scene, boss.position, 0xff69b4, 100);

    if (bossHealth <= 0) {
        scene.remove(boss);
        boss = null;
        score += BOSS_SCORE_REWARD;
        updateLevel();
        updateHud();
        winGame();
        return;
    }

    updateHud();
}

function attack(scene, player) {
    if (isGameOver || isVictory) {
        return;
    }

    const currentTime = performance.now();

    if (currentTime - lastAttackTime < ATTACK_COOLDOWN) {
        return;
    }

    lastAttackTime = currentTime;

    const attackCircle = new THREE.Mesh(
        new THREE.CircleGeometry(ATTACK_RADIUS, 64),
        new THREE.MeshBasicMaterial({
            color: 0xffff00,
            transparent: true,
            opacity: 0.45,
            side: THREE.DoubleSide,
        }),
    );

    attackCircle.position.set(player.position.x, player.position.y, 0.25);
    scene.add(attackCircle);

    setTimeout(() => {
        scene.remove(attackCircle);
        attackCircle.geometry.dispose();
        attackCircle.material.dispose();
    }, ATTACK_VISIBLE_TIME);

    if (boss) {
        const bossDistance = new THREE.Vector2(
            player.position.x - boss.position.x,
            player.position.y - boss.position.y,
        ).length();

        if (bossDistance <= ATTACK_RADIUS + BOSS_COLLISION_RADIUS) {
            damageBoss(scene);
        }
    }

    for (let index = enemies.length - 1; index >= 0; index -= 1) {
        const enemy = enemies[index];

        const distance = new THREE.Vector2(
            player.position.x - enemy.position.x,
            player.position.y - enemy.position.y,
        ).length();

        if (distance <= ATTACK_RADIUS) {
            scene.remove(enemy);
            enemies.splice(index, 1);
            score += 1;
            updateLevel();
            updateHud();
        }
    }
}

function setupPlayerControls(scene, player) {
    window.addEventListener('keydown', (event) => {
        if ((isGameOver || isVictory) && event.code === 'KeyR') {
            window.location.reload();
            return;
        }

        if (isGameOver || isVictory) {
            return;
        }

        if (event.code === 'Space') {
            event.preventDefault();
            attack(scene, player);
            return;
        }

        if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
            event.preventDefault();
            dash(scene, player);
            return;
        }

        if (event.repeat) {
            return;
        }

        if (event.code === 'KeyW' || event.code === 'ArrowUp') {
            inputQueue.push(new THREE.Vector3(0, 1, 0));
        }

        if (event.code === 'KeyS' || event.code === 'ArrowDown') {
            inputQueue.push(new THREE.Vector3(0, -1, 0));
        }

        if (event.code === 'KeyA' || event.code === 'ArrowLeft') {
            inputQueue.push(new THREE.Vector3(-1, 0, 0));
        }

        if (event.code === 'KeyD' || event.code === 'ArrowRight') {
            inputQueue.push(new THREE.Vector3(1, 0, 0));
        }
    });
}

function startNextPlayerMove(player) {
    if (isGameOver || isVictory || currentDash || currentMove || inputQueue.length === 0) {
        return;
    }

    const direction = inputQueue.shift();

    if (direction.length() === 0) {
        return;
    }

    direction.normalize();
    lastMoveDirection = direction.clone();

    const targetPosition = player.position.clone().add(
        direction.clone().multiplyScalar(PLAYER_JUMP_DISTANCE),
    );

    clampPlayerTargetPosition(targetPosition);

    if (isPositionCollidingWithHouse(targetPosition, houses, PLAYER_COLLISION_RADIUS)) {
        return;
    }

    currentMove = {
        direction,
        startPosition: player.position.clone(),
        targetPosition,
        startTime: performance.now(),
        progress: 0,
        complete: false,
    };

    if (playerVisual) {
        playerVisual.rotation.z = Math.atan2(direction.y, direction.x) + Math.PI / 2;
    }
}

function updateDash(player) {
    if (!currentDash) {
        return;
    }

    const elapsedTime = performance.now() - currentDash.startTime;
    currentDash.progress = Math.min(elapsedTime / DASH_DURATION, 1);

    player.position.x = THREE.MathUtils.lerp(
        currentDash.startPosition.x,
        currentDash.targetPosition.x,
        currentDash.progress,
    );

    player.position.y = THREE.MathUtils.lerp(
        currentDash.startPosition.y,
        currentDash.targetPosition.y,
        currentDash.progress,
    );

    player.position.z = 0;

    if (playerModel) {
        const baseHeight = playerModel.userData.baseHeight ?? playerModel.position.z;
        playerModel.position.z = baseHeight + 10;
    }

    if (currentDash.progress >= 1) {
        player.position.x = currentDash.targetPosition.x;
        player.position.y = currentDash.targetPosition.y;
        player.position.z = 0;

        if (playerModel) {
            const baseHeight = playerModel.userData.baseHeight ?? playerModel.position.z;
            playerModel.position.z = baseHeight;
        }

        currentDash = null;
    }
}

function updatePlayer(player) {
    updateDash(player);

    if (currentDash) {
        return;
    }

    startNextPlayerMove(player);

    if (!currentMove) {
        return;
    }

    const elapsedTime = performance.now() - currentMove.startTime;
    currentMove.progress = Math.min(elapsedTime / PLAYER_JUMP_DURATION, 1);

    player.position.x = THREE.MathUtils.lerp(
        currentMove.startPosition.x,
        currentMove.targetPosition.x,
        currentMove.progress,
    );

    player.position.y = THREE.MathUtils.lerp(
        currentMove.startPosition.y,
        currentMove.targetPosition.y,
        currentMove.progress,
    );

    player.position.z = 0;

    if (playerModel) {
        const baseHeight = playerModel.userData.baseHeight ?? playerModel.position.z;

        playerModel.position.z =
            baseHeight + Math.sin(currentMove.progress * Math.PI) * PLAYER_JUMP_HEIGHT;
    }

    if (currentMove.progress >= 1) {
        player.position.x = currentMove.targetPosition.x;
        player.position.y = currentMove.targetPosition.y;
        player.position.z = 0;

        if (playerModel) {
            const baseHeight = playerModel.userData.baseHeight ?? playerModel.position.z;
            playerModel.position.z = baseHeight;
        }

        currentMove.complete = true;
        currentMove = null;
    }
}

function updateEnemies(scene, player) {
    if (isGameOver || isVictory) {
        return;
    }

    const currentEnemySpeed = getCurrentEnemySpeed();

    for (let index = enemies.length - 1; index >= 0; index -= 1) {
        const enemy = enemies[index];

        const direction = new THREE.Vector3(
            player.position.x - enemy.position.x,
            player.position.y - enemy.position.y,
            0,
        );

        const distanceToPlayer = direction.length();

        if (distanceToPlayer <= PLAYER_HIT_RADIUS) {
            damagePlayer(scene, enemy);
            continue;
        }

        if (distanceToPlayer <= 1) {
            continue;
        }

        direction.normalize();

        const directPosition = enemy.position.clone();
        directPosition.x += direction.x * currentEnemySpeed;
        directPosition.y += direction.y * currentEnemySpeed;

        if (!isPositionCollidingWithHouse(directPosition, houses, ENEMY_COLLISION_RADIUS)) {
            enemy.position.x = directPosition.x;
            enemy.position.y = directPosition.y;
        } else {
            const xOnlyPosition = enemy.position.clone();
            xOnlyPosition.x += direction.x * currentEnemySpeed;

            const yOnlyPosition = enemy.position.clone();
            yOnlyPosition.y += direction.y * currentEnemySpeed;

            const canMoveX = !isPositionCollidingWithHouse(
                xOnlyPosition,
                houses,
                ENEMY_COLLISION_RADIUS,
            );

            const canMoveY = !isPositionCollidingWithHouse(
                yOnlyPosition,
                houses,
                ENEMY_COLLISION_RADIUS,
            );

            if (canMoveX && !canMoveY) {
                enemy.position.x = xOnlyPosition.x;
            } else if (!canMoveX && canMoveY) {
                enemy.position.y = yOnlyPosition.y;
            } else if (canMoveX && canMoveY) {
                if (Math.abs(direction.x) > Math.abs(direction.y)) {
                    enemy.position.x = xOnlyPosition.x;
                } else {
                    enemy.position.y = yOnlyPosition.y;
                }
            }
        }

        enemy.rotation.z = Math.atan2(direction.y, direction.x) - Math.PI / 2;
    }
}

function updateBoss(scene, player) {
    if (!boss || isGameOver || isVictory) {
        return;
    }

    const direction = new THREE.Vector3(
        player.position.x - boss.position.x,
        player.position.y - boss.position.y,
        0,
    );

    const distanceToPlayer = direction.length();

    if (distanceToPlayer <= BOSS_HIT_RADIUS) {
        damagePlayer(scene, null);
        return;
    }

    if (distanceToPlayer <= 1) {
        return;
    }

    direction.normalize();

    const directPosition = boss.position.clone();
    directPosition.x += direction.x * BOSS_SPEED;
    directPosition.y += direction.y * BOSS_SPEED;

    if (!isPositionCollidingWithHouse(directPosition, houses, BOSS_COLLISION_RADIUS)) {
        boss.position.x = directPosition.x;
        boss.position.y = directPosition.y;
    } else {
        const xOnlyPosition = boss.position.clone();
        xOnlyPosition.x += direction.x * BOSS_SPEED;

        const yOnlyPosition = boss.position.clone();
        yOnlyPosition.y += direction.y * BOSS_SPEED;

        const canMoveX = !isPositionCollidingWithHouse(
            xOnlyPosition,
            houses,
            BOSS_COLLISION_RADIUS,
        );

        const canMoveY = !isPositionCollidingWithHouse(
            yOnlyPosition,
            houses,
            BOSS_COLLISION_RADIUS,
        );

        if (canMoveX) {
            boss.position.x = xOnlyPosition.x;
        }

        if (canMoveY) {
            boss.position.y = yOnlyPosition.y;
        }
    }

    boss.rotation.z = Math.atan2(direction.y, direction.x) - Math.PI / 2;
}

export function startGame() {
    enemies.length = 0;
    inputQueue.length = 0;

    houses = [];
    boss = null;
    bossHealth = BOSS_HEALTH_MAX;
    bossSpawned = false;
    bossWarningStarted = false;

    if (bossWarningElement) {
        bossWarningElement.remove();
        bossWarningElement = null;
    }

    currentMove = null;
    currentDash = null;
    playerModel = null;
    playerVisual = null;

    lastEnemySpawnTime = performance.now();
    lastAttackTime = 0;
    lastDashTime = -Infinity;
    lastPlayerDamageTime = 0;
    lastMoveDirection = new THREE.Vector3(0, 1, 0);

    score = 0;
    level = 1;
    playerHealth = PLAYER_MAX_HEALTH;
    isGameOver = false;
    isVictory = false;

    if (hudElement) {
        hudElement.remove();
        hudElement = null;
    }

    if (gameOverElement) {
        gameOverElement.remove();
        gameOverElement = null;
    }

    createHud();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87ceeb);

    const ambientLight = new THREE.AmbientLight(0xffffff, 1.5);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.5);
    directionalLight.position.set(-100, -100, 200);
    scene.add(directionalLight);

    const gameMap = createMap();
    scene.add(gameMap);

    houses = createHouses(gameMap);

    const player = createPlayer();
    scene.add(player);

    const camera = createCamera();
    player.add(camera);

    const renderer = createRenderer();

    setupPlayerControls(scene, player);

    enemySpawnPositions.forEach((position) => {
        const enemy = createEnemy(position);

        enemies.push(enemy);
        scene.add(enemy);
    });

    function animate() {
        if (!isGameOver && !isVictory) {
            updatePlayer(player);

            if (level >= BOSS_TRIGGER_LEVEL && !bossSpawned && !bossWarningStarted) {
                showBossWarning(scene);
            }

            if (bossSpawned) {
                updateBoss(scene, player);
            } else if (!bossWarningStarted) {
                updateEnemies(scene, player);

                const currentTime = performance.now();
                const currentSpawnDelay = getCurrentEnemySpawnDelay();

                if (currentTime - lastEnemySpawnTime > currentSpawnDelay) {
                    spawnEnemy(scene);
                    lastEnemySpawnTime = currentTime;
                }
            }
        }

        updateHud();
        renderer.render(scene, camera);
    }

    renderer.setAnimationLoop(animate);

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();

        renderer.setSize(window.innerWidth, window.innerHeight);
    });
}