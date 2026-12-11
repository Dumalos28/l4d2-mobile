// Zombie Manager - Handles spawning, AI, and updating zombies
import * as THREE from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import { AssetLoader } from '../AssetLoader'
import { AudioSystem } from '../systems/AudioSystem'
import { GAME_CONFIG, type ZombieType, type ZombieEntity, type Vector3Like } from '../types'

interface ZombieData extends ZombieEntity {
  rigidBody: any
  mesh: THREE.Group
  mixer: THREE.AnimationMixer | null
  actions: Map<string, THREE.AnimationAction>
  currentAction: string
  wanderTarget: THREE.Vector3 | null
  wanderTimer: number
  lastAttackTime: number
}

export class ZombieManager {
  private physics: any
  private rapier: typeof RAPIER
  private assetLoader: AssetLoader
  private audioSystem: AudioSystem
  
  private zombies: Map<string, ZombieData> = new Map()
  private spawnTimer: number = 0
  private maxZombies: number = GAME_CONFIG.waves.maxZombiesAlive
  private playerPosition: THREE.Vector3 = new THREE.Vector3()
  
  // Callbacks
  public onPlayerHit: ((damage: number) => void) | null = null
  public onZombieKilled: ((type: string) => void) | null = null
  
  constructor(physics: any, assetLoader: AssetLoader, audioSystem: AudioSystem) {
    this.physics = physics
    this.rapier = physics.getRapier()!
    this.assetLoader = assetLoader
    this.audioSystem = audioSystem
  }
  
  public fixedUpdate(dt: number): void {
    if (!this.physics.isReady()) return
    
    this.zombies.forEach((zombie, id) => {
      this.updateZombiePhysics(zombie, dt)
    })
  }
  
  public update(dt: number): void {
    this.zombies.forEach((zombie, id) => {
      this.updateZombieAI(zombie, dt)
      this.updateZombieAnimation(zombie, dt)
    })
    
    // Clean up dead zombies
    this.cleanupDead()
  }
  
  private updateZombiePhysics(zombie: ZombieData, dt: number): void {
    if (!zombie.rigidBody || zombie.health <= 0) return
    
    const config = GAME_CONFIG.zombies[zombie.zombieType]
    const currentPos = zombie.rigidBody.translation()
    let targetVelocity = new this.rapier.Vector3(0, 0, 0)
    
    switch (zombie.state) {
      case 'chase': {
        const toPlayer = new THREE.Vector3()
          .subVectors(this.playerPosition, new THREE.Vector3(currentPos.x, currentPos.y, currentPos.z))
        const distance = toPlayer.length()
        
        if (distance > config.attackRange) {
          toPlayer.normalize().multiplyScalar(config.speed)
          targetVelocity = new this.rapier.Vector3(toPlayer.x, 0, toPlayer.z)
        }
        break
      }
      case 'wander': {
        if (zombie.wanderTarget) {
          const toTarget = new THREE.Vector3()
            .subVectors(zombie.wanderTarget, new THREE.Vector3(currentPos.x, currentPos.y, currentPos.z))
          const distance = toTarget.length()
          
          if (distance > 1) {
            toTarget.normalize().multiplyScalar(config.speed * 0.5)
            targetVelocity = new this.rapier.Vector3(toTarget.x, 0, toTarget.z)
          } else {
            zombie.wanderTarget = null
            zombie.wanderTimer = 0
          }
        }
        break
      }
    }
    
    // Apply velocity
    const newPos = new this.rapier.Vector3(
      currentPos.x + targetVelocity.x * dt,
      currentPos.y,
      currentPos.z + targetVelocity.z * dt
    )
    
    zombie.rigidBody.setNextKinematicTranslation(newPos)
    
    // Update mesh position
    zombie.mesh.position.set(newPos.x, newPos.y, newPos.z)
    
    // Rotate to face movement
    if (targetVelocity.x !== 0 || targetVelocity.z !== 0) {
      const angle = Math.atan2(targetVelocity.x, targetVelocity.z)
      const currentRot = zombie.mesh.rotation.y
      const targetRot = -angle
      let diff = targetRot - currentRot
      diff = (diff + Math.PI) % (2 * Math.PI) - Math.PI
      zombie.mesh.rotation.y += diff * 0.1
    }
  }
  
