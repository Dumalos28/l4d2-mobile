// Physics System using Rapier3D
import * as THREE from 'three'
import {
  World,
  Vector3,
  RigidBodyDesc,
  ColliderDesc,
  Ray,
  Quaternion,
  ActiveEvents,
} from '@dimforge/rapier3d-compat'
import { GAME_CONFIG } from './types'

type RaycastHit = any

export class Physics {
  private world: World | null = null
  private initialized: boolean = false
  private pendingCallbacks: Array<() => void> = []
  
  // Collision groups
  public static readonly GROUPS = {
    PLAYER: 0x1,
    ZOMBIE: 0x2,
    BULLET: 0x4,
    ENVIRONMENT: 0x8,
    PICKUP: 0x10,
  }
  
  async initialize(): Promise<void> {
    if (this.initialized) return
    
    // Create physics world with gravity
    const gravity = new Vector3(0, -9.81, 0)
    this.world = new World(gravity)
    
    // Configure world
    this.world.integrationParameters.dt = GAME_CONFIG.physicsTimestep
    // erp and jointErp may not exist in this version
    this.world.integrationParameters.maxCcdSubsteps = 2
    
    // Create ground
    this.createGround()
    
    this.initialized = true
    
    // Execute pending callbacks
    this.pendingCallbacks.forEach(cb => cb())
    this.pendingCallbacks = []
  }
  
  private createGround(): void {
    if (!this.world) return
    
    // Large ground plane
    const groundCollider = ColliderDesc.cuboid(200, 0.5, 200)
      .setCollisionGroups(Physics.GROUPS.ENVIRONMENT)
      .setFriction(0.8)
      .setRestitution(0.0)
    
    this.world.createCollider(groundCollider)
  }
  
  public addEnvironmentColliders(colliders: Array<{ type: 'cuboid' | 'cylinder' | 'capsule'; position: THREE.Vector3; halfExtents?: THREE.Vector3; radius?: number; height?: number; rotation?: THREE.Quaternion }>): void {
    const init = () => {
      if (!this.world) return
      
      colliders.forEach(col => {
        let colliderDesc: ColliderDesc
        
        switch (col.type) {
          case 'cuboid':
            colliderDesc = ColliderDesc.cuboid(
              col.halfExtents!.x,
              col.halfExtents!.y,
              col.halfExtents!.z
            )
            break
          case 'cylinder':
            colliderDesc = ColliderDesc.cylinder(col.height! / 2, col.radius!)
            break
          case 'capsule':
            colliderDesc = ColliderDesc.capsule(col.height! / 2, col.radius!)
            break
        }
        
        colliderDesc
          .setTranslation(col.position.x, col.position.y, col.position.z)
          .setCollisionGroups(Physics.GROUPS.ENVIRONMENT)
          .setFriction(0.7)
          .setRestitution(0.0)
        
        if (col.rotation) {
          colliderDesc.setRotation(new Quaternion(col.rotation.x, col.rotation.y, col.rotation.z, col.rotation.w))
        }
        
        this.world!.createCollider(colliderDesc)
      })
    }
    
    if (this.initialized) {
      init()
    } else {
      this.pendingCallbacks.push(init)
    }
  }
  
  public step(): void {
    if (!this.world) return
    this.world.step()
  }
  
  public raycast(origin: THREE.Vector3, direction: THREE.Vector3, maxDistance: number, groups: number = 0xFFFFFFFF): RaycastHit | null {
    if (!this.world) return null
    
    const ray = new Ray(
      new Vector3(origin.x, origin.y, origin.z),
      new Vector3(direction.x, direction.y, direction.z)
    )
    
    const hit = this.world.castRay(ray, maxDistance, true, undefined, groups)
    return hit
  }
  
  public raycastClosest(origin: THREE.Vector3, direction: THREE.Vector3, maxDistance: number, groups: number = 0xFFFFFFFF): { hit: boolean; point: THREE.Vector3; normal: THREE.Vector3; distance: number; collider: any | null } {
    const hit = this.raycast(origin, direction, maxDistance, groups)
    if (!hit) return { hit: false, point: new THREE.Vector3(), normal: new THREE.Vector3(), distance: 0, collider: null }
    
    return {
      hit: true,
      point: new THREE.Vector3().addVectors(origin, direction.clone().multiplyScalar(hit.toi)),
      normal: new THREE.Vector3(hit.normal.x, hit.normal.y, hit.normal.z),
      distance: hit.toi,
      collider: hit.collider,
    }
  }
  
  public getWorld(): World | null {
    return this.world
  }
  
  public isReady(): boolean {
    return this.initialized
  }
  
  public onReady(callback: () => void): void {
    if (this.initialized) {
      callback()
    } else {
      this.pendingCallbacks.push(callback)
    }
  }
  
  public destroy(): void {
    if (this.world) {
      this.world.free()
      this.world = null
    }
    this.initialized = false
  }
}

// Singleton instance
let physicsInstance: Physics | null = null

export function getPhysics(): Physics {
  if (!physicsInstance) {
    physicsInstance = new Physics()
  }
  return physicsInstance
}

export async function initPhysics(): Promise<Physics> {
  const physics = getPhysics()
  await physics.initialize()
  return physics
}