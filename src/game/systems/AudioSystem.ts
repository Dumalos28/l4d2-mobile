// Audio System - Handles all game audio using Web Audio API
import { AudioListener, Vector3 } from 'three'
import { AssetLoader } from '../AssetLoader'

interface SoundInstance {
  source: AudioBufferSourceNode
  gain: GainNode
  panner: PannerNode | null
  startTime: number
  duration: number
}

interface AudioConfig {
  volume: number
  spatial: boolean
  loop: boolean
  pitch: number
}

export class AudioSystem {
  private context: AudioContext | null = null
  private listener!: AudioListener
  private masterGain!: GainNode
  private sfxGain!: GainNode
  private musicGain!: GainNode
  private audioBuffers: Map<string, AudioBuffer> = new Map()
  private activeSounds: SoundInstance[] = []
  private musicSource: AudioBufferSourceNode | null = null
  private musicGainNode: GainNode | null = null

  private masterVolume: number = 0.6
  private sfxVolume: number = 0.7
  private musicVolume: number = 0.4
  private muted: boolean = false

  constructor() {
    this.listener = new AudioListener()
    
    // Initialize audio context on first user interaction
    this.initAudioContext()
  }

  private initAudioContext(): void {
    if (typeof window !== 'undefined' && !this.context) {
      this.context = new (window.AudioContext || (window as any).webkitAudioContext)()
      
      this.masterGain = this.context.createGain()
      this.masterGain.connect(this.context.destination)
      this.masterGain.gain.value = this.masterVolume

      this.sfxGain = this.context.createGain()
      this.sfxGain.connect(this.masterGain)
      this.sfxGain.gain.value = this.sfxVolume

      this.musicGain = this.context.createGain()
      this.musicGain.connect(this.masterGain)
      this.musicGain.gain.value = this.musicVolume
    }
  }

  public setListener(listener: AudioListener): void {
    this.listener = listener
  }

  public getListener(): AudioListener {
    return this.listener
  }

  public loadBuffers(assetLoader: AssetLoader): void {
    // Load all procedural audio from asset loader
    const soundNames = [
      'pistol_shot', 'shotgun_shot',
      'reload_pistol', 'reload_shotgun',
      'zombie_groan', 'zombie_attack', 'zombie_death', 'zombie_hit',
      'player_hurt', 'player_death', 'player_jump', 'player_land',
      'ui_select', 'ui_back', 'wave_start',
    ]

    soundNames.forEach(name => {
      const buffer = assetLoader.getAudio(name)
      if (buffer) {
        this.audioBuffers.set(name, buffer)
      }
    })
  }

  public play(
    name: string,
    position?: Vector3,
    config: Partial<AudioConfig> = {}
  ): AudioBufferSourceNode | null {
    if (this.muted || !this.context) return null

    const buffer = this.audioBuffers.get(name)
    if (!buffer) {
      console.warn(`Audio buffer not found: ${name}`)
      return null
    }

    const {
      volume = 1,
      spatial = !!position,
      loop = false,
      pitch = 1,
    } = config

    const source = this.context.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = pitch
    source.loop = loop

    const gain = this.context.createGain()
    gain.gain.value = volume * this.sfxVolume

    let panner: PannerNode | null = null

    if (spatial && position && this.context.createPanner) {
      panner = this.context.createPanner()
      panner.panningModel = 'HRTF'
      panner.distanceModel = 'exponential'
      panner.refDistance = 1
      panner.maxDistance = 50
      panner.rolloffFactor = 1
      panner.coneInnerAngle = 360
      panner.coneOuterAngle = 360
      panner.coneOuterGain = 0
      panner.positionX.setValueAtTime(position.x, this.context.currentTime)
      panner.positionY.setValueAtTime(position.y, this.context.currentTime)
      panner.positionZ.setValueAtTime(position.z, this.context.currentTime)
      
      source.connect(panner)
      panner.connect(gain)
    } else {
      source.connect(gain)
    }

    gain.connect(this.sfxGain)
    source.start(0)

    const instance: SoundInstance = {
      source,
      gain,
      panner,
      startTime: this.context.currentTime,
      duration: buffer.duration / pitch,
    }

    this.activeSounds.push(instance)

    // Cleanup when ended
    source.onended = () => {
      const idx = this.activeSounds.indexOf(instance)
      if (idx !== -1) this.activeSounds.splice(idx, 1)
      gain.disconnect()
      if (panner) panner.disconnect()
      source.disconnect()
    }

    return source
  }

