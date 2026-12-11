// Environment - Map generation, static meshes, atmosphere
import * as THREE from 'three'
import { Physics } from './Physics'
import { AssetLoader } from './AssetLoader'

export class Environment {
  private scene: THREE.Scene
  private physics: Physics
  private assetLoader: AssetLoader
  private meshes: THREE.Mesh[] = []
  private particleSystems: THREE.Points[] = []

  constructor(scene: THREE.Scene, physics: Physics, assetLoader: AssetLoader) {
    this.scene = scene
    this.physics = physics
    this.assetLoader = assetLoader
    this.createEnvironment()
  }

  private createEnvironment(): void {
    this.createGround()
    this.createWalls()
    this.createProps()
    this.createAtmosphere()
    this.setupPhysicsColliders()
  }

  private createGround(): void {
    const groundGeo = new THREE.PlaneGeometry(400, 400, 50, 50)
    const groundTex = this.assetLoader.getTexture('ground')
    
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.9,
      metalness: 0.05,
      color: 0x333333,
    })

    const ground = new THREE.Mesh(groundGeo, groundMat)
    ground.rotation.x = -Math.PI / 2
    ground.receiveShadow = true
    this.scene.add(ground)
    this.meshes.push(ground)
  }

  private createWalls(): void {
    const wallTex = this.assetLoader.getTexture('wall')
    const wallMat = new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.8,
      metalness: 0.1,
      color: 0x444444,
    })

    // Boundary walls
    const wallHeight = 8
    const wallThickness = 2
    const mapSize = 200

    // North wall
    this.createWall(new THREE.Vector3(0, wallHeight / 2, -mapSize), new THREE.Vector3(mapSize, wallHeight / 2, wallThickness / 2), wallMat)
    // South wall
    this.createWall(new THREE.Vector3(0, wallHeight / 2, mapSize), new THREE.Vector3(mapSize, wallHeight / 2, wallThickness / 2), wallMat)
    // East wall
    this.createWall(new THREE.Vector3(mapSize, wallHeight / 2, 0), new THREE.Vector3(wallThickness / 2, wallHeight / 2, mapSize), wallMat)
    // West wall
    this.createWall(new THREE.Vector3(-mapSize, wallHeight / 2, 0), new THREE.Vector3(wallThickness / 2, wallHeight / 2, mapSize), wallMat)

    // Interior structures
    this.createBuilding(new THREE.Vector3(-40, 0, -30), new THREE.Vector3(20, 15, 15), wallMat)
    this.createBuilding(new THREE.Vector3(50, 0, 20), new THREE.Vector3(15, 12, 25), wallMat)
    this.createBuilding(new THREE.Vector3(-60, 0, 50), new THREE.Vector3(25, 10, 20), wallMat)
    this.createBuilding(new THREE.Vector3(30, 0, -60), new THREE.Vector3(18, 14, 18), wallMat)
    this.createBuilding(new THREE.Vector3(0, 0, 0), new THREE.Vector3(8, 20, 8), wallMat) // Central tower
  }

  private createWall(position: THREE.Vector3, halfExtents: THREE.Vector3, material: THREE.Material): void {
    const geo = new THREE.BoxGeometry(halfExtents.x * 2, halfExtents.y * 2, halfExtents.z * 2)
    const wall = new THREE.Mesh(geo, material)
    wall.position.copy(position)
    wall.castShadow = true
    wall.receiveShadow = true
    this.scene.add(wall)
    this.meshes.push(wall)
  }

  private createBuilding(position: THREE.Vector3, size: THREE.Vector3, material: THREE.Material): void {
    // Main building
    const geo = new THREE.BoxGeometry(size.x, size.y, size.z)
    const building = new THREE.Mesh(geo, material)
    building.position.copy(position)
    building.position.y = size.y / 2
    building.castShadow = true
    building.receiveShadow = true
    this.scene.add(building)
    this.meshes.push(building)

    // Add some variation - windows/doors as darker patches
    this.addBuildingDetails(building, position, size)
  }

  private addBuildingDetails(building: THREE.Mesh, position: THREE.Vector3, size: THREE.Vector3): void {
    const detailMat = new THREE.MeshStandardMaterial({
      color: 0x111111,
      roughness: 0.9,
      metalness: 0.0,
    })

    // Windows on each side
    const windowSize = new THREE.Vector3(1.5, 2, 0.1)
    const windowGeo = new THREE.BoxGeometry(windowSize.x, windowSize.y, windowSize.z)
    
    const sides = [
      { axis: 'z', sign: 1, offset: size.z / 2 + 0.05 },
      { axis: 'z', sign: -1, offset: -size.z / 2 - 0.05 },
      { axis: 'x', sign: 1, offset: size.x / 2 + 0.05 },
      { axis: 'x', sign: -1, offset: -size.x / 2 - 0.05 },
    ]

    sides.forEach(side => {
      const rows = Math.floor(size.y / 3)
      const cols = Math.floor((side.axis === 'z' ? size.x : size.z) / 3)
      
      for (let row = 1; row <= rows; row++) {
        for (let col = 1; col <= cols; col++) {
          if (Math.random() > 0.3) continue // 70% chance for window
          
          const windowMesh = new THREE.Mesh(windowGeo, detailMat)
          
          if (side.axis === 'z') {
            windowMesh.position.set(
              position.x + (col - (cols + 1) / 2) * 3,
              position.y + row * 3 - size.y / 2 + 1.5,
              position.z + side.offset
            )
            if (side.sign === -1) windowMesh.rotation.y = Math.PI
          } else {
            windowMesh.position.set(
              position.x + side.offset,
              position.y + row * 3 - size.y / 2 + 1.5,
              position.z + (col - (cols + 1) / 2) * 3
            )
            if (side.sign === 1) windowMesh.rotation.y = -Math.PI / 2
            else windowMesh.rotation.y = Math.PI / 2
          }
          
          this.scene.add(windowMesh)
          this.meshes.push(windowMesh)
        }
      }
    })
  }

  private createProps(): void {
    // Cars
    this.createCar(new THREE.Vector3(-20, 0, -15), Math.PI / 4)
    this.createCar(new THREE.Vector3(35, 0, 40), -Math.PI / 3)
    this.createCar(new THREE.Vector3(-50, 0, 25), Math.PI / 2)

    // Debris piles
    this.createDebrisPile(new THREE.Vector3(-10, 0, -40))
    this.createDebrisPile(new THREE.Vector3(45, 0, -20))
    this.createDebrisPile(new THREE.Vector3(15, 0, 55))

    // Barrels
    for (let i = 0; i < 15; i++) {
      const angle = Math.random() * Math.PI * 2
      const radius = 20 + Math.random() * 60
      this.createBarrel(new THREE.Vector3(
        Math.sin(angle) * radius,
        0,
        Math.cos(angle) * radius
      ))
    }

    // Fences
    this.createFence(new THREE.Vector3(-30, 0, -50), new THREE.Vector3(-30, 0, 50))
    this.createFence(new THREE.Vector3(30, 0, -50), new THREE.Vector3(30, 0, 50))
  }

  private createCar(position: THREE.Vector3, rotation: number): void {
    const group = new THREE.Group()
    
    // Body
    const bodyGeo = new THREE.BoxGeometry(2, 1, 4)
    const bodyMat = new THREE.MeshStandardMaterial({ 
      color: 0x222222, 
      roughness: 0.7, 
      metalness: 0.3 
    })
    const body = new THREE.Mesh(bodyGeo, bodyMat)
    body.position.y = 0.8
    group.add(body)

    // Cabin
    const cabinGeo = new THREE.BoxGeometry(1.6, 1.2, 2)
    const cabin = new THREE.Mesh(cabinGeo, bodyMat)
    cabin.position.set(0, 1.7, -0.5)
    group.add(cabin)

    // Windows
    const windowMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.1, metalness: 0.9 })
    const windowGeo = new THREE.PlaneGeometry(1.4, 1)
    
    const frontWindow = new THREE.Mesh(windowGeo, windowMat)
    frontWindow.position.set(0, 1.7, 1.5)
    frontWindow.rotation.y = Math.PI
    group.add(frontWindow)

    group.position.copy(position)
    group.rotation.y = rotation
    this.scene.add(group)
    this.meshes.push(...group.children.filter(c => c instanceof THREE.Mesh) as THREE.Mesh[])
  }

  private createDebrisPile(position: THREE.Vector3): void {
    const count = 8 + Math.floor(Math.random() * 8)
    const geo = new THREE.BoxGeometry(1, 1, 1)
    const mat = new THREE.MeshStandardMaterial({ color: 0x332222, roughness: 0.9, metalness: 0.05 })

    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, mat)
      mesh.position.set(
        position.x + (Math.random() - 0.5) * 4,
        Math.random() * 1.5,
        position.z + (Math.random() - 0.5) * 4
      )
      mesh.rotation.set(
        Math.random() * Math.PI,
        Math.random() * Math.PI,
        Math.random() * Math.PI
      )
      mesh.scale.setScalar(0.5 + Math.random() * 1.5)
      mesh.castShadow = true
      this.scene.add(mesh)
      this.meshes.push(mesh)
    }
  }

  private createBarrel(position: THREE.Vector3): void {
    const geo = new THREE.CylinderGeometry(0.4, 0.4, 1, 12)
    const mat = new THREE.MeshStandardMaterial({ 
      color: 0x443322, 
      roughness: 0.6, 
      metalness: 0.4 
    })
    const barrel = new THREE.Mesh(geo, mat)
    barrel.position.set(position.x, 0.5, position.z)
    barrel.rotation.x = Math.random() * 0.3
    barrel.castShadow = true
    this.scene.add(barrel)
    this.meshes.push(barrel)
  }

  private createFence(start: THREE.Vector3, end: THREE.Vector3): void {
    const direction = new THREE.Vector3().subVectors(end, start)
    const length = direction.length()
    direction.normalize()
    
    const postSpacing = 2
    const postCount = Math.floor(length / postSpacing)
    
    const postGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.5, 8)
    const postMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.8, metalness: 0.2 })
    const railGeo = new THREE.CylinderGeometry(0.04, 0.04, postSpacing, 6)
    const railMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.7, metalness: 0.1 })

    for (let i = 0; i <= postCount; i++) {
      const pos = start.clone().add(direction.clone().multiplyScalar(i * postSpacing))
      pos.y = 0.75
      
      const post = new THREE.Mesh(postGeo, postMat)
      post.position.copy(pos)
      post.castShadow = true
      this.scene.add(post)
      this.meshes.push(post)
      
      if (i < postCount) {
        const rail1 = new THREE.Mesh(railGeo, railMat)
        rail1.position.copy(pos).add(direction.clone().multiplyScalar(postSpacing / 2))
        rail1.position.y = 0.5
        rail1.rotation.z = Math.PI / 2
        this.scene.add(rail1)
        this.meshes.push(rail1)
        
        const rail2 = rail1.clone()
        rail2.position.y = 1.0
        this.scene.add(rail2)
        this.meshes.push(rail2)
      }
    }
  }

  private createAtmosphere(): void {
    // Fog particles
    this.createFogParticles()
    
    // Fire particles (for barrels/buildings)
    this.createFireParticles()
  }

  private createFogParticles(): void {
    const count = 500
    const geo = new THREE.BufferGeometry()
    const positions = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const alphas = new Float32Array(count)

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 400
      positions[i * 3 + 1] = Math.random() * 10
      positions[i * 3 + 2] = (Math.random() - 0.5) * 400
      sizes[i] = 0.5 + Math.random() * 2
      alphas[i] = Math.random() * 0.3
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1))
    geo.setAttribute('alpha', new THREE.BufferAttribute(alphas, 1))

    const mat = new THREE.PointsMaterial({
      color: 0x445566,
      size: 1,
      transparent: true,
      opacity: 0.3,
      vertexColors: false,
      sizeAttenuation: true,
    })

    const particles = new THREE.Points(geo, mat)
    this.scene.add(particles)
    this.particleSystems.push(particles)
    this.fogParticles = { geometry: geo, material: mat, time: 0 }
  }

  private fogParticles: { geometry: THREE.BufferGeometry; material: THREE.PointsMaterial; time: number } | null = null

  private createFireParticles(): void {
    // Fire at specific locations
    const firePositions = [
      new THREE.Vector3(-10, 1.5, -40),
      new THREE.Vector3(45, 1.5, -20),
      new THREE.Vector3(15, 1.5, 55),
    ]

    firePositions.forEach(pos => {
      const count = 50
      const geo = new THREE.BufferGeometry()
      const positions = new Float32Array(count * 3)
      const sizes = new Float32Array(count)
      const lifetimes = new Float32Array(count)

      for (let i = 0; i < count; i++) {
        positions[i * 3] = pos.x
        positions[i * 3 + 1] = pos.y
        positions[i * 3 + 2] = pos.z
        sizes[i] = 0.3 + Math.random() * 0.5
        lifetimes[i] = Math.random()
      }

      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1))
      geo.setAttribute('lifetime', new THREE.BufferAttribute(lifetimes, 1))

      const mat = new THREE.PointsMaterial({
        color: 0xff3300,
        size: 0.5,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
      })

      const particles = new THREE.Points(geo, mat)
      this.scene.add(particles)
      this.particleSystems.push(particles)
      this.fireParticleSystems.push({ geometry: geo, material: mat, basePosition: pos, time: 0 })
    })
  }

  private fireParticleSystems: Array<{ geometry: THREE.BufferGeometry; material: THREE.PointsMaterial; basePosition: THREE.Vector3; time: number }> = []

  private setupPhysicsColliders(): void {
    const colliders: Array<{ type: 'cuboid' | 'cylinder' | 'capsule'; position: THREE.Vector3; halfExtents?: THREE.Vector3; radius?: number; height?: number }> = []

    // Boundary walls
    const wallHeight = 8
    const wallThickness = 2
    const mapSize = 200

    colliders.push(
      { type: 'cuboid', position: new THREE.Vector3(0, wallHeight / 2, -mapSize), halfExtents: new THREE.Vector3(mapSize, wallHeight / 2, wallThickness / 2) },
      { type: 'cuboid', position: new THREE.Vector3(0, wallHeight / 2, mapSize), halfExtents: new THREE.Vector3(mapSize, wallHeight / 2, wallThickness / 2) },
      { type: 'cuboid', position: new THREE.Vector3(mapSize, wallHeight / 2, 0), halfExtents: new THREE.Vector3(wallThickness / 2, wallHeight / 2, mapSize) },
      { type: 'cuboid', position: new THREE.Vector3(-mapSize, wallHeight / 2, 0), halfExtents: new THREE.Vector3(wallThickness / 2, wallHeight / 2, mapSize) }
    )

    // Buildings
    colliders.push(
      { type: 'cuboid', position: new THREE.Vector3(-40, 7.5, -30), halfExtents: new THREE.Vector3(20, 7.5, 15) },
      { type: 'cuboid', position: new THREE.Vector3(50, 6, 20), halfExtents: new THREE.Vector3(15, 6, 25) },
      { type: 'cuboid', position: new THREE.Vector3(-60, 5, 50), halfExtents: new THREE.Vector3(25, 5, 20) },
      { type: 'cuboid', position: new THREE.Vector3(30, 7, -60), halfExtents: new THREE.Vector3(18, 7, 18) },
      { type: 'cuboid', position: new THREE.Vector3(0, 10, 0), halfExtents: new THREE.Vector3(8, 10, 8) }
    )

    // Cars
    colliders.push(
      { type: 'cuboid', position: new THREE.Vector3(-20, 1, -15), halfExtents: new THREE.Vector3(1, 1, 2) },
      { type: 'cuboid', position: new THREE.Vector3(35, 1, 40), halfExtents: new THREE.Vector3(1, 1, 2) },
      { type: 'cuboid', position: new THREE.Vector3(-50, 1, 25), halfExtents: new THREE.Vector3(1, 1, 2) }
    )

    this.physics.addEnvironmentColliders(colliders)
  }

  public update(dt: number, cameraPosition: THREE.Vector3): void {
    // Animate fog particles
    if (this.fogParticles) {
      this.fogParticles.time += dt
      const positions = this.fogParticles.geometry.attributes.position.array as Float32Array
      const count = positions.length / 3
      
      for (let i = 0; i < count; i++) {
        // Slow drift
        positions[i * 3] += Math.sin(this.fogParticles.time + i) * 0.01
        positions[i * 3 + 2] += Math.cos(this.fogParticles.time + i) * 0.01
        
        // Wrap around
        if (positions[i * 3] > 200) positions[i * 3] = -200
        if (positions[i * 3] < -200) positions[i * 3] = 200
        if (positions[i * 3 + 2] > 200) positions[i * 3 + 2] = -200
        if (positions[i * 3 + 2] < -200) positions[i * 3 + 2] = 200
      }
      this.fogParticles.geometry.attributes.position.needsUpdate = true
    }

    // Animate fire particles
    this.fireParticleSystems.forEach(system => {
      system.time += dt
      const positions = system.geometry.attributes.position.array as Float32Array
      const lifetimes = system.geometry.attributes.lifetime.array as Float32Array
      const sizes = system.geometry.attributes.size.array as Float32Array
      const count = positions.length / 3

      for (let i = 0; i < count; i++) {
        lifetimes[i] += dt * (0.5 + Math.random() * 0.5)
        
        if (lifetimes[i] >= 1) {
          // Reset particle
          lifetimes[i] = 0
          positions[i * 3] = system.basePosition.x + (Math.random() - 0.5) * 0.5
          positions[i * 3 + 1] = system.basePosition.y
          positions[i * 3 + 2] = system.basePosition.z + (Math.random() - 0.5) * 0.5
          sizes[i] = 0.3 + Math.random() * 0.5
        } else {
          // Rise and flicker
          positions[i * 3 + 1] += dt * (1 + Math.random())
          positions[i * 3] += (Math.random() - 0.5) * dt * 0.5
          positions[i * 3 + 2] += (Math.random() - 0.5) * dt * 0.5
          sizes[i] = (0.3 + Math.random() * 0.5) * (1 - lifetimes[i])
        }
      }
      system.geometry.attributes.position.needsUpdate = true
      system.geometry.attributes.lifetime.needsUpdate = true
      system.geometry.attributes.size.needsUpdate = true
    })
  }

  public destroy(): void {
    this.meshes.forEach(mesh => {
      mesh.geometry.dispose()
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach(m => m.dispose())
      } else {
        mesh.material.dispose()
      }
    })
    this.meshes = []

    this.particleSystems.forEach(ps => {
      ps.geometry.dispose()
      if (Array.isArray(ps.material)) {
        ps.material.forEach(m => m.dispose())
      } else {
        ps.material.dispose()
      }
    })
    this.particleSystems = []
  }
}