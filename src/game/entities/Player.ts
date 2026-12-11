// Player Entity
import * as THREE from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import { Input, InputState } from '../Input'
import { AudioSystem } from '../systems/AudioSystem'
import { AssetLoader } from '../AssetLoader'
import { GAME_CONFIG } from '../types'

export class Player {
  private physics: any
  private rapier: typeof RAPIER
  private input: Input
  private audioSystem: AudioSystem
  private assetLoader: AssetLoader
  
  // Physics
  private rigidBody: RAPIER.RigidBody | null = null
  private collider: RAPIER.Collider | null = null
  
  // Camera
  private camera: THREE.PerspectiveCamera
  private cameraYaw: number = 0
  private cameraPitch: number = 0
  
  // Weapon visual
  private weaponMesh: THREE.Group | null = null
  private currentWeaponType: string = 'pistol'
  private weaponBobTime: number = 0
  private weaponBobIntensity: number = 0
  
  // State
  private velocity: THREE.Vector3 = new THREE.Vector3()
  private isGrounded: boolean = false
  private wasGrounded: boolean = false
  private jumpRequested: boolean = false
  private moveSpeed: number = GAME_CONFIG.walkSpeed
  private runSpeed: number = GAME_CONFIG.runSpeed
  
  // Camera shake
  private shakeIntensity: number = 0
  private shakeDecay: number = 0
  private shakeOffset: THREE.Vector3 = new THREE.Vector3()
  
  constructor(
    physics: any,
    input: Input,
    audioSystem: AudioSystem,
    assetLoader: AssetLoader
  ) {
    this.physics = physics
    this.rapier = physics.getRapier()!
    this.input = input
    this.audioSystem = audioSystem
    this.assetLoader = assetLoader
    
    this.camera = new THREE.PerspectiveCamera(
      GAME_CONFIG.fov,
      window.innerWidth / window.innerHeight,
      GAME_CONFIG.nearPlane,
      GAME_CONFIG.farPlane
    )
    
    this.initializePhysics()
    this.createWeaponMesh()
  }
  
  private initializePhysics(): void {
    if (!this.physics.isReady()) {
      this.physics.onReady(() => this.initializePhysics())
      return
    }
    
    // Create rigid body (kinematic for player control)
    const rbDesc = this.rapier.RigidBodyDesc.kinematicPositionBased()
      .setTranslation(0, GAME_CONFIG.playerHeight / 2, 0)
      .setCcdEnabled(true)
    
    this.rigidBody = this.physics.getWorld()!.createRigidBody(rbDesc)
    
    // Create collider (capsule)
    const colliderDesc = this.rapier.ColliderDesc.capsule(
      GAME_CONFIG.playerHeight / 2 - GAME_CONFIG.playerRadius,
      GAME_CONFIG.playerRadius
    )
      .setCollisionGroups(this.physics.GROUPS.PLAYER)
      .setFriction(0.0)
      .setRestitution(0.0)
      .setActiveEvents(this.rapier.ActiveEvents.CONTACT_FORCE_EVENTS)
    
    this.collider = this.physics.getWorld()!.createCollider(colliderDesc, this.rigidBody)
    
    // Position camera at eye height
    this.camera.position.set(0, GAME_CONFIG.playerEyeHeight, 0)
  }
  
