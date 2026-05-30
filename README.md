# Frog Survival Game

A small 3D survival game built with **Three.js** and **Vite**.

You play as a frog trying to survive against waves of enemies on a green checkerboard map. The game includes movement, attacks, dash ability, houses with collision, health system, score, levels, and a final boss fight.
<img width="1920" height="993" alt="frog game" src="https://github.com/user-attachments/assets/81fdd1c7-a79e-4da6-b959-96bc1a010843" />


## Features

- 3D game scene powered by **Three.js**
- Frog player with jump-based movement
- Keyboard controls with input queue
- Enemy spawning from map corners
- Enemies chase the player
- Attack ability with cooldown
- Dash ability with visual trail
- Score system
- Health system
- Increasing difficulty by levels
- Checkerboard grass map
- Random houses placed on the map
- Collision with houses for the player, enemies, and boss
- Game Over screen
- Restart after Game Over or Victory
- Final boss fight after reaching level 6
- Giant mosquito boss with 5 HP
- Victory screen with total score

## Gameplay

The goal is to survive enemy waves, gain score, level up, and defeat the final boss.

Regular enemies spawn from the corners of the map and move toward the frog. The player can attack nearby enemies, dash away from danger, and use houses as obstacles.

After reaching the boss stage, regular enemies stop spawning and a warning message appears. Then a giant mosquito boss enters the map. The boss must be hit 5 times to win the game.

## Controls

| Key | Action |
|---|---|
| `W` / `Arrow Up` | Jump up |
| `S` / `Arrow Down` | Jump down |
| `A` / `Arrow Left` | Jump left |
| `D` / `Arrow Right` | Jump right |
| `Space` | Attack |
| `Shift` | Dash |
| `R` | Restart after Game Over or Victory |

## Game Systems

### Player Movement

The frog moves with jump-based movement. Each input is stored in a queue, and the frog jumps from one position to the next. The jump animation uses a sine curve to move the frog upward during the jump.

### Attack

The player can attack enemies in a circular radius. The attack has a cooldown and displays a short visual effect.

### Dash

The player can dash in the last movement direction. Dash has a cooldown and leaves a blue trail behind the frog.

### Health

The frog has 3 health points. When an enemy touches the frog, the player loses 1 HP. If HP reaches 0, the game ends.

### Score and Levels

Killing enemies increases the score. The level increases as the score grows. Higher levels make enemies faster and increase spawn pressure.

### Houses and Collision

The map contains randomly placed houses. The player, enemies, and boss cannot pass through houses.

### Final Boss

After the player reaches the boss stage, a warning message appears:
