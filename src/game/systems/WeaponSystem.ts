// Weapon System - Handles shooting, reloading, weapon switching
import * as THREE from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import { Player } from '../entities/Player'
import { ZombieManager } from '../entities/ZombieManager'
import { AudioSystem } from './AudioSystem'
import { AssetLoader } from '../AssetLoader'
import { GAME_CONFIG, type WeaponType, type WeaponConfig } from '../types'

export class WeaponSystem {
  private player: Player
  private zombieManager: ZombieManager
  private audioSystem: AudioSystem
  private assetLoader: AssetLoader
  private physics: any
  private rapier: typeof RAPIER

  private currentWeapon: WeaponType = 'pistol'
  private ammo: number = GAME_CONFIG.weapons.pistol.maxAmmo
  private reserveAmmo: number = GAME_CONFIG.weapons.pistol.reserveAmmo
  private lastFireTime: number = 0
  private isReloading: boolean = false
  private reloadTimer: number = 0
  private reloadDuration: number = GAME_CONFIG.weapons.pistol.reloadTime

  // Callbacks
  public onHit: ((hit: { position: THREE.Vector3; entityId: string | null; damage: number; zombieType?: string }) => void) | null = null

  // Recoil
  private recoilPitch: number = 0
  private recoilYaw: number = 0
  private recoilRecovery: number = 15

  constructor(
    player: Player,
    zombieManager: ZombieManager,
    audioSystem: AudioSystem,
    assetLoader: AssetLoader
  ) {
    this.player = player
    this.zombieManager = zombieManager
    this.audioSystem = audioSystem
    this.assetLoader = assetLoader
    this.physics = player['physics']
    this.rapier = this.physics.getRapier()
  }

  public update(dt: number): void {
    const inputState = this.player.getInput()
    
    // Handle reloading
    if (this.isReloading) {
      this.reloadTimer -= dt
      if (this.reloadTimer <= 0) {
        this.finishReload()
      }
      return
    }

    // Handle fire input
    if (inputState.fire && this.canFire()) {
      this.fire()
    }

    // Handle reload input
    if (inputState.reload && this.canReload()) {
      this.startReload()
    }

    // Handle weapon switch
    const weaponSwitch = inputState.weaponSwitch
    if (weaponSwitch !== null) {
      this.switchWeapon(weaponSwitch === 1 ? 'pistol' : 'shotgun')
    }

    // Recoil recovery
    if (this.recoilPitch !== 0 || this.recoilYaw !== 0) {
      this.recoilPitch = THREE.MathUtils.lerp(this.recoilPitch, 0, dt * this.recoilRecovery)
      this.recoilYaw = THREE.MathUtils.lerp(this.recoilYaw, 0, dt * this.recoilRecovery)
      
      if (Math.abs(this.recoilPitch) < 0.001) this.recoilPitch = 0
      if (Math.abs(this.recoilYaw) < 0.001) this.recoilYaw = 0
    }
  }

  private canFire(): boolean {
    const config = this.getCurrentConfig()
    const now = performance.now() / 1000
    return !this.isReloading && this.ammo > 0 && (now - this.lastFireTime) >= config.fireRate
  }

  private canReload(): boolean {
    const config = this.getCurrentConfig()
    return !this.isReloading && this.ammo < config.maxAmmo && this.reserveAmmo > 0
  }

  private fire(): void {
    const config = this.getCurrentConfig()
    this.lastFireTime = performance.now() / 1000
    this.ammo--

    // Apply recoil
    this.recoilPitch += config.recoil.pitch * (Math.PI / 180) * (0.8 + Math.random() * 0.4)
    this.recoilYaw += (Math.random() - 0.5) * config.recoil.yaw * (Math.PI / 180)

    // Camera shake
    this.player.addCameraShake(config.recoil.pitch * 0.02, 20)

    // Muzzle flash
    this.player.showMuzzleFlash()

    // Play sound
    const soundName = this.currentWeapon === 'pistol' ? 'pistol_shot' : 'shotgun_shot'
    this.audioSystem.play(soundName, this.player.getCameraPosition())

    // Raycast for hits
    if (this.currentWeapon === 'shotgun') {
      this.fireShotgun(config)
    } else {
      this.fireBullet(config)
    }

    // Auto-reload when empty
    if (this.ammo === 0 && this.reserveAmmo > 0) {
      this.startReload()
    }
  }

  private fireBullet(config: WeaponConfig): void {
    const camera = this.player.getCamera()
    const direction = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion)
    
    // Apply spread
    const spread = config.spread
    direction.x += (Math.random() - 0.5) * spread
    direction.y += (Math.random() - 0.5) * spread
    direction.z += (Math.random() - 0.5) * spread
    direction.normalize()

    // Apply recoil to direction
    const recoilQuat = new THREE.Quaternion()
    recoilQuat.setFromEuler(new THREE.Euler(this.recoilPitch, this.recoilYaw, 0))
    direction.applyQuaternion(recoilQuat)

