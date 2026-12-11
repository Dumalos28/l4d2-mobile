// Main Game Class
import * as THREE from 'three'
import { GAME_CONFIG, type GameState, type GameEventType } from './types'
import { Renderer } from './Renderer'
import { Physics } from './Physics'
import { Input } from './Input'
import { Player } from './entities/Player'
import { ZombieManager } from './entities/ZombieManager'
import { WeaponSystem } from './systems/WeaponSystem'
import { WaveManager } from './systems/WaveManager'
import { AudioSystem } from './systems/AudioSystem'
import { UI } from './ui/UI'
import { AssetLoader } from './AssetLoader'
import { Environment } from './Environment'

export class Game {
  private canvas!: HTMLCanvasElement
  private renderer!: Renderer
  private physics!: Physics
  private input!: Input
  private player!: Player
  private zombieManager!: ZombieManager
  private weaponSystem!: WeaponSystem
  private waveManager!: WaveManager
  private audioSystem!: AudioSystem
  private ui!: UI
  private assetLoader!: AssetLoader
  private environment!: Environment
  
  private state!: GameState
  private lastTime: number = 0
  private accumulator: number = 0
  private frameId: number | null = null
  private isRunning: boolean = false
  private eventListeners: Map<GameEventType, Set<(data?: any) => void>> = new Map()
  
  // Performance monitoring
  private frameTimes: number[] = []
  private fps: number = 0
  
  constructor() {
    this.initializeCanvas()
    this.initializeState()
    this.initializeSystems()
    this.setupEventListeners()
    this.start()
  }
  
  private initializeCanvas(): void {
    this.canvas = document.createElement('canvas')
    this.canvas.id = 'game-canvas'
    document.getElementById('app')!.appendChild(this.canvas)
  }
  
  private initializeState(): void {
    this.state = {
      health: 100,
      maxHealth: 100,
      ammo: GAME_CONFIG.weapons.pistol.maxAmmo,
      reserveAmmo: GAME_CONFIG.weapons.pistol.reserveAmmo,
      currentWeapon: 'pistol',
      wave: 0,
      kills: 0,
      score: 0,
      isPlaying: false,
      isPaused: false,
      isGameOver: false,
    }
  }
  
  private async initializeSystems(): Promise<void> {
    // Show loading screen
    this.ui = new UI()
    this.ui.showLoading()
    
    // Initialize asset loader
    this.assetLoader = new AssetLoader()
    await this.assetLoader.loadAll()
    
    // Initialize core systems
    this.renderer = new Renderer(this.canvas)
    this.physics = new Physics()
    await this.physics.initialize()
    this.input = new Input(this.canvas)
    this.audioSystem = new AudioSystem()
    this.audioSystem.loadBuffers(this.assetLoader)
    
    // Initialize game entities
    this.player = new Player(this.physics, this.input, this.audioSystem, this.assetLoader)
    this.zombieManager = new ZombieManager(this.physics, this.assetLoader, this.audioSystem)
    this.weaponSystem = new WeaponSystem(this.player, this.zombieManager, this.audioSystem, this.assetLoader)
    this.waveManager = new WaveManager(this.zombieManager, this.player)
    this.environment = new Environment(this.renderer.getScene(), this.physics, this.assetLoader)
    
    // Connect systems
    this.weaponSystem.onHit = (hit) => this.onBulletHit(hit)
    this.zombieManager.onPlayerHit = (damage) => this.onPlayerHit(damage)
    this.waveManager.onWaveStart = (wave) => this.onWaveStart(wave)
    this.waveManager.onWaveComplete = (wave) => this.onWaveComplete(wave)
    this.waveManager.onZombieKilled = (type) => this.onZombieKilled(type)
    
    // UI events
    this.ui.on('startGame', () => this.startGame())
    this.ui.on('resume', () => this.resume())
    this.ui.on('restart', () => this.restart())
    this.ui.on('quitToMenu', () => this.quitToMenu())
    this.ui.on('qualityChange', (level) => this.renderer.setQuality(level as 'low' | 'medium' | 'high'))
    this.ui.on('volumeChange', (data) => {
      const { type, value } = data as { type: string; value: number }
      if (type === 'master') this.audioSystem.setMasterVolume(value)
      else if (type === 'sfx') this.audioSystem.setSfxVolume(value)
      else if (type === 'music') this.audioSystem.setMusicVolume(value)
    })
    this.ui.on('muteChange', (muted) => this.audioSystem.setMuted(muted))
    
    // Hide loading, show main menu
    this.ui.hideLoading()
    this.ui.showMainMenu()
  }
  
