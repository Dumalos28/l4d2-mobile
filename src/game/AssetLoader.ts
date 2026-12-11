// Asset Loader - Handles loading models, textures, sounds
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { AudioListener } from 'three'

export interface ModelAsset {
  scene: THREE.Group
  animations: THREE.AnimationClip[]
  mixer: THREE.AnimationMixer | null
}

export interface TextureAsset {
  texture: THREE.Texture
}

export interface AudioAsset {
  buffer: AudioBuffer
}

export class AssetLoader {
  private gltfLoader: GLTFLoader
  private dracoLoader: DRACOLoader
  private textureLoader: THREE.TextureLoader
  private audioListener: AudioListener
  
  private models: Map<string, ModelAsset> = new Map()
  private textures: Map<string, TextureAsset> = new Map()
  private audio: Map<string, AudioAsset> = new Map()
  
  constructor() {
    this.gltfLoader = new GLTFLoader()
    this.dracoLoader = new DRACOLoader()
    this.dracoLoader.setDecoderPath('https://www.gstatic.com/draco/v1/decoders/')
    this.gltfLoader.setDRACOLoader(this.dracoLoader)
    
    this.textureLoader = new THREE.TextureLoader()
    this.audioListener = new AudioListener()
  }
  
  public getAudioListener(): AudioListener {
    return this.audioListener
  }
  
  public async loadAll(): Promise<void> {
    // Load in parallel
    await Promise.all([
      this.loadModels(),
      this.loadTextures(),
      this.loadAudio(),
      this.generateProceduralAssets(),
    ])
  }
  
  private async loadModels(): Promise<void> {
    // For now, we'll use procedural models
    // In production, load from CDN:
    // await this.loadModel('player', '/models/player.glb')
    // await this.loadModel('zombie_walker', '/models/zombie_walker.glb')
    // await this.loadModel('zombie_runner', '/models/zombie_runner.glb')
    // await this.loadModel('zombie_tank', '/models/zombie_tank.glb')
    // await this.loadModel('pistol', '/models/pistol.glb')
    // await this.loadModel('shotgun', '/models/shotgun.glb')
    // await this.loadModel('environment', '/models/environment.glb')
  }
  
  public async loadModel(name: string, url: string): Promise<ModelAsset> {
    const gltf = await this.gltfLoader.loadAsync(url)
    
    const model: ModelAsset = {
      scene: gltf.scene,
      animations: gltf.animations || [],
      mixer: null,
    }
    
    if (model.animations.length > 0) {
      model.mixer = new THREE.AnimationMixer(model.scene)
    }
    
    this.models.set(name, model)
    return model
  }
  
  public getModel(name: string): ModelAsset | undefined {
    return this.models.get(name)
  }
  
  private async loadTextures(): Promise<void> {
    // Generate procedural textures for now
    this.generateProceduralTextures()
  }
  
  private generateProceduralTextures(): void {
    // Ground texture
    const groundTexture = this.createGroundTexture()
    groundTexture.wrapS = THREE.RepeatWrapping
    groundTexture.wrapT = THREE.RepeatWrapping
    groundTexture.repeat.set(50, 50)
    groundTexture.colorSpace = THREE.SRGBColorSpace
    this.textures.set('ground', { texture: groundTexture })
    
    // Wall texture
    const wallTexture = this.createWallTexture()
    wallTexture.wrapS = THREE.RepeatWrapping
    wallTexture.wrapT = THREE.RepeatWrapping
    wallTexture.repeat.set(4, 4)
    wallTexture.colorSpace = THREE.SRGBColorSpace
    this.textures.set('wall', { texture: wallTexture })
    
    // Muzzle flash texture
    const muzzleTexture = this.createMuzzleFlashTexture()
    this.textures.set('muzzle_flash', { texture: muzzleTexture })
    
    // Particle textures
    this.textures.set('particle_smoke', { texture: this.createParticleTexture('#333333') })
    this.textures.set('particle_blood', { texture: this.createParticleTexture('#880000') })
    this.textures.set('particle_spark', { texture: this.createParticleTexture('#ffaa00') })
  }
  