    const origin = this.player.getCameraPosition()
    this.raycastBullet(origin, direction, config.range, config.damage)
  }

  private fireShotgun(config: WeaponConfig): void {
    const camera = this.player.getCamera()
    const baseDirection = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion)
    const origin = this.player.getCameraPosition()

    for (let i = 0; i < (config.pellets || 8); i++) {
      const direction = baseDirection.clone()
      const spread = config.spread
      
      direction.x += (Math.random() - 0.5) * spread
      direction.y += (Math.random() - 0.5) * spread
      direction.z += (Math.random() - 0.5) * spread
      direction.normalize()

      // Apply recoil
      const recoilQuat = new THREE.Quaternion()
      recoilQuat.setFromEuler(new THREE.Euler(this.recoilPitch, this.recoilYaw, 0))
      direction.applyQuaternion(recoilQuat)

      this.raycastBullet(origin, direction, config.range, config.damage)
    }
  }

  private raycastBullet(origin: THREE.Vector3, direction: THREE.Vector3, range: number, damage: number): void {
    if (!this.physics.isReady()) return

    const result = this.physics.raycastClosest(origin, direction, range, this.physics.GROUPS.ZOMBIE | this.physics.GROUPS.ENVIRONMENT)
    
    if (result.hit) {
      // Spawn hit effect
      this.spawnHitEffect(result.point, result.normal, result.collider)
      
      // Check if hit zombie
      if (result.collider) {
        const zombieId = this.getZombieIdFromCollider(result.collider)
        if (zombieId) {
          const killed = this.zombieManager.damageZombie(zombieId, damage, result.point, result.normal)
          this.onHit?.({
            position: result.point,
            entityId: zombieId,
            damage,
            zombieType: killed ? 'dead' : 'hit',
          })
        }
      }
    }
  }

  private getZombieIdFromCollider(collider: any): string | null {
    // In a real implementation, you'd store the zombie ID in the collider's userData
    // For now, we'll need to find it through the zombie manager
    return null
  }

  private spawnHitEffect(point: THREE.Vector3, normal: THREE.Vector3, collider: any): void {
    // Hit particle effect would go here
    // For now, just log
  }

  private startReload(): void {
    const config = this.getCurrentConfig()
    this.isReloading = true
    this.reloadDuration = config.reloadTime
    this.reloadTimer = this.reloadDuration

    // Play reload sound
    const soundName = this.currentWeapon === 'pistol' ? 'reload_pistol' : 'reload_shotgun'
    this.audioSystem.play(soundName, this.player.getCameraPosition())

    // Play reload animation
    this.player.playReloadAnimation()
  }

  private finishReload(): void {
    const config = this.getCurrentConfig()
    const needed = config.maxAmmo - this.ammo
    const available = Math.min(needed, this.reserveAmmo)
    
    this.ammo += available
    this.reserveAmmo -= available
    this.isReloading = false
  }

  private switchWeapon(weapon: WeaponType): void {
    if (weapon === this.currentWeapon) return
    
    this.currentWeapon = weapon
    this.player.setWeapon(weapon)
    
    // Update ammo counts for new weapon
    const config = this.getCurrentConfig()
    // In a real game, you'd store ammo per weapon
    
    this.audioSystem.play('ui_select')
  }

  public requestReload(): void {
    if (this.canReload()) {
      this.startReload()
    }
  }

  public requestWeaponSwitch(weapon: WeaponType): void {
    this.switchWeapon(weapon)
  }

  public getCurrentConfig(): WeaponConfig {
    return GAME_CONFIG.weapons[this.currentWeapon]
  }

  public getCurrentWeapon(): WeaponType {
    return this.currentWeapon
  }

  public getAmmo(): number {
    return this.ammo
  }

  public getReserveAmmo(): number {
    return this.reserveAmmo
  }

  public getMaxAmmo(): number {
    return this.getCurrentConfig().maxAmmo
  }

  public isReloadingWeapon(): boolean {
    return this.isReloading
  }

  public getReloadProgress(): number {
    if (!this.isReloading) return 1
    return 1 - (this.reloadTimer / this.reloadDuration)
  }

  public getRecoil(): { pitch: number; yaw: number } {
    return { pitch: this.recoilPitch, yaw: this.recoilYaw }
  }

  public reset(): void {
    this.currentWeapon = 'pistol'
    this.ammo = GAME_CONFIG.weapons.pistol.maxAmmo
    this.reserveAmmo = GAME_CONFIG.weapons.pistol.reserveAmmo
    this.lastFireTime = 0
    this.isReloading = false
    this.reloadTimer = 0
    this.recoilPitch = 0
    this.recoilYaw = 0
    this.player.setWeapon('pistol')
  }

  public addAmmo(weapon: WeaponType, amount: number): void {
    const config = GAME_CONFIG.weapons[weapon]
    if (weapon === this.currentWeapon) {
      this.reserveAmmo = Math.min(this.reserveAmmo + amount, config.reserveAmmo)
    } else {
      // Store per-weapon reserve ammo in a real implementation
    }
  }

  public destroy(): void {
    this.onHit = null
  }
}