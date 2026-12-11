// Wave Manager - Handles zombie waves, spawning, and progression
import * as THREE from 'three'
import { ZombieManager } from '../entities/ZombieManager'
import { Player } from '../entities/Player'
import { GAME_CONFIG, type ZombieType } from '../types'

export class WaveManager {
  private zombieManager: ZombieManager
  private player: Player

  private currentWave: number = 0
  private zombiesInWave: number = 0
  private zombiesSpawned: number = 0
  private zombiesKilled: number = 0
  private waveActive: boolean = false
  private waveDelayTimer: number = 0
  private spawnTimer: number = 0
  private spawnInterval: number = 1.5

  // Callbacks
  public onWaveStart: ((wave: number) => void) | null = null
  public onWaveComplete: ((wave: number) => void) | null = null
  public onZombieKilled: ((type: string) => void) | null = null

  // Spawn points (around the map)
  private spawnPoints: THREE.Vector3[] = []

  constructor(zombieManager: ZombieManager, player: Player) {
    this.zombieManager = zombieManager
    this.player = player
    this.generateSpawnPoints()
  }

  private generateSpawnPoints(): void {
    // Generate spawn points in a ring around the center
    const radius = 35
    const count = 24
    
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2
      const variation = (Math.random() - 0.5) * 10
      const r = radius + variation
      
      this.spawnPoints.push(new THREE.Vector3(
        Math.sin(angle) * r,
        0,
        Math.cos(angle) * r
      ))
    }

    // Add some closer spawn points for later waves
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2
      const r = 20 + Math.random() * 10
      
      this.spawnPoints.push(new THREE.Vector3(
        Math.sin(angle) * r,
        0,
        Math.cos(angle) * r
      ))
    }
  }

  public start(): void {
    this.currentWave = 0
    this.zombiesKilled = 0
    this.startNextWave()
  }

  public update(dt: number): void {
    if (!this.waveActive) {
      // Wave delay
      this.waveDelayTimer -= dt
      if (this.waveDelayTimer <= 0) {
        this.startNextWave()
      }
      return
    }

    // Spawn zombies
    this.spawnTimer -= dt
    if (this.spawnTimer <= 0 && this.zombiesSpawned < this.zombiesInWave) {
      this.spawnZombie()
      this.spawnTimer = this.spawnInterval
    }

    // Check if wave complete
    const aliveZombies = this.zombieManager.getZombieCount()
    if (this.zombiesSpawned >= this.zombiesInWave && aliveZombies === 0) {
      this.completeWave()
    }

    // Update max zombies based on wave
    const maxZombies = Math.min(
      GAME_CONFIG.waves.maxZombiesAlive,
      10 + this.currentWave * 2
    )
    this.zombieManager.setMaxZombies(maxZombies)
  }

  private startNextWave(): void {
    this.currentWave++
    this.waveActive = true
    
    // Calculate zombies for this wave
    this.zombiesInWave = GAME_CONFIG.waves.initialZombies + (this.currentWave - 1) * GAME_CONFIG.waves.zombiesPerWave
    this.zombiesInWave = Math.min(this.zombiesInWave, 50) // Cap
    
    this.zombiesSpawned = 0
    this.spawnTimer = 0.5 // Initial delay
    this.spawnInterval = Math.max(0.5, 1.5 - this.currentWave * 0.05) // Faster spawns later

    // Increase zombie health/damage slightly per wave
    this.applyWaveScaling()

    this.onWaveStart?.(this.currentWave)
  }

  private applyWaveScaling(): void {
    // In a real implementation, you'd modify zombie configs
    // For now, the ZombieManager uses static configs
  }

  private spawnZombie(): void {
    // Pick random spawn point away from player
    const playerPos = this.player.getPosition()
    const validSpawns = this.spawnPoints.filter(sp => 
      sp.distanceTo(new THREE.Vector3(playerPos.x, 0, playerPos.z)) > 15
    )
    
    const spawnPoint = validSpawns.length > 0 
      ? validSpawns[Math.floor(Math.random() * validSpawns.length)]
      : this.spawnPoints[Math.floor(Math.random() * this.spawnPoints.length)]

    // Determine zombie type based on wave
    const type = this.pickZombieType()
    
    // Add some vertical offset for spawn
    const spawnPos = spawnPoint.clone()
    spawnPos.y = 1
    
    this.zombieManager.spawnZombie(type, spawnPos)
    this.zombiesSpawned++
  }

  private pickZombieType(): ZombieType {
    const roll = Math.random()
    const wave = this.currentWave

    if (wave >= 10) {
      // Late game: more tanks and runners
      if (roll < 0.15) return 'tank'
      if (roll < 0.45) return 'runner'
      return 'walker'
    } else if (wave >= 5) {
      // Mid game: balanced
      if (roll < 0.08) return 'tank'
      if (roll < 0.35) return 'runner'
      return 'walker'
    } else {
      // Early game: mostly walkers
      if (roll < 0.02) return 'tank'
      if (roll < 0.2) return 'runner'
      return 'walker'
    }
  }

  private completeWave(): void {
    this.waveActive = false
    this.waveDelayTimer = GAME_CONFIG.waves.waveDelay / 1000
    this.onWaveComplete?.(this.currentWave)
  }

  public onZombieDeath(type: string): void {
    this.zombiesKilled++
    this.onZombieKilled?.(type)
  }

  public getCurrentWave(): number {
    return this.currentWave
  }

  public getWaveProgress(): number {
    if (this.zombiesInWave === 0) return 0
    return this.zombiesKilled / this.zombiesInWave
  }

  public getZombiesRemaining(): number {
    return this.zombiesInWave - this.zombiesKilled
  }

  public getZombiesAlive(): number {
    return this.zombieManager.getZombieCount()
  }

  public isWaveActive(): boolean {
    return this.waveActive
  }

  public getWaveDelayRemaining(): number {
    return Math.max(0, this.waveDelayTimer)
  }

  public reset(): void {
    this.currentWave = 0
    this.zombiesInWave = 0
    this.zombiesSpawned = 0
    this.zombiesKilled = 0
    this.waveActive = false
    this.waveDelayTimer = 0
    this.spawnTimer = 0
    this.zombieManager.clear()
  }

  public destroy(): void {
    this.onWaveStart = null
    this.onWaveComplete = null
    this.onZombieKilled = null
  }
}