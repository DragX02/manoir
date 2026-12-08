export interface IntroOptions {
  onEnd?: () => void
  startAt?: number
  sound?: boolean
}

export interface IntroControle {
  stop: () => void
}

export function playIntro(container: HTMLElement, options?: IntroOptions): Promise<IntroControle>