  private createWeaponMesh(): void {
    this.weaponMesh = new THREE.Group()
    
    // Pistol
    const pistolGeo = new THREE.BoxGeometry(0.12, 0.15, 0.3)
    const pistolMat = new THREE.MeshStandardMaterial({ 
      color: 0x1a1a1a,
      metalness: 0.8,
      roughness: 0.2,
    })
    const pistol = new THREE.Mesh(pistolGeo, pistolMat)
    pistol.position.set(0.25, -0.25, -0.4)
    pistol.rotation.y = -0.2
    this.weaponMesh.add(pistol)
    
    // Slide
    const slideGeo = new THREE.BoxGeometry(0.1, 0.1, 0.25)
    const slide = new THREE.Mesh(slideGeo, pistolMat)
    slide.position.set(0.25, -0.2, -0.4)
    slide.rotation.y = -0.2
    this.weaponMesh.add(slide)
    
    // Shotgun (hidden initially)
    const shotgunGroup = new THREE.Group()
    const shotgunGeo = new THREE.BoxGeometry(0.1, 0.12, 0.6)
    const shotgun = new THREE.Mesh(shotgunGeo, pistolMat)
    shotgun.position.set(0.3, -0.25, -0.5)
    shotgun.rotation.y = -0.25
    shotgunGroup.add(shotgun)
    
    // Barrel
    const barrelGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.65, 8)
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.9, roughness: 0.1 })
    const barrel = new THREE.Mesh(barrelGeo, barrelMat)
    barrel.rotation.x = Math.PI / 2
    barrel.position.set(0.3, -0.25, -0.8)
    shotgunGroup.add(barrel)
    
    shotgunGroup.visible = false
    this.weaponMesh.add(shotgunGroup)
    
    // Muzzle flash (shared)
    const muzzleGeo = new THREE.PlaneGeometry(0.3, 0.3)
    const muzzleTex = this.assetLoader.getTexture('muzzle_flash')
    const muzzleMat = new THREE.MeshBasicMaterial({
      map: muzzleTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.muzzleFlash = new THREE.Mesh(muzzleGeo, muzzleMat)
    this.muzzleFlash.position.set(0.35, -0.2, -0.8)
    this.muzzleFlash.rotation.y = -0.25
    this.weaponMesh.add(this.muzzleFlash)
  }
  
  private muzzleFlash: THREE.Mesh | null = null
  private muzzleFlashTimer: number = 0
  
  public fixedUpdate(dt: number): void {
    if (!this.rigidBody) return
    
    // Ground check
    this.checkGrounded()
    
    // Handle jumping
    if (this.jumpRequested && this.isGrounded) {
      this.jump()
    }
    this.jumpRequested = false
    
    // Calculate movement
    const input = this.input.getState()
    const moveDir = new THREE.Vector3(input.moveX, 0, -input.moveY).normalize()
    
    // Transform to world space
    const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.cameraYaw)
    const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.cameraYaw)
    
    const worldMove = new THREE.Vector3()
    worldMove.addScaledVector(forward, moveDir.z)
    worldMove.addScaledVector(right, moveDir.x)
    
    // Determine speed
    const speed = input.moveY > 0.5 ? this.runSpeed : this.moveSpeed
    const targetVelocity = worldMove.multiplyScalar(speed)
    
    // Apply velocity (kinematic)
    const currentPos = this.rigidBody.translation()
    const newPos = new this.rapier.Vector3(
      currentPos.x + targetVelocity.x * dt,
      currentPos.y,
      currentPos.z + targetVelocity.z * dt
    )
    
    this.rigidBody.setNextKinematicTranslation(newPos)
    
    // Update camera position
    this.camera.position.set(newPos.x, GAME_CONFIG.playerEyeHeight, newPos.z)
    
    // Update weapon bob
    this.updateWeaponBob(dt, moveDir.length() > 0.1)
  }
  
  private checkGrounded(): void {
    this.wasGrounded = this.isGrounded
    this.isGrounded = false
    
    if (!this.physics.getWorld() || !this.rapier) return
    
    const origin = this.rigidBody!.translation()
    const ray = new this.rapier.Ray(
      new this.rapier.Vector3(origin.x, origin.y, origin.z),
      new this.rapier.Vector3(0, -1, 0)
    )
    
    const hit = this.physics.getWorld()!.castRay(ray, GAME_CONFIG.playerHeight / 2 + 0.1, true)
    this.isGrounded = hit !== null
    
    // Landing sound
    if (this.isGrounded && !this.wasGrounded) {
      this.audioSystem.play('player_land', this.camera.position)
    }
  }
  
  private jump(): void {
    // For kinematic body, we'd need to handle jump differently
    // Using impulse on a dynamic body would be better
    // For now, just play sound
    this.audioSystem.play('player_jump', this.camera.position)
  }
  
  private updateWeaponBob(dt: number, moving: boolean): void {
    if (!this.weaponMesh) return
    
    if (moving) {
      this.weaponBobTime += dt * (this.isGrounded ? 8 : 4)
      this.weaponBobIntensity = Math.min(this.weaponBobIntensity + dt * 3, 1)
    } else {
      this.weaponBobIntensity = Math.max(this.weaponBobIntensity - dt * 3, 0)
    }
    
    const bobX = Math.sin(this.weaponBobTime) * 0.02 * this.weaponBobIntensity
    const bobY = Math.abs(Math.sin(this.weaponBobTime * 2)) * 0.015 * this.weaponBobIntensity
    const bobRot = Math.sin(this.weaponBobTime) * 0.01 * this.weaponBobIntensity
    
    this.weaponMesh.position.x = THREE.MathUtils.lerp(this.weaponMesh.position.x, bobX, 0.1)
    this.weaponMesh.position.y = THREE.MathUtils.lerp(this.weaponMesh.position.y, -0.25 + bobY, 0.1)
    this.weaponMesh.rotation.z = THREE.MathUtils.lerp(this.weaponMesh.rotation.z, bobRot, 0.1)
  }
  
  public update(dt: number): void {
    if (!this.rigidBody) return
    
    // Update camera rotation from input
    const input = this.input.getState()
    this.cameraYaw -= input.lookX
    this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch - input.lookY, -Math.PI / 2 + 0.01, Math.PI / 2 - 0.01)
    
    this.camera.rotation.order = 'YXZ'
    this.camera.rotation.y = this.cameraYaw
    this.camera.rotation.x = this.cameraPitch
    
    // Update weapon mesh rotation to match camera
    if (this.weaponMesh) {
      this.weaponMesh.rotation.y = this.cameraYaw
      this.weaponMesh.rotation.x = this.cameraPitch * 0.3
    }
    
    // Handle shake
    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - this.shakeDecay * dt)
      this.shakeOffset.set(
        (Math.random() - 0.5) * this.shakeIntensity,
        (Math.random() - 0.5) * this.shakeIntensity,
        (Math.random() - 0.5) * this.shakeIntensity
      )
      this.camera.position.add(this.shakeOffset)
    }
    
    // Muzzle flash
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt
      if (this.muzzleFlash) {
        const mat = this.muzzleFlash.material as THREE.MeshBasicMaterial
        mat.opacity = Math.max(0, this.muzzleFlashTimer * 4)
      }
    }
    
    // Handle input actions
    if (this.input.wasKeyPressed('jump')) {
      this.jumpRequested = true
    }
    
    if (this.input.consumeReload()) {
      // Handled by weapon system
    }
  }
  
  public requestJump(): void {
    this.jumpRequested = true
  }
  
  public addCameraShake(intensity: number, decay: number = 10): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity)
    this.shakeDecay = decay
  }
  
  public showMuzzleFlash(): void {
    this.muzzleFlashTimer = 0.15
    if (this.muzzleFlash) {
      const mat = this.muzzleFlash.material as THREE.MeshBasicMaterial
      mat.opacity = 1
      
      // Random rotation for variety
      this.muzzleFlash.rotation.z = Math.random() * Math.PI * 2
      this.muzzleFlash.scale.setScalar(0.8 + Math.random() * 0.4)
    }
  }
  
  public setWeapon(type: string): void {
    this.currentWeaponType = type
    
    if (!this.weaponMesh) return
    
    const pistol = this.weaponMesh.children[0] as THREE.Mesh
    const pistolSlide = this.weaponMesh.children[1] as THREE.Mesh
    const shotgun = this.weaponMesh.children[2] as THREE.Group
    
    if (type === 'pistol') {
      pistol.visible = true
      pistolSlide.visible = true
      shotgun.visible = false
    } else if (type === 'shotgun') {
      pistol.visible = false
      pistolSlide.visible = false
      shotgun.visible = true
    }
  }
  
  public playReloadAnimation(): void {
    if (!this.weaponMesh) return
    
    // Simple reload animation - dip weapon down
    const duration = 0.5
    const startTime = performance.now() / 1000
    
    const animate = () => {
      const elapsed = (performance.now() / 1000) - startTime
      const progress = Math.min(elapsed / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      
      this.weaponMesh!.position.y = -0.25 - eased * 0.3
      this.weaponMesh!.rotation.x = eased * 0.5
      
      if (progress < 1) {
        requestAnimationFrame(animate)
      } else {
        // Reset
        this.weaponMesh!.position.y = -0.25
        this.weaponMesh!.rotation.x = 0
      }
    }
    
    animate()
  }
  
  public getInput(): InputState {
    return this.input.getState()
  }

  public getCamera(): THREE.PerspectiveCamera {
    return this.camera
  }
  
  public getWeaponMesh(): THREE.Group | null {
    return this.weaponMesh
  }
  
  public getCameraPosition(): THREE.Vector3 {
    return this.camera.position.clone()
  }
  
  public getCameraDirection(): THREE.Vector3 {
    const dir = new THREE.Vector3(0, 0, -1)
    dir.applyQuaternion(this.camera.quaternion)
    return dir
  }
  
  public getPosition(): THREE.Vector3 {
    if (!this.rigidBody) return new THREE.Vector3()
    const pos = this.rigidBody.translation()
    return new THREE.Vector3(pos.x, pos.y, pos.z)
  }
  
  public getVelocity(): THREE.Vector3 {
    return this.velocity.clone()
  }
  
  public isOnGround(): boolean {
    return this.isGrounded
  }
  
  public reset(): void {
    if (this.rigidBody) {
      this.rigidBody.setTranslation({ x: 0, y: GAME_CONFIG.playerHeight / 2, z: 0 }, true)
      this.rigidBody.setLinvel({ x: 0, y: 0, z: 0 }, true)
    }
    this.cameraYaw = 0
    this.cameraPitch = 0
    this.camera.position.set(0, GAME_CONFIG.playerEyeHeight, 0)
    this.camera.rotation.set(0, 0, 0)
    this.velocity.set(0, 0, 0)
    this.isGrounded = false
    this.jumpRequested = false
    this.shakeIntensity = 0
    this.setWeapon('pistol')
  }
  
  public destroy(): void {
    if (this.rigidBody && this.physics.getWorld()) {
      this.physics.getWorld().removeRigidBody(this.rigidBody)
    }
    if (this.weaponMesh) {
      this.weaponMesh.traverse(obj => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose()
          if (Array.isArray(obj.material)) {
            obj.material.forEach(m => m.dispose())
          } else {
            obj.material.dispose()
          }
        }
      })
    }
  }
}