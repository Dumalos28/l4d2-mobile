// Three.js Renderer
import * as THREE from 'three'
import { GAME_CONFIG } from './types'

export class Renderer {
  private renderer: THREE.WebGLRenderer
  private scene: THREE.Scene
  private composer: any = null
  private renderTarget: THREE.WebGLRenderTarget | null = null
  
  // Post-processing
  private bloomPass: any = null
  private fxaaPass: any = null
  
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false, // We'll use FXAA
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
      failIfMajorPerformanceCaveat: false,
    })
    
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, GAME_CONFIG.pixelRatioCap))
    this.renderer.setSize(window.innerWidth, window.innerHeight)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.0
    this.renderer.shadowMap.enabled = false // Disabled for mobile performance
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    
    // Scene setup
    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0x0a0a0a)
    this.scene.fog = new THREE.FogExp2(0x0a0a0a, 0.015)
    
    // Lighting
    this.setupLighting()
    
    // Post-processing setup (optional, can be enabled for high-end devices)
    this.setupPostProcessing()
  }
  
  private setupLighting(): void {
    // Ambient light
    const ambient = new THREE.AmbientLight(0x222222, 0.5)
    this.scene.add(ambient)
    
    // Moon light (directional)
    const moonLight = new THREE.DirectionalLight(0x445566, 0.6)
    moonLight.position.set(50, 100, 30)
    moonLight.castShadow = false
    this.scene.add(moonLight)
    
    // Fill light
    const fillLight = new THREE.DirectionalLight(0x223344, 0.3)
    fillLight.position.set(-30, 50, -20)
    this.scene.add(fillLight)
    
    // Point lights for atmosphere (baked/fake)
    const fireLight1 = new THREE.PointLight(0xff3300, 0.8, 15, 2)
    fireLight1.position.set(-10, 2, -10)
    this.scene.add(fireLight1)
    
    const fireLight2 = new THREE.PointLight(0xff4400, 0.6, 12, 2)
    fireLight2.position.set(15, 1.5, 8)
    this.scene.add(fireLight2)
  }
  
  private setupPostProcessing(): void {
    // Post-processing disabled by default for mobile performance
    // Can be enabled via quality settings
  }
  
  public render(camera: THREE.Camera, weaponMesh?: THREE.Object3D | null): void {
    // Render main scene
    this.renderer.setRenderTarget(null)
    this.renderer.clear()
    this.renderer.render(this.scene, camera)
    
    // Render weapon overlay (if exists)
    if (weaponMesh) {
      this.renderer.clearDepth()
      this.renderer.render(weaponMesh, camera)
    }
  }
  
  public getScene(): THREE.Scene {
    return this.scene
  }
  
  public getRenderer(): THREE.WebGLRenderer {
    return this.renderer
  }
  
  public onResize(): void {
    const width = window.innerWidth
    const height = window.innerHeight
    
    this.renderer.setSize(width, height)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, GAME_CONFIG.pixelRatioCap))
    
    if (this.renderTarget) {
      this.renderTarget.setSize(width * this.renderer.getPixelRatio(), height * this.renderer.getPixelRatio())
    }
  }
  
  public setQuality(level: 'low' | 'medium' | 'high'): void {
    switch (level) {
      case 'low':
        this.renderer.setPixelRatio(1)
        this.renderer.shadowMap.enabled = false
        break
      case 'medium':
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
        this.renderer.shadowMap.enabled = false
        break
      case 'high':
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, GAME_CONFIG.pixelRatioCap))
        this.renderer.shadowMap.enabled = true
        break
    }
  }
  
  public destroy(): void {
    this.renderer.dispose()
    this.scene.clear()
    
    if (this.renderTarget) {
      this.renderTarget.dispose()
    }
  }
}