  private setupEventListeners(): void {
    // Window resize
    window.addEventListener('resize', () => this.onResize())
    
    // Visibility change
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state.isPlaying && !this.state.isPaused) {
        this.pause()
      }
    })
    
    // Prevent context menu
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault())
    
    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.state.isPlaying) {
        this.state.isPaused ? this.resume() : this.pause()
      }
      if (e.key === 'r' || e.key === 'R') {
        this.weaponSystem.requestReload()
      }
      if (e.key >= '1' && e.key <= '2') {
        this.weaponSystem.requestWeaponSwitch(e.key === '1' ? 'pistol' : 'shotgun')
      }
    })
  }
  
  private start(): void {
    this.isRunning = true
    this.lastTime = performance.now()
    this.frameId = requestAnimationFrame((time) => this.gameLoop(time))
  }
  
  private gameLoop(time: number): void {
    if (!this.isRunning) return
    
    const deltaTime = Math.min((time - this.lastTime) / 1000, 0.1)
    this.lastTime = time
    
    // Track FPS
    this.frameTimes.push(time)
    while (this.frameTimes.length > 60) this.frameTimes.shift()
    if (this.frameTimes.length > 1) {
      this.fps = 1000 / ((this.frameTimes[this.frameTimes.length - 1] - this.frameTimes[0]) / (this.frameTimes.length - 1))
    }
    
    // Fixed timestep physics
    this.accumulator += deltaTime
    while (this.accumulator >= GAME_CONFIG.physicsTimestep) {
      this.fixedUpdate(GAME_CONFIG.physicsTimestep)
      this.accumulator -= GAME_CONFIG.physicsTimestep
    }
    
    // Variable timestep update
    this.update(deltaTime)
    
    // Render
    this.render()
    
    // Continue loop
    this.frameId = requestAnimationFrame((t) => this.gameLoop(t))
  }
  
  private fixedUpdate(dt: number): void {
    if (this.state.isPlaying && !this.state.isPaused) {
      this.physics.step()
      this.player.fixedUpdate(dt)
      this.zombieManager.fixedUpdate(dt)
    }
  }
  
  private update(dt: number): void {
    if (this.state.isPlaying && !this.state.isPaused) {
      this.player.update(dt)
      this.zombieManager.update(dt)
      this.weaponSystem.update(dt)
      this.waveManager.update(dt)
      this.audioSystem.update(this.player.getCameraPosition(), this.player.getCameraDirection())
      this.environment.update(dt, this.player.getCameraPosition())
    }
    
    this.ui.update(this.state, this.fps)
  }
  
  private render(): void {
    this.renderer.render(this.player.getCamera(), this.player.getWeaponMesh())
  }
  
  private onResize(): void {
    this.renderer.onResize()
    this.ui.onResize()
  }
  
  // Event Handlers
  private onBulletHit(hit: { position: THREE.Vector3; entityId: string | null; damage: number; zombieType?: string }): void {
    this.ui.showHitMarker()
    this.emit('zombieHit', hit)
  }
  
  private onPlayerHit(damage: number): void {
    this.state.health = Math.max(0, this.state.health - damage)
    this.ui.showDamageFlash()
    this.audioSystem.play('player_hurt')
    this.emit('playerHit', { damage, health: this.state.health })
    
    if (this.state.health <= 0) {
      this.gameOver()
    }
  }
  
  private onWaveStart(wave: number): void {
    this.state.wave = wave
    this.emit('waveStart', { wave })
  }
  
  private onWaveComplete(wave: number): void {
    this.emit('waveComplete', { wave })
  }
  
  private onZombieKilled(type: string): void {
    this.state.kills++
    this.state.score += 100 * this.state.wave
    this.emit('zombieKilled', { type, wave: this.state.wave })
  }
  
  // Public API
  public startGame(): void {
    this.state.isPlaying = true
    this.state.isGameOver = false
    this.state.health = this.state.maxHealth
    this.state.wave = 0
    this.state.kills = 0
    this.state.score = 0
    this.state.ammo = GAME_CONFIG.weapons.pistol.maxAmmo
    this.state.reserveAmmo = GAME_CONFIG.weapons.pistol.reserveAmmo
    this.state.currentWeapon = 'pistol'
    
    this.player.reset()
    this.zombieManager.clear()
    this.weaponSystem.reset()
    this.waveManager.start()
    
    this.ui.hideMainMenu()
    this.ui.hideGameOver()
    this.ui.showHUD()
    this.input.lockPointer()
  }
  
  public pause(): void {
    if (!this.state.isPlaying || this.state.isGameOver) return
    this.state.isPaused = true
    this.input.unlockPointer()
    this.ui.showPauseMenu()
    this.emit('pause')
  }
  
  public resume(): void {
    if (!this.state.isPlaying || this.state.isGameOver) return
    this.state.isPaused = false
    this.input.lockPointer()
    this.ui.hidePauseMenu()
    this.emit('resume')
  }
  
  public gameOver(): void {
    this.state.isPlaying = false
    this.state.isGameOver = true
    this.input.unlockPointer()
    this.ui.showGameOver(this.state.score, this.state.wave, this.state.kills)
    this.emit('gameOver', { score: this.state.score, wave: this.state.wave, kills: this.state.kills })
  }
  
  public restart(): void {
    this.startGame()
  }
  
  public quitToMenu(): void {
    this.state.isPlaying = false
    this.state.isGameOver = false
    this.input.unlockPointer()
    this.zombieManager.clear()
    this.ui.hideGameOver()
    this.ui.hideHUD()
    this.ui.showMainMenu()
  }
  
  // Event System
  public on(event: GameEventType, callback: (data?: any) => void): void {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, new Set())
    }
    this.eventListeners.get(event)!.add(callback)
  }
  
  public off(event: GameEventType, callback: (data?: any) => void): void {
    this.eventListeners.get(event)?.delete(callback)
  }
  
  private emit(event: GameEventType, data?: any): void {
    this.eventListeners.get(event)?.forEach(cb => cb(data))
  }
  
  // Getters
  public getState(): Readonly<GameState> { return this.state }
  public getFPS(): number { return this.fps }
  public getInput(): Input { return this.input }
  public getRenderer(): Renderer { return this.renderer }
  public getPhysics(): Physics { return this.physics }
  public getPlayer(): Player { return this.player }
  public getZombieManager(): ZombieManager { return this.zombieManager }
  public getWeaponSystem(): WeaponSystem { return this.weaponSystem }
  public getAudioSystem(): AudioSystem { return this.audioSystem }
  
  // Cleanup
  public destroy(): void {
    this.isRunning = false
    if (this.frameId) cancelAnimationFrame(this.frameId)
    this.input.destroy()
    this.renderer.destroy()
    this.physics.destroy()
    this.audioSystem.destroy()
    this.assetLoader.destroy()
    this.ui.destroy()
    this.environment.destroy()
  }
}