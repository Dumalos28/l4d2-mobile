// Input System - Handles keyboard, mouse, touch, and virtual joysticks
import { GAME_CONFIG } from './types'

export interface InputState {
  moveX: number
  moveY: number
  lookX: number
  lookY: number
  fire: boolean
  jump: boolean
  reload: boolean
  weaponSwitch: number | null
}

export class Input {
  private canvas: HTMLCanvasElement
  private state: InputState
  private previousState: InputState
  private pointerLocked: boolean = false
  private mouseX: number = 0
  private mouseY: number = 0
  
  // Touch joysticks
  private leftJoystick: JoystickState | null = null
  private rightJoystick: JoystickState | null = null
  
  // DOM elements for mobile controls
  private joystickElements: HTMLElement[] = []
  
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.state = this.getEmptyState()
    this.previousState = this.getEmptyState()
    
    this.setupKeyboard()
    this.setupMouse()
    this.setupTouch()
    this.setupPointerLock()
    this.createMobileControls()
  }
  
  private getEmptyState(): InputState {
    return {
      moveX: 0,
      moveY: 0,
      lookX: 0,
      lookY: 0,
      fire: false,
      jump: false,
      reload: false,
      weaponSwitch: null,
    }
  }
  
  private setupKeyboard(): void {
    const keyMap: Record<string, keyof InputState> = {
      'KeyW': 'moveY',
      'ArrowUp': 'moveY',
      'KeyS': 'moveY',
      'ArrowDown': 'moveY',
      'KeyA': 'moveX',
      'ArrowLeft': 'moveX',
      'KeyD': 'moveX',
      'ArrowRight': 'moveX',
      'Space': 'jump',
      'KeyR': 'reload',
    }
    
    const keyValues: Record<string, number> = {
      'KeyW': 1, 'ArrowUp': 1,
      'KeyS': -1, 'ArrowDown': -1,
      'KeyA': -1, 'ArrowLeft': -1,
      'KeyD': 1, 'ArrowRight': 1,
    }
    
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return
      
      const key = keyMap[e.code]
      if (key) {
        if (key === 'moveX' || key === 'moveY') {
          (this.state as any)[key] = keyValues[e.code]
        } else if (key === 'jump' || key === 'reload') {
          (this.state as any)[key] = true
        }
      }
      
      // Weapon switch
      if (e.code === 'Digit1') this.state.weaponSwitch = 1
      else if (e.code === 'Digit2') this.state.weaponSwitch = 2
    })
    
    window.addEventListener('keyup', (e) => {
      const key = keyMap[e.code]
      if (key) {
        if (key === 'moveX' || key === 'moveY') {
          (this.state as any)[key] = 0
        } else if (key === 'jump' || key === 'reload') {
          (this.state as any)[key] = false
        }
      }
      
      if (e.code === 'Digit1' || e.code === 'Digit2') {
        this.state.weaponSwitch = null
      }
    })
  }
  
  private setupMouse(): void {
    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0 && this.pointerLocked) {
        this.state.fire = true
      }
    })
    
    this.canvas.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this.state.fire = false
      }
    })
    
    this.canvas.addEventListener('mousemove', (e) => {
      if (!this.pointerLocked) return
      
      this.mouseX += e.movementX
      this.mouseY += e.movementY
    })
  }
  
  private setupTouch(): void {
    // Prevent scrolling
    this.canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false })
    this.canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false })
    this.canvas.addEventListener('touchend', (e) => e.preventDefault(), { passive: false })
  }
  
  private setupPointerLock(): void {
    this.canvas.addEventListener('click', () => {
      if (!this.pointerLocked && !this.isMobile()) {
        this.lockPointer()
      }
    })
    
    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas
    })
  }
  
  private createMobileControls(): void {
    if (!this.isMobile()) return
    
    // Left joystick (movement)
    const leftJoy = document.createElement('div')
    leftJoy.className = 'joystick joystick--left'
    leftJoy.innerHTML = '<div class="joystick__base"></div><div class="joystick__stick"></div>'
    document.body.appendChild(leftJoy)
    this.joystickElements.push(leftJoy)
    
    // Right joystick (aim)
    const rightJoy = document.createElement('div')
    rightJoy.className = 'joystick joystick--right'
    rightJoy.innerHTML = '<div class="joystick__base"></div><div class="joystick__stick"></div>'
    document.body.appendChild(rightJoy)
    this.joystickElements.push(rightJoy)
    
    // Fire button
    const fireBtn = document.createElement('button')
    fireBtn.className = 'fire-btn'
    fireBtn.textContent = 'FIRE'
    document.body.appendChild(fireBtn)
    this.joystickElements.push(fireBtn)
    
    // Setup touch handlers for joysticks
    this.setupJoystick(leftJoy, 'left')
    this.setupJoystick(rightJoy, 'right')
    this.setupFireButton(fireBtn)
  }
  
  private setupJoystick(element: HTMLElement, side: 'left' | 'right'): void {
    const stick = element.querySelector('.joystick__stick') as HTMLElement
    const rect = element.getBoundingClientRect()
    const centerX = rect.left + rect.width / 2
    const centerY = rect.top + rect.height / 2
    const maxRadius = GAME_CONFIG.joystickMaxRadius
    
    let activeTouchId: number | null = null
    
    const handleTouchStart = (touch: Touch) => {
      if (activeTouchId !== null) return
      activeTouchId = touch.identifier
      this.updateJoystick(touch, stick, centerX, centerY, maxRadius, side)
    }
    
    const handleTouchMove = (touch: Touch) => {
      if (touch.identifier !== activeTouchId) return
      this.updateJoystick(touch, stick, centerX, centerY, maxRadius, side)
    }
    
    const handleTouchEnd = (touch: Touch) => {
      if (touch.identifier !== activeTouchId) return
      activeTouchId = null
      stick.style.transform = 'translate(-50%, -50%)'
      if (side === 'left') {
        this.leftJoystick = null
      } else {
        this.rightJoystick = null
      }
    }
    
    element.addEventListener('touchstart', (e) => {
      e.preventDefault()
      for (const touch of e.changedTouches) handleTouchStart(touch)
    }, { passive: false })
    
    element.addEventListener('touchmove', (e) => {
      e.preventDefault()
      for (const touch of e.changedTouches) handleTouchMove(touch)
    }, { passive: false })
    
    element.addEventListener('touchend', (e) => {
      e.preventDefault()
      for (const touch of e.changedTouches) handleTouchEnd(touch)
    }, { passive: false })
    
    element.addEventListener('touchcancel', (e) => {
      for (const touch of e.changedTouches) handleTouchEnd(touch)
    }, { passive: false })
  }
  
  private updateJoystick(touch: Touch, stick: HTMLElement, centerX: number, centerY: number, maxRadius: number, side: 'left' | 'right'): void {
    const dx = touch.clientX - centerX
    const dy = touch.clientY - centerY
    const distance = Math.sqrt(dx * dx + dy * dy)
    
    if (distance < GAME_CONFIG.joystickDeadzone * maxRadius) {
      stick.style.transform = 'translate(-50%, -50%)'
      if (side === 'left') this.leftJoystick = null
      else this.rightJoystick = null
      return
    }
    
    const clampedDistance = Math.min(distance, maxRadius)
    const angle = Math.atan2(dy, dx)
    const offsetX = Math.cos(angle) * clampedDistance
    const offsetY = Math.sin(angle) * clampedDistance
    
    stick.style.transform = `translate(calc(-50% + ${offsetX}px), calc(-50% + ${offsetY}px))`
    
    const normalizedX = Math.cos(angle) * (clampedDistance / maxRadius)
    const normalizedY = Math.sin(angle) * (clampedDistance / maxRadius)
    
    if (side === 'left') {
      this.leftJoystick = { x: normalizedX, y: -normalizedY }
    } else {
      this.rightJoystick = { x: normalizedX, y: -normalizedY }
    }
  }
  
  private setupFireButton(element: HTMLElement): void {
    let activeTouchId: number | null = null
    
    const activate = (touch: Touch) => {
      if (activeTouchId !== null) return
      activeTouchId = touch.identifier
      this.state.fire = true
      element.classList.add('active')
    }
    
    const deactivate = (touch: Touch) => {
      if (touch.identifier !== activeTouchId) return
      activeTouchId = null
      this.state.fire = false
      element.classList.remove('active')
    }
    
    element.addEventListener('touchstart', (e) => {
      e.preventDefault()
      for (const touch of e.changedTouches) activate(touch)
    }, { passive: false })
    
    element.addEventListener('touchend', (e) => {
      e.preventDefault()
      for (const touch of e.changedTouches) deactivate(touch)
    }, { passive: false })
    
    element.addEventListener('touchcancel', (e) => {
      for (const touch of e.changedTouches) deactivate(touch)
    }, { passive: false })
  }
  
  private isMobile(): boolean {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
           ('ontouchstart' in window && window.innerWidth <= 1024)
  }
  
  public lockPointer(): void {
    if (!this.pointerLocked && this.canvas.requestPointerLock) {
      this.canvas.requestPointerLock()
    }
  }
  
  public unlockPointer(): void {
    if (this.pointerLocked && document.exitPointerLock) {
      document.exitPointerLock()
    }
  }
  
  public update(): void {
    // Store previous state for edge detection
    this.previousState = { ...this.state }
    
    // Apply joystick input
    if (this.leftJoystick) {
      this.state.moveX = this.leftJoystick.x
      this.state.moveY = this.leftJoystick.y
    }
    
    if (this.rightJoystick) {
      this.state.lookX = this.rightJoystick.x
      this.state.lookY = this.rightJoystick.y
    }
    
    // Apply mouse look
    if (this.pointerLocked) {
      const sensitivity = 0.002
      this.state.lookX += this.mouseX * sensitivity
      this.state.lookY += this.mouseY * sensitivity
      this.mouseX = 0
      this.mouseY = 0
    }
  }
  
  public getState(): InputState {
    return { ...this.state }
  }
  
  public getPreviousState(): InputState {
    return { ...this.previousState }
  }
  
  public wasKeyPressed(key: keyof InputState): boolean {
    const current = this.state[key]
    const previous = this.previousState[key]
    return !!current && !previous
  }
  
  public wasKeyReleased(key: keyof InputState): boolean {
    const current = this.state[key]
    const previous = this.previousState[key]
    return !current && !!previous
  }
  
  public isKeyDown(key: keyof InputState): boolean {
    return !!this.state[key]
  }
  
  public consumeWeaponSwitch(): number | null {
    const switchValue = this.state.weaponSwitch
    this.state.weaponSwitch = null
    return switchValue
  }
  
  public consumeReload(): boolean {
    if (this.state.reload) {
      this.state.reload = false
      return true
    }
    return false
  }
  
  public isPointerLocked(): boolean {
    return this.pointerLocked
  }
  
  public destroy(): void {
    this.joystickElements.forEach(el => el.remove())
    this.joystickElements = []
  }
}

interface JoystickState {
  x: number
  y: number
}