  private updateZombieAI(zombie: ZombieData, dt: number): void {
    if (zombie.health <= 0) return
    
    const config = GAME_CONFIG.zombies[zombie.zombieType]
    const pos = new THREE.Vector3(
      zombie.rigidBody!.translation().x,
      zombie.rigidBody!.translation().y,
      zombie.rigidBody!.translation().z
    )
    
    const toPlayer = new THREE.Vector3().subVectors(this.playerPosition, pos)
    const distance = toPlayer.length()
    
    // State machine
    switch (zombie.state) {
      case 'idle':
        zombie.wanderTimer += dt
        if (distance < 30) {
          zombie.state = 'chase'
          this.playSound(zombie, 'zombie_groan')
        } else if (zombie.wanderTimer > 5) {
          zombie.state = 'wander'
          zombie.wanderTimer = 0
          this.pickWanderTarget(zombie)
        }
        break
        
      case 'wander':
        zombie.wanderTimer += dt
        if (distance < 30) {
          zombie.state = 'chase'
          this.playSound(zombie, 'zombie_groan')
        } else if (zombie.wanderTimer > 10 || !zombie.wanderTarget) {
          zombie.state = 'idle'
          zombie.wanderTimer = 0
        }
        break
        
      case 'chase':
        if (distance > 40) {
          zombie.state = 'idle'
        } else if (distance < config.attackRange) {
          zombie.state = 'attack'
          zombie.attackTimer = 0
        }
        break
        
      case 'attack':
        zombie.attackTimer += dt
        if (zombie.attackTimer >= config.attackCooldown) {
          zombie.attackTimer = 0
          this.zombieAttack(zombie)
        }
        if (distance > config.attackRange + 0.5) {
          zombie.state = 'chase'
        }
        break
    }
  }
  
  private updateZombieAnimation(zombie: ZombieData, dt: number): void {
    if (!zombie.mixer) return
    
    const config = GAME_CONFIG.zombies[zombie.zombieType]
    let targetAction = 'idle'
    
    switch (zombie.state) {
      case 'idle':
      case 'wander':
        targetAction = 'idle'
        break
      case 'chase':
        targetAction = 'walk'
        break
      case 'attack':
        targetAction = 'attack'
        break
      case 'dead':
        targetAction = 'death'
        break
    }
    
    if (targetAction !== zombie.currentAction && zombie.actions.has(targetAction)) {
      const prevAction = zombie.actions.get(zombie.currentAction)
      const nextAction = zombie.actions.get(targetAction)!
      
      if (prevAction) {
        prevAction.fadeOut(0.2)
      }
      nextAction.reset().fadeIn(0.2).play()
      zombie.currentAction = targetAction
    }
    
    // Set playback speed based on movement speed
    if (zombie.currentAction === 'walk' || zombie.currentAction === 'run') {
      const action = zombie.actions.get(zombie.currentAction)
      if (action) {
        action.setEffectiveTimeScale(config.speed / 3)
      }
    }
    
    zombie.mixer.update(dt)
  }
  
  private pickWanderTarget(zombie: ZombieData): void {
    const pos = new THREE.Vector3(
      zombie.rigidBody!.translation().x,
      0,
      zombie.rigidBody!.translation().z
    )
    
    const angle = Math.random() * Math.PI * 2
    const distance = 5 + Math.random() * 10
    zombie.wanderTarget = new THREE.Vector3(
      pos.x + Math.sin(angle) * distance,
      0,
      pos.z + Math.cos(angle) * distance
    )
  }
  
  private zombieAttack(zombie: ZombieData): void {
    const config = GAME_CONFIG.zombies[zombie.zombieType]
    const pos = new THREE.Vector3(
      zombie.rigidBody!.translation().x,
      zombie.rigidBody!.translation().y,
      zombie.rigidBody!.translation().z
    )
    
    const toPlayer = new THREE.Vector3().subVectors(this.playerPosition, pos)
    const distance = toPlayer.length()
    
    if (distance <= config.attackRange + 0.5) {
      this.playSound(zombie, 'zombie_attack')
      this.onPlayerHit?.(config.damage)
    }
  }
  
  private playSound(zombie: ZombieData, soundName: string): void {
    const pos = new THREE.Vector3(
      zombie.rigidBody!.translation().x,
      zombie.rigidBody!.translation().y + 1.5,
      zombie.rigidBody!.translation().z
    )
    this.audioSystem.play(soundName, pos, { volume: 0.5 })
  }
  