  private createGroundTexture(): THREE.Texture {
    const size = 256
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')!
    
    // Base color
    ctx.fillStyle = '#1a1a1a'
    ctx.fillRect(0, 0, size, size)
    
    // Noise
    for (let i = 0; i < 5000; i++) {
      const x = Math.random() * size
      const y = Math.random() * size
      const r = Math.random() * 20
      ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.02})`
      ctx.fillRect(x, y, r, r)
    }
    
    // Cracks
    ctx.strokeStyle = '#0d0d0d'
    ctx.lineWidth = 1
    for (let i = 0; i < 20; i++) {
      ctx.beginPath()
      ctx.moveTo(Math.random() * size, Math.random() * size)
      for (let j = 0; j < 5; j++) {
        ctx.lineTo(Math.random() * size, Math.random() * size)
      }
      ctx.stroke()
    }
    
    const texture = new THREE.CanvasTexture(canvas)
    texture.needsUpdate = true
    return texture
  }
  
  private createWallTexture(): THREE.Texture {
    const size = 256
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')!
    
    // Base
    ctx.fillStyle = '#2a2a2a'
    ctx.fillRect(0, 0, size, size)
    
    // Bricks
    ctx.fillStyle = '#222222'
    const brickW = 64, brickH = 24
    for (let y = 0; y < size; y += brickH) {
      const offset = (y / brickH) % 2 === 0 ? 0 : brickW / 2
      for (let x = -brickW; x < size; x += brickW) {
        ctx.fillRect(x + offset, y, brickW - 2, brickH - 2)
      }
    }
    
    // Highlights
    ctx.fillStyle = '#333333'
    for (let y = 0; y < size; y += brickH) {
      const offset = (y / brickH) % 2 === 0 ? 0 : brickW / 2
      for (let x = -brickW; x < size; x += brickW) {
        ctx.fillRect(x + offset, y, brickW - 2, 2)
        ctx.fillRect(x + offset, y, 2, brickH - 2)
      }
    }
    
    const texture = new THREE.CanvasTexture(canvas)
    texture.needsUpdate = true
    return texture
  }
  
  private createMuzzleFlashTexture(): THREE.Texture {
    const size = 128
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')!
    
    const gradient = ctx.createRadialGradient(size/2, size/2, 0, size/2, size/2, size/2)
    gradient.addColorStop(0, 'rgba(255,255,200,1)')
    gradient.addColorStop(0.3, 'rgba(255,200,50,0.8)')
    gradient.addColorStop(0.6, 'rgba(255,100,0,0.4)')
    gradient.addColorStop(1, 'rgba(255,50,0,0)')
    
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, size, size)
    
    const texture = new THREE.CanvasTexture(canvas)
    texture.needsUpdate = true
    return texture
  }
  
  private createParticleTexture(color: string): THREE.Texture {
    const size = 64
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')!
    
    const gradient = ctx.createRadialGradient(size/2, size/2, 0, size/2, size/2, size/2)
    gradient.addColorStop(0, color.replace(')', ',1)').replace('rgb', 'rgba'))
    gradient.addColorStop(1, color.replace(')', ',0)').replace('rgb', 'rgba'))
    
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, size, size)
    
    const texture = new THREE.CanvasTexture(canvas)
    texture.needsUpdate = true
    return texture
  }
  
  public getTexture(name: string): THREE.Texture | undefined {
    return this.textures.get(name)?.texture
  }
  
  private async loadAudio(): Promise<void> {
    // Generate procedural audio
    this.generateProceduralAudio()
  }
  
  private generateProceduralAudio(): void {
    const ctx = new AudioContext()
    const sampleRate = ctx.sampleRate
    
    // Pistol shot
    this.audio.set('pistol_shot', { buffer: this.generateTone(ctx, 200, 0.1, 'square', 0.5) })
    
    // Shotgun shot
    this.audio.set('shotgun_shot', { buffer: this.generateNoise(ctx, 0.15, 0.6) })
    
    // Reload
    this.audio.set('reload_pistol', { buffer: this.generateClick(ctx, 0.05, 3) })
    this.audio.set('reload_shotgun', { buffer: this.generateClick(ctx, 0.08, 6) })
    
    // Zombie sounds
    this.audio.set('zombie_groan', { buffer: this.generateGroan(ctx) })
    this.audio.set('zombie_attack', { buffer: this.generateSwipe(ctx) })
    this.audio.set('zombie_death', { buffer: this.generateDeath(ctx) })
    
    // Player
    this.audio.set('player_hurt', { buffer: this.generateHurt(ctx) })
    this.audio.set('player_death', { buffer: this.generateDeath(ctx, 0.5) })
    
    // UI
    this.audio.set('ui_select', { buffer: this.generateUISound(ctx, 800, 0.05) })
    this.audio.set('ui_back', { buffer: this.generateUISound(ctx, 400, 0.05) })
    this.audio.set('wave_start', { buffer: this.generateWaveSound(ctx) })
    
    ctx.close()
  }
  
  private generateTone(ctx: AudioContext, freq: number, duration: number, type: OscillatorType, volume: number): AudioBuffer {
    const length = ctx.sampleRate * duration
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    
    for (let i = 0; i < length; i++) {
      const t = i / ctx.sampleRate
      const envelope = Math.exp(-t * 20)
      let sample = 0
      
      switch (type) {
        case 'sine': sample = Math.sin(2 * Math.PI * freq * t); break
        case 'square': sample = Math.sin(2 * Math.PI * freq * t) > 0 ? 1 : -1; break
        case 'triangle': sample = 2 * Math.abs(2 * (t * freq - Math.floor(t * freq + 0.5))) - 1; break
      }
      
      data[i] = sample * envelope * volume
    }
    
    return buffer
  }
  
  private generateNoise(ctx: AudioContext, duration: number, volume: number): AudioBuffer {
    const length = ctx.sampleRate * duration
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    
    for (let i = 0; i < length; i++) {
      const envelope = Math.exp(-i / ctx.sampleRate * 30)
      data[i] = (Math.random() * 2 - 1) * envelope * volume
    }
    
    return buffer
  }
  
  private generateClick(ctx: AudioContext, duration: number, count: number): AudioBuffer {
    const totalDuration = duration * count * 1.5
    const length = ctx.sampleRate * totalDuration
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    
    for (let i = 0; i < length; i++) {
      const t = i / ctx.sampleRate
      const clickIndex = Math.floor(t / (duration * 1.5))
      const clickT = t % (duration * 1.5)
      
      if (clickIndex < count && clickT < duration) {
        const envelope = Math.exp(-clickT * 50)
        data[i] = Math.sin(2 * Math.PI * 1500 * clickT) * envelope * 0.3
      }
    }
    
    return buffer
  }
  
  private generateGroan(ctx: AudioContext): AudioBuffer {
    const duration = 1.5
    const length = ctx.sampleRate * duration
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    
    for (let i = 0; i < length; i++) {
      const t = i / ctx.sampleRate
      const envelope = Math.exp(-t * 2) * (1 - Math.exp(-t * 10))
      const freq = 100 + Math.sin(t * 3) * 30 + Math.sin(t * 7) * 10
      data[i] = Math.sin(2 * Math.PI * freq * t) * envelope * 0.4
    }
    
    return buffer
  }
  
  private generateSwipe(ctx: AudioContext): AudioBuffer {
    const duration = 0.3
    const length = ctx.sampleRate * duration
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    
    for (let i = 0; i < length; i++) {
      const t = i / ctx.sampleRate
      const envelope = Math.exp(-t * 15)
      const noise = (Math.random() * 2 - 1) * 0.7
      const tone = Math.sin(2 * Math.PI * (400 - t * 300) * t) * 0.3
      data[i] = (noise + tone) * envelope * 0.5
    }
    
    return buffer
  }
  
  private generateDeath(ctx: AudioContext, pitch: number = 1): AudioBuffer {
    const duration = 1.0
    const length = ctx.sampleRate * duration
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    
    for (let i = 0; i < length; i++) {
      const t = i / ctx.sampleRate
      const envelope = Math.exp(-t * 3)
      const freq = 150 * pitch * Math.pow(2, -t * 2)
      data[i] = Math.sin(2 * Math.PI * freq * t) * envelope * 0.5
    }
    
    return buffer
  }
  
  private generateHurt(ctx: AudioContext): AudioBuffer {
    const duration = 0.4
    const length = ctx.sampleRate * duration
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    
    for (let i = 0; i < length; i++) {
      const t = i / ctx.sampleRate
      const envelope = Math.exp(-t * 12)
      const noise = (Math.random() * 2 - 1) * 0.5
      const tone = Math.sin(2 * Math.PI * 200 * t) * 0.5
      data[i] = (noise + tone) * envelope * 0.6
    }
    
    return buffer
  }
  
  private generateUISound(ctx: AudioContext, freq: number, duration: number): AudioBuffer {
    const length = ctx.sampleRate * duration
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    
    for (let i = 0; i < length; i++) {
      const t = i / ctx.sampleRate
      const envelope = Math.exp(-t * 20)
      data[i] = Math.sin(2 * Math.PI * freq * t) * envelope * 0.3
    }
    
    return buffer
  }
  
  private generateWaveSound(ctx: AudioContext): AudioBuffer {
    const duration = 1.0
    const length = ctx.sampleRate * duration
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    
    const notes = [220, 293.66, 369.99, 440] // A3, D4, F#4, A4
    
    for (let i = 0; i < length; i++) {
      const t = i / ctx.sampleRate
      const envelope = Math.exp(-t * 2)
      let sample = 0
      
      notes.forEach((note, idx) => {
        const delay = idx * 0.15
        if (t > delay) {
          sample += Math.sin(2 * Math.PI * note * (t - delay)) * Math.exp(-(t - delay) * 6)
        }
      })
      
      data[i] = sample * envelope * 0.2
    }
    
    return buffer
  }
  
  public getAudio(name: string): AudioBuffer | undefined {
    return this.audio.get(name)?.buffer
  }
  
  private async generateProceduralAssets(): Promise<void> {
    // Already done in loadTextures and loadAudio
  }
  
  public destroy(): void {
    this.models.forEach(model => {
      model.scene.traverse(obj => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose()
          if (Array.isArray(obj.material)) {
            obj.material.forEach(m => m.dispose())
          } else {
            obj.material.dispose()
          }
        }
      })
    })
    
    this.textures.forEach(asset => asset.texture.dispose())
    this.audio.clear()
    this.dracoLoader.dispose()
  }
}