  public playMusic(name: string, config: Partial<AudioConfig> = {}): void {
    if (this.muted || !this.context) return

    const buffer = this.audioBuffers.get(name)
    if (!buffer) return

    // Stop current music
    if (this.musicSource) {
      this.musicSource.stop()
      this.musicSource.disconnect()
    }
    if (this.musicGainNode) {
      this.musicGainNode.disconnect()
    }

    this.musicSource = this.context.createBufferSource()
    this.musicSource.buffer = buffer
    this.musicSource.loop = true
    this.musicSource.playbackRate.value = config.pitch || 1

    this.musicGainNode = this.context.createGain()
    this.musicGainNode.gain.value = (config.volume || 1) * this.musicVolume

    this.musicSource.connect(this.musicGainNode)
    this.musicGainNode.connect(this.musicGain)
    this.musicSource.start(0)
  }

  public stopMusic(): void {
    if (this.musicSource) {
      this.musicSource.stop()
      this.musicSource.disconnect()
      this.musicSource = null
    }
    if (this.musicGainNode) {
      this.musicGainNode.disconnect()
      this.musicGainNode = null
    }
  }

  public update(listenerPosition: Vector3, _listenerDirection: Vector3): void {
    if (!this.context || !this.listener) return

    // Update Three.js listener (for WebGL renderer integration)
    this.listener.position.copy(listenerPosition)
    
    // Update spatial audio panners
    this.activeSounds.forEach(instance => {
      if (instance.panner) {
        instance.panner.positionX.setValueAtTime(listenerPosition.x, this.context!.currentTime)
        instance.panner.positionY.setValueAtTime(listenerPosition.y, this.context!.currentTime)
        instance.panner.positionZ.setValueAtTime(listenerPosition.z, this.context!.currentTime)
      }
    })

    // Clean up finished sounds
    this.activeSounds = this.activeSounds.filter(instance => {
      if (this.context!.currentTime - instance.startTime > instance.duration + 0.1) {
        instance.gain.disconnect()
        if (instance.panner) instance.panner.disconnect()
        instance.source.disconnect()
        return false
      }
      return true
    })
  }

  public setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume))
    if (this.masterGain) this.masterGain.gain.value = this.masterVolume
  }

  public setSfxVolume(volume: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, volume))
    if (this.sfxGain) this.sfxGain.gain.value = this.sfxVolume
  }

  public setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(1, volume))
    if (this.musicGain) this.musicGain.gain.value = this.musicVolume
  }

  public getMasterVolume(): number { return this.masterVolume }
  public getSfxVolume(): number { return this.sfxVolume }
  public getMusicVolume(): number { return this.musicVolume }

  public setMuted(muted: boolean): void {
    this.muted = muted
    if (this.masterGain) this.masterGain.gain.value = muted ? 0 : this.masterVolume
  }

  public isMuted(): boolean {
    return this.muted
  }

  public resumeContext(): void {
    if (this.context && this.context.state === 'suspended') {
      this.context.resume()
    }
  }

  public getContextState(): string {
    return this.context?.state || 'closed'
  }

  public destroy(): void {
    this.stopMusic()
    
    this.activeSounds.forEach(instance => {
      instance.source.stop()
      instance.gain.disconnect()
      if (instance.panner) instance.panner.disconnect()
      instance.source.disconnect()
    })
    this.activeSounds = []

    if (this.masterGain) this.masterGain.disconnect()
    if (this.sfxGain) this.sfxGain.disconnect()
    if (this.musicGain) this.musicGain.disconnect()
    if (this.context) {
      this.context.close()
      this.context = null
    }
    this.audioBuffers.clear()
  }
}