  public spawnZombie(type: ZombieType, position: THREE.Vector3): string {
    if (this.zombies.size >= this.maxZombies) return ''
    
    const config = GAME_CONFIG.zombies[type]
    const id = `zombie_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    
    // Create physics body
    const rbDesc = this.rapier.RigidBodyDesc.kinematicPositionBased()
      .setTranslation(position.x, position.y + config.scale, position.z)
      .setCcdEnabled(true)
    
    const rigidBody = this.physics.getWorld()!.createRigidBody(rbDesc)
    
    // Create collider
    const colliderDesc = this.rapier.ColliderDesc.capsule(
      (1.7 / 2 - 0.35) * config.scale,
      0.35 * config.scale
    )
      .setCollisionGroups(this.physics.GROUPS.ZOMBIE)
      .setFriction(0.5)
      .setRestitution(0.0)
      .setActiveEvents(this.rapier.ActiveEvents.CONTACT_FORCE_EVENTS)
    
    this.physics.getWorld()!.createCollider(colliderDesc, rigidBody)
    
    // Create mesh (procedural for now)
    const mesh = this.createZombieMesh(type, config)
    mesh.position.copy(position)
    mesh.scale.setScalar(config.scale)
    
    // Animation mixer (placeholder)
    const mixer = new THREE.AnimationMixer(mesh)
    const actions = new Map<string, THREE.AnimationAction>()
    
    // Create placeholder animations
    this.createPlaceholderAnimations(mesh, mixer, actions, type)
    
    const zombie: ZombieData = {
      id,
      position: { x: position.x, y: position.y, z: position.z },
      rotation: { x: 0, y: 0, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      health: config.health,
      maxHealth: config.health,
      type: 'zombie',
      zombieType: type,
      active: true,
      rigidBody,
      mesh,
      mixer,
      actions,
      currentAction: 'idle',
      targetId: null,
      state: 'idle',
      attackTimer: 0,
      path: [],
      pathIndex: 0,
      wanderTarget: null,
      wanderTimer: 0,
      lastAttackTime: 0,
    }
    
    this.zombies.set(id, zombie)
    return id
  }
  
  private createZombieMesh(type: ZombieType, config: any): THREE.Group {
    const group = new THREE.Group()
    
    // Body
    const bodyGeo = new THREE.CapsuleGeometry(0.35 * config.scale, 1.0 * config.scale, 8, 16)
    const bodyMat = new THREE.MeshStandardMaterial({ 
      color: type === 'tank' ? 0x442222 : type === 'runner' ? 0x224422 : 0x332222,
      roughness: 0.8,
      metalness: 0.1,
    })
    const body = new THREE.Mesh(bodyGeo, bodyMat)
    body.position.y = 1.0 * config.scale
    body.castShadow = true
    group.add(body)
    
    // Head
    const headGeo = new THREE.SphereGeometry(0.25 * config.scale, 16, 16)
    const head = new THREE.Mesh(headGeo, bodyMat)
    head.position.y = 1.8 * config.scale
    group.add(head)
    
    // Eyes (glowing)
    const eyeGeo = new THREE.SphereGeometry(0.04 * config.scale, 8, 8)
    const eyeMat = new THREE.MeshBasicMaterial({ 
      color: type === 'tank' ? 0xff0000 : 0xffff00,
      transparent: true,
      opacity: 0.8,
    })
    
    const leftEye = new THREE.Mesh(eyeGeo, eyeMat)
    leftEye.position.set(-0.08 * config.scale, 1.82 * config.scale, 0.22 * config.scale)
    group.add(leftEye)
    
    const rightEye = new THREE.Mesh(eyeGeo, eyeMat)
    rightEye.position.set(0.08 * config.scale, 1.82 * config.scale, 0.22 * config.scale)
    group.add(rightEye)
    
    // Arms
    const armGeo = new THREE.CapsuleGeometry(0.1 * config.scale, 0.7 * config.scale, 4, 8)
    const leftArm = new THREE.Mesh(armGeo, bodyMat)
    leftArm.position.set(-0.45 * config.scale, 1.3 * config.scale, 0)
    leftArm.rotation.z = Math.PI / 4
    group.add(leftArm)
    
    const rightArm = new THREE.Mesh(armGeo, bodyMat)
    rightArm.position.set(0.45 * config.scale, 1.3 * config.scale, 0)
    rightArm.rotation.z = -Math.PI / 4
    group.add(rightArm)
    
    // Tank gets extra bulk
    if (type === 'tank') {
      const shoulderGeo = new THREE.SphereGeometry(0.3 * config.scale, 16, 16)
      const shoulderMat = new THREE.MeshStandardMaterial({ color: 0x553333, roughness: 0.7, metalness: 0.2 })
      
      const leftShoulder = new THREE.Mesh(shoulderGeo, shoulderMat)
      leftShoulder.position.set(-0.5 * config.scale, 1.6 * config.scale, 0)
      leftShoulder.scale.set(1, 0.8, 1)
      group.add(leftShoulder)
      
      const rightShoulder = new THREE.Mesh(shoulderGeo, shoulderMat)
      rightShoulder.position.set(0.5 * config.scale, 1.6 * config.scale, 0)
      rightShoulder.scale.set(1, 0.8, 1)
      group.add(rightShoulder)
    }
    
    return group
  }
  
  private createPlaceholderAnimations(mesh: THREE.Group, mixer: THREE.AnimationMixer, actions: Map<string, THREE.AnimationAction>, _type: ZombieType): void {
    // Create simple placeholder animations
    const tracks: THREE.KeyframeTrack[] = []
    
    // Store placeholder actions
    const createEmptyClip = (name: string, duration: number): THREE.AnimationAction => {
      const clip = new THREE.AnimationClip(name, duration, tracks)
      return mixer.clipAction(clip)
    }
    
    const idleAction = createEmptyClip('idle', 2)
    const walkAction = createEmptyClip('walk', 1)
    const attackAction = createEmptyClip('attack', 0.3)
    const deathAction = createEmptyClip('death', 0.5)
    
    idleAction.setLoop(THREE.LoopRepeat, Infinity).play()
    walkAction.setLoop(THREE.LoopRepeat, Infinity)
    attackAction.setLoop(THREE.LoopOnce, 1)
    deathAction.setLoop(THREE.LoopOnce, 1)
    
    actions.set('idle', idleAction)
    actions.set('walk', walkAction)
    actions.set('attack', attackAction)
    actions.set('death', deathAction)
  }
  
  private cleanupDead(): void {
    const toRemove: string[] = []
    
    this.zombies.forEach((zombie, id) => {
      if (zombie.health <= 0 && zombie.state === 'dead') {
        // Check if death animation finished
        const deathAction = zombie.actions.get('death')
        if (!deathAction || !deathAction.isRunning()) {
          // Start death animation if not already started
          zombie.state = 'dead'
          const idleAction = zombie.actions.get(zombie.currentAction)
          const deathActionNew = zombie.actions.get('death')
          if (idleAction) idleAction.fadeOut(0.2)
          if (deathActionNew) {
            deathActionNew.reset().fadeIn(0.2).play()
            zombie.currentAction = 'death'
            
            // Play death sound
            const pos = new THREE.Vector3(
              zombie.rigidBody!.translation().x,
              zombie.rigidBody!.translation().y + 1.5,
              zombie.rigidBody!.translation().z
            )
            this.audioSystem.play('zombie_death', pos)
          }
          
          // Callback
          this.onZombieKilled?.(zombie.zombieType)
        }
        toRemove.push(id)
      }
    })
    
    toRemove.forEach(id => this.removeZombie(id))
  }
  
  public removeZombie(id: string): void {
    const zombie = this.zombies.get(id)
    if (!zombie) return
    
    // Remove physics
    if (zombie.rigidBody && this.physics.getWorld()) {
      this.physics.getWorld().removeRigidBody(zombie.rigidBody)
    }
    
    // Remove mesh
    zombie.mesh.traverse(obj => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose()
        if (Array.isArray(obj.material)) {
          obj.material.forEach(m => m.dispose())
        } else {
          obj.material.dispose()
        }
      }
    })
    
    this.zombies.delete(id)
  }
  
  public damageZombie(id: string, damage: number, hitPoint: THREE.Vector3, hitNormal: THREE.Vector3): boolean {
    const zombie = this.zombies.get(id)
    if (!zombie || zombie.health <= 0) return false
    
    zombie.health -= damage
    
    // Hit feedback
    this.spawnHitParticles(hitPoint, hitNormal, zombie.zombieType)
    
    // Play hit sound
    this.audioSystem.play('zombie_hit', new THREE.Vector3(
      zombie.rigidBody!.translation().x,
      zombie.rigidBody!.translation().y + 1.5,
      zombie.rigidBody!.translation().z
    ), { volume: 0.4 })
    
    // Make zombie aggressive
    if (zombie.state === 'idle' || zombie.state === 'wander') {
      zombie.state = 'chase'
    }
    
    return zombie.health <= 0
  }
  
  private spawnHitParticles(point: THREE.Vector3, normal: THREE.Vector3, type: ZombieType): void {
    // Blood particles
    const color = type === 'tank' ? '#aa0000' : '#cc0000'
    const particleCount = type === 'tank' ? 20 : 12
    
    for (let i = 0; i < particleCount; i++) {
      const spread = new THREE.Vector3(
        (Math.random() - 0.5) * 0.5,
        Math.random() * 0.5,
        (Math.random() - 0.5) * 0.5
      ).add(normal.clone().multiplyScalar(0.5))
      
      // In a real implementation, this would add to a particle system
      // For now, just log
    }
  }
  
  public setPlayerPosition(position: THREE.Vector3): void {
    this.playerPosition.copy(position)
  }
  
  public setMaxZombies(max: number): void {
    this.maxZombies = max
  }
  
  public getZombieCount(): number {
    return this.zombies.size
  }
  
  public getZombies(): Map<string, ZombieData> {
    return this.zombies
  }
  
  public clear(): void {
    this.zombies.forEach((_, id) => this.removeZombie(id))
    this.zombies.clear()
  }
  
  public destroy(): void {
    this.clear()
  }
}