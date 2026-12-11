// Game Types and Constants

export const GAME_CONFIG = {
  // Rendering
  targetFPS: 30,
  maxFPS: 60,
  pixelRatioCap: 2,
  
  // Physics
  physicsTimestep: 1/60,
  maxSubSteps: 3,
  
  // Player
  playerHeight: 1.7,
  playerRadius: 0.35,
  playerEyeHeight: 1.55,
  walkSpeed: 4.5,
  runSpeed: 7.5,
  jumpForce: 6.5,
  airControl: 0.3,
  
  // Camera
  fov: 75,
  nearPlane: 0.1,
  farPlane: 200,
  
  // Weapons
  weapons: {
    pistol: {
      damage: 25,
      fireRate: 0.15,
      maxAmmo: 12,
      reserveAmmo: 120,
      reloadTime: 1.8,
      spread: 0.015,
      range: 50,
      recoil: { pitch: 0.8, yaw: 0.4 },
    },
    shotgun: {
      damage: 18,
      pellets: 8,
      fireRate: 0.75,
      maxAmmo: 6,
      reserveAmmo: 48,
      reloadTime: 2.5,
      spread: 0.08,
      range: 25,
      recoil: { pitch: 2.5, yaw: 1.2 },
    },
  },
  
  // Zombies
  zombies: {
    walker: {
      health: 100,
      speed: 2.8,
      damage: 15,
      attackRange: 1.5,
      attackCooldown: 1.2,
      scale: 1.0,
      xpValue: 10,
    },
    runner: {
      health: 60,
      speed: 6.5,
      damage: 10,
      attackRange: 1.8,
      attackCooldown: 0.8,
      scale: 0.9,
      xpValue: 15,
    },
    tank: {
      health: 500,
      speed: 2.0,
      damage: 40,
      attackRange: 2.5,
      attackCooldown: 2.0,
      scale: 1.5,
      xpValue: 100,
    },
  },
  
  // Wave System
  waves: {
    initialZombies: 5,
    zombiesPerWave: 3,
    maxZombiesAlive: 20,
    spawnRadius: { min: 25, max: 40 },
    waveDelay: 5000,
  },
  
  // Audio
  masterVolume: 0.6,
  sfxVolume: 0.7,
  musicVolume: 0.4,
  
  // Mobile
  joystickDeadzone: 0.15,
  joystickMaxRadius: 55,
} as const

export type WeaponType = keyof typeof GAME_CONFIG.weapons
export type ZombieType = keyof typeof GAME_CONFIG.zombies

export interface WeaponConfig {
  damage: number
  fireRate: number
  maxAmmo: number
  reserveAmmo: number
  reloadTime: number
  spread: number
  range: number
  recoil: { pitch: number; yaw: number }
  pellets?: number
}

export interface ZombieConfig {
  health: number
  speed: number
  damage: number
  attackRange: number
  attackCooldown: number
  scale: number
  xpValue: number
}

export interface Vector3Like {
  x: number
  y: number
  z: number
}

export interface InputState {
  moveX: number
  moveY: number
  lookX: number
  lookY: number
  fire: boolean
  jump: boolean
  reload: boolean
  weaponSwitch: number | null
}

export interface GameState {
  health: number
  maxHealth: number
  ammo: number
  reserveAmmo: number
  currentWeapon: WeaponType
  wave: number
  kills: number
  score: number
  isPlaying: boolean
  isPaused: boolean
  isGameOver: boolean
}

export interface Entity {
  id: string
  position: Vector3Like
  rotation: Vector3Like
  velocity: Vector3Like
  health: number
  maxHealth: number
  type: string
  active: boolean
}

export interface ZombieEntity extends Entity {
  type: 'zombie'
  zombieType: ZombieType
  targetId: string | null
  state: 'idle' | 'wander' | 'chase' | 'attack' | 'dead'
  attackTimer: number
  path: Vector3Like[]
  pathIndex: number
}

export interface PlayerEntity extends Entity {
  type: 'player'
  cameraYaw: number
  cameraPitch: number
  isGrounded: boolean
  jumpRequested: boolean
  reloadRequested: boolean
  weaponSwitchRequested: WeaponType | null
}

export interface BulletHit {
  position: Vector3Like
  normal: Vector3Like
  entityId: string | null
  damage: number
}

export interface AudioClip {
  name: string
  buffer: AudioBuffer
  volume: number
}

export type GameEventType = 
  | 'playerHit'
  | 'zombieHit'
  | 'zombieKilled'
  | 'weaponFired'
  | 'weaponReloaded'
  | 'waveStart'
  | 'waveComplete'
  | 'gameOver'
  | 'pause'
  | 'resume'

export interface GameEvent {
  type: GameEventType
  data?: any
  timestamp: number
}