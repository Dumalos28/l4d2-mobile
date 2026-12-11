// UI System - Handles all game UI: HUD, menus, overlays
import { GAME_CONFIG, type GameState, type WeaponType } from '../types'

export class UI {
  private container: HTMLElement
  private elements: Map<string, HTMLElement> = new Map()
  private state: GameState | null = null
  private fps: number = 0

  // Animation state
  private damageFlashEl: HTMLElement | null = null
  private hitMarkerEl: HTMLElement | null = null

  constructor() {
    this.container = document.createElement('div')
    this.container.className = 'ui-overlay'
    document.body.appendChild(this.container)
    this.createUI()
  }

  private createUI(): void {
    this.createHUD()
    this.createMainMenu()
    this.createPauseMenu()
    this.createGameOverMenu()
    this.createLoadingScreen()
    this.createCrosshair()
  }

  private createHUD(): void {
    // Health Bar
    const healthBar = document.createElement('div')
    healthBar.className = 'health-bar'
    healthBar.innerHTML = `
      <div class="health-bar__fill" id="health-fill"></div>
      <div class="health-bar__text" id="health-text">100 / 100</div>
    `
    healthBar.style.display = 'none'
    this.container.appendChild(healthBar)
    this.elements.set('healthBar', healthBar)
    this.elements.set('healthFill', healthBar.querySelector('#health-fill')!)
    this.elements.set('healthText', healthBar.querySelector('#health-text')!)

    // Ammo Counter
    const ammoCounter = document.createElement('div')
    ammoCounter.className = 'ammo-counter'
    ammoCounter.innerHTML = `
      <div class="ammo-counter__current" id="ammo-current">12</div>
      <div class="ammo-counter__reserve" id="ammo-reserve">/ 120</div>
      <div class="ammo-counter__label">AMMO</div>
    `
    ammoCounter.style.display = 'none'
    this.container.appendChild(ammoCounter)
    this.elements.set('ammoCounter', ammoCounter)
    this.elements.set('ammoCurrent', ammoCounter.querySelector('#ammo-current')!)
    this.elements.set('ammoReserve', ammoCounter.querySelector('#ammo-reserve')!)

    // Wave Info
    const waveInfo = document.createElement('div')
    waveInfo.className = 'wave-info'
    waveInfo.innerHTML = `
      <div class="wave-info__wave" id="wave-number">WAVE 1</div>
      <div class="wave-info__kills" id="wave-kills">KILLS: 0</div>
    `
    waveInfo.style.display = 'none'
    this.container.appendChild(waveInfo)
    this.elements.set('waveInfo', waveInfo)
    this.elements.set('waveNumber', waveInfo.querySelector('#wave-number')!)
    this.elements.set('waveKills', waveInfo.querySelector('#wave-kills')!)

    // Score Display
    const scoreDisplay = document.createElement('div')
    scoreDisplay.className = 'score-display'
    scoreDisplay.innerHTML = `
      <div class="score-display__label">SCORE</div>
      <div class="score-display__value" id="score-value">0</div>
    `
    scoreDisplay.style.display = 'none'
    this.container.appendChild(scoreDisplay)
    this.elements.set('scoreDisplay', scoreDisplay)
    this.elements.set('scoreValue', scoreDisplay.querySelector('#score-value')!)

    // Weapon Slot
    const weaponSlot = document.createElement('div')
    weaponSlot.className = 'weapon-slot'
    weaponSlot.innerHTML = `
      <div class="weapon-slot__name" id="weapon-name">PISTOL</div>
    `
    weaponSlot.style.display = 'none'
    this.container.appendChild(weaponSlot)
    this.elements.set('weaponSlot', weaponSlot)
    this.elements.set('weaponName', weaponSlot.querySelector('#weapon-name')!)

    // Reload indicator
    const reloadIndicator = document.createElement('div')
    reloadIndicator.id = 'reload-indicator'
    reloadIndicator.style.cssText = `
      position: fixed;
      bottom: 160px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(255, 51, 51, 0.9);
      color: white;
      padding: 8px 20px;
      border-radius: 20px;
      font-family: 'Rajdhani', sans-serif;
      font-weight: 600;
      font-size: 14px;
      text-transform: uppercase;
      letter-spacing: 2px;
      display: none;
      z-index: 60;
      animation: pulse 0.5s ease-in-out infinite;
    `
    this.container.appendChild(reloadIndicator)
    this.elements.set('reloadIndicator', reloadIndicator)

    // Add pulse animation
    const style = document.createElement('style')
    style.textContent = `
      @keyframes pulse {
        0%, 100% { opacity: 1; transform: translateX(-50%) scale(1); }
        50% { opacity: 0.6; transform: translateX(-50%) scale(1.05); }
      }
    `
    document.head.appendChild(style)
  }

  private createMainMenu(): void {
    const menu = document.createElement('div')
    menu.className = 'menu-overlay'
    menu.id = 'main-menu'
    menu.innerHTML = `
      <div class="menu__title">L4D2 MOBILE</div>
      <div class="menu__subtitle">Left 4 Dead inspired survival shooter</div>
      
      <div class="menu__options">
        <button class="menu__btn menu__btn--primary" id="btn-start">Start Game</button>
        <button class="menu__btn" id="btn-settings">Settings</button>
        <button class="menu__btn" id="btn-controls">Controls</button>
        <button class="menu__btn" id="btn-credits">Credits</button>
      </div>
      
      <div class="menu__divider"></div>
      
      <div class="menu__options" style="max-width: 280px;">
        <div class="menu__option">
          <span class="menu__option-label">Graphics Quality</span>
          <select class="menu__option-value" id="quality-select" style="background: transparent; border: none; color: #ffaa00; font-family: 'Space Mono', monospace; -webkit-appearance: none;">
            <option value="low">Low</option>
            <option value="medium" selected>Medium</option>
            <option value="high">High</option>
          </select>
        </div>
        <div class="menu__option">
          <span class="menu__option-label">Master Volume</span>
          <input type="range" id="master-volume" min="0" max="100" value="60" style="flex: 1; margin-left: 16px; accent-color: #ff3333;">
        </div>
        <div class="menu__option">
          <span class="menu__option-label">SFX Volume</span>
          <input type="range" id="sfx-volume" min="0" max="100" value="70" style="flex: 1; margin-left: 16px; accent-color: #ff3333;">
        </div>
        <div class="menu__option">
          <span class="menu__option-label">Music Volume</span>
          <input type="range" id="music-volume" min="0" max="100" value="40" style="flex: 1; margin-left: 16px; accent-color: #ff3333;">
        </div>
        <div class="menu__option">
          <label class="toggle">
            <input type="checkbox" id="mute-toggle" class="toggle__input">
            <span class="toggle__slider"></span>
          </label>
          <span class="menu__option-label">Mute All</span>
        </div>
      </div>
    `
    this.container.appendChild(menu)
    this.elements.set('mainMenu', menu)
    this.setupMainMenuEvents()
  }

  private setupMainMenuEvents(): void {
    const menu = this.elements.get('mainMenu')!
    
    menu.querySelector('#btn-start')!.addEventListener('click', () => {
      this.hideMainMenu()
      this.emit('startGame')
    })
    
    menu.querySelector('#btn-settings')!.addEventListener('click', () => {
      // Settings already visible in main menu
    })
    
    menu.querySelector('#quality-select')!.addEventListener('change', (e) => {
      this.emit('qualityChange', (e.target as HTMLSelectElement).value)
    })
    
    menu.querySelector('#master-volume')!.addEventListener('input', (e) => {
      const val = parseFloat((e.target as HTMLInputElement).value) / 100
      this.emit('volumeChange', { type: 'master', value: val })
    })
    
    menu.querySelector('#sfx-volume')!.addEventListener('input', (e) => {
      const val = parseFloat((e.target as HTMLInputElement).value) / 100
      this.emit('volumeChange', { type: 'sfx', value: val })
    })
    
    menu.querySelector('#music-volume')!.addEventListener('input', (e) => {
      const val = parseFloat((e.target as HTMLInputElement).value) / 100
      this.emit('volumeChange', { type: 'music', value: val })
    })
    
    menu.querySelector('#mute-toggle')!.addEventListener('change', (e) => {
      this.emit('muteChange', (e.target as HTMLInputElement).checked)
    })
  }

  private createPauseMenu(): void {
    const menu = document.createElement('div')
    menu.className = 'pause-overlay pause-overlay--hidden'
    menu.id = 'pause-menu'
    menu.innerHTML = `
      <div class="pause__title">PAUSED</div>
      <div class="menu__options" style="max-width: 320px;">
        <button class="menu__btn menu__btn--primary" id="btn-resume">Resume</button>
        <button class="menu__btn" id="btn-restart">Restart Wave</button>
        <button class="menu__btn" id="btn-quit">Quit to Menu</button>
      </div>
    `
    this.container.appendChild(menu)
    this.elements.set('pauseMenu', menu)
    this.setupPauseMenuEvents()
  }

  private setupPauseMenuEvents(): void {
    const menu = this.elements.get('pauseMenu')!
    
    menu.querySelector('#btn-resume')!.addEventListener('click', () => {
      this.emit('resume')
    })
    
    menu.querySelector('#btn-restart')!.addEventListener('click', () => {
      this.emit('restart')
    })
    
    menu.querySelector('#btn-quit')!.addEventListener('click', () => {
      this.emit('quitToMenu')
    })
  }

  private createGameOverMenu(): void {
    const menu = document.createElement('div')
    menu.className = 'menu-overlay menu-overlay--hidden'
    menu.id = 'gameover-menu'
    menu.innerHTML = `
      <div class="menu__title" style="color: #ff3333;">GAME OVER</div>
      <div class="menu__options" style="max-width: 320px; text-align: center;">
        <div style="font-size: 18px; color: #ffaa00; margin-bottom: 8px;" id="final-wave">WAVE REACHED: 1</div>
        <div style="font-size: 16px; color: #aaa; margin-bottom: 8px;" id="final-kills">KILLS: 0</div>
        <div style="font-size: 24px; color: #fff; margin-bottom: 24px;" id="final-score">SCORE: 0</div>
        <button class="menu__btn menu__btn--primary" id="btn-play-again">Play Again</button>
        <button class="menu__btn" id="btn-main-menu">Main Menu</button>
      </div>
    `
    this.container.appendChild(menu)
    this.elements.set('gameOverMenu', menu)
    this.setupGameOverMenuEvents()
  }

  private setupGameOverMenuEvents(): void {
    const menu = this.elements.get('gameOverMenu')!
    
    menu.querySelector('#btn-play-again')!.addEventListener('click', () => {
      this.emit('restart')
    })
    
    menu.querySelector('#btn-main-menu')!.addEventListener('click', () => {
      this.emit('quitToMenu')
    })
  }

  private createLoadingScreen(): void {
    const loading = document.createElement('div')
    loading.className = 'loading-screen'
    loading.id = 'loading-screen'
    loading.innerHTML = `
      <div class="loading__logo">L4D2 MOBILE</div>
      <div class="loading__bar">
        <div class="loading__progress" id="loading-progress"></div>
      </div>
      <div class="loading__text" id="loading-text">Initializing...</div>
    `
    this.container.appendChild(loading)
    this.elements.set('loadingScreen', loading)
    this.elements.set('loadingProgress', loading.querySelector('#loading-progress')!)
    this.elements.set('loadingText', loading.querySelector('#loading-text')!)
  }

  private createCrosshair(): void {
    const crosshair = document.createElement('div')
    crosshair.className = 'crosshair'
    crosshair.innerHTML = `
      <div class="crosshair__gap"></div>
      <div class="crosshair__line crosshair__line--top"></div>
      <div class="crosshair__line crosshair__line--bottom"></div>
      <div class="crosshair__line crosshair__line--left"></div>
      <div class="crosshair__line crosshair__line--right"></div>
    `
    crosshair.style.display = 'none'
    this.container.appendChild(crosshair)
    this.elements.set('crosshair', crosshair)
  }

  // Public API
  public showLoading(): void {
    this.elements.get('loadingScreen')!.classList.remove('loading-screen--hidden')
  }

  public hideLoading(): void {
    this.elements.get('loadingScreen')!.classList.add('loading-screen--hidden')
  }

  public setLoadingProgress(progress: number, text?: string): void {
    const progressEl = this.elements.get('loadingProgress')!
    const textEl = this.elements.get('loadingText')!
    progressEl.style.width = `${Math.round(progress * 100)}%`
    if (text) textEl.textContent = text
  }

  public showMainMenu(): void {
    this.elements.get('mainMenu')!.classList.remove('menu-overlay--hidden')
  }

  public hideMainMenu(): void {
    this.elements.get('mainMenu')!.classList.add('menu-overlay--hidden')
  }

  public showPauseMenu(): void {
    this.elements.get('pauseMenu')!.classList.remove('pause-overlay--hidden')
  }

  public hidePauseMenu(): void {
    this.elements.get('pauseMenu')!.classList.add('pause-overlay--hidden')
  }

  public showGameOver(score: number, wave: number, kills: number): void {
    const menu = this.elements.get('gameOverMenu')!
    menu.querySelector('#final-wave')!.textContent = `WAVE REACHED: ${wave}`
    menu.querySelector('#final-kills')!.textContent = `KILLS: ${kills}`
    menu.querySelector('#final-score')!.textContent = `SCORE: ${score.toLocaleString()}`
    menu.classList.remove('menu-overlay--hidden')
  }

  public hideGameOver(): void {
    this.elements.get('gameOverMenu')!.classList.add('menu-overlay--hidden')
  }

  public showHUD(): void {
    this.elements.get('healthBar')!.style.display = 'block'
    this.elements.get('ammoCounter')!.style.display = 'flex'
    this.elements.get('waveInfo')!.style.display = 'flex'
    this.elements.get('scoreDisplay')!.style.display = 'block'
    this.elements.get('weaponSlot')!.style.display = 'flex'
    this.elements.get('crosshair')!.style.display = 'block'
  }

  public hideHUD(): void {
    this.elements.get('healthBar')!.style.display = 'none'
    this.elements.get('ammoCounter')!.style.display = 'none'
    this.elements.get('waveInfo')!.style.display = 'none'
    this.elements.get('scoreDisplay')!.style.display = 'none'
    this.elements.get('weaponSlot')!.style.display = 'none'
    this.elements.get('crosshair')!.style.display = 'none'
    this.elements.get('reloadIndicator')!.style.display = 'none'
  }

  public update(state: GameState, fps: number): void {
    this.state = state
    this.fps = fps

    if (!state.isPlaying) return

    // Health
    const healthFill = this.elements.get('healthFill')!
    const healthText = this.elements.get('healthText')!
    const healthPercent = (state.health / state.maxHealth) * 100
    healthFill.style.width = `${healthPercent}%`
    healthText.textContent = `${state.health} / ${state.maxHealth}`
    
    // Color change based on health
    if (healthPercent <= 25) {
      healthFill.style.background = 'linear-gradient(90deg, #ff3333, #ff6666)'
      healthFill.style.boxShadow = '0 0 12px #ff3333'
    } else if (healthPercent <= 50) {
      healthFill.style.background = 'linear-gradient(90deg, #ffaa00, #ffcc00)'
      healthFill.style.boxShadow = '0 0 12px #ffaa00'
    } else {
      healthFill.style.background = 'linear-gradient(90deg, #00cc66, #00ff88)'
      healthFill.style.boxShadow = '0 0 12px #00cc66'
    }

    // Ammo
    const ammoCurrent = this.elements.get('ammoCurrent')!
    const ammoReserve = this.elements.get('ammoReserve')!
    ammoCurrent.textContent = state.ammo.toString()
    ammoReserve.textContent = `/ ${state.reserveAmmo}`
    
    if (state.ammo === 0) {
      ammoCurrent.style.color = '#ff3333'
      ammoCurrent.style.textShadow = '0 0 8px #ff3333, 0 2px 4px #000'
    } else if (state.ammo <= 3) {
      ammoCurrent.style.color = '#ffaa00'
      ammoCurrent.style.textShadow = '0 0 8px #ffaa00, 0 2px 4px #000'
    } else {
      ammoCurrent.style.color = '#ffaa00'
      ammoCurrent.style.textShadow = '0 0 8px #ffaa00, 0 2px 4px #000'
    }

    // Wave info
    this.elements.get('waveNumber')!.textContent = `WAVE ${state.wave}`
    this.elements.get('waveKills')!.textContent = `KILLS: ${state.kills}`

    // Score
    this.elements.get('scoreValue')!.textContent = state.score.toLocaleString()

    // Weapon
    const weaponNames: Record<WeaponType, string> = {
      pistol: 'PISTOL',
      shotgun: 'SHOTGUN',
    }
    this.elements.get('weaponName')!.textContent = weaponNames[state.currentWeapon]
  }

  public showHitMarker(): void {
    if (this.hitMarkerEl) return
    
    this.hitMarkerEl = document.createElement('div')
    this.hitMarkerEl.className = 'hit-marker'
    this.hitMarkerEl.innerHTML = `
      <div class="hit-marker__line"></div>
      <div class="hit-marker__line"></div>
      <div class="hit-marker__line"></div>
      <div class="hit-marker__line"></div>
    `
    this.container.appendChild(this.hitMarkerEl)
    
    setTimeout(() => {
      if (this.hitMarkerEl) {
        this.hitMarkerEl.remove()
        this.hitMarkerEl = null
      }
    }, 300)
  }

  public showDamageFlash(): void {
    if (this.damageFlashEl) return
    
    this.damageFlashEl = document.createElement('div')
    this.damageFlashEl.className = 'damage-flash'
    this.container.appendChild(this.damageFlashEl)
    
    setTimeout(() => {
      if (this.damageFlashEl) {
        this.damageFlashEl.remove()
        this.damageFlashEl = null
      }
    }, 400)
  }

  public showReloadIndicator(): void {
    this.elements.get('reloadIndicator')!.style.display = 'block'
    this.elements.get('reloadIndicator')!.textContent = 'RELOADING...'
  }

  public hideReloadIndicator(): void {
    this.elements.get('reloadIndicator')!.style.display = 'none'
  }

  public onResize(): void {
    // UI is CSS-based, mostly handles resize automatically
    // But we can update any canvas-based elements here
  }

  // Event system
  private eventListeners: Map<string, Set<(data?: any) => void>> = new Map()

  public on(event: string, callback: (data?: any) => void): void {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, new Set())
    }
    this.eventListeners.get(event)!.add(callback)
  }

  public off(event: string, callback: (data?: any) => void): void {
    this.eventListeners.get(event)?.delete(callback)
  }

  private emit(event: string, data?: any): void {
    this.eventListeners.get(event)?.forEach(cb => cb(data))
  }

  public destroy(): void {
    this.container.remove()
    this.elements.clear()
    this.eventListeners.clear()
  }
}