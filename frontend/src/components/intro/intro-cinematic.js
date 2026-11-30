import * as THREE from 'three'
import { initMusic, playTrack, stopMusic } from './intro-music.js'

const PHASES = [
  { name: 'room', start: 0, end: 10 },
  { name: 'glitch', start: 10, end: 15 },
  { name: 'suck', start: 15, end: 20 },
  { name: 'tunnel', start: 20, end: 26 },
  { name: 'fall', start: 26, end: 30 },
  { name: 'assistant', start: 30, end: 71 },
  { name: 'portal', start: 71, end: 80 }
]

const MUSIC = { room: 'room', glitch: 'glitch', suck: 'suck', tunnel: 'tunnel', fall: 'maze', assistant: 'maze', portal: 'portal' }

const LINES = [
  { at: 1.5, who: 'Toi', text: '23h47… Allez, un dernier niveau et au lit.', pitch: 0.8 },
  { at: 10.5, who: 'Toi', text: "Hein ? C'est quoi ce bug ?", pitch: 0.8 },
  { at: 15.5, who: 'Toi', text: "Non… NON ! Qu'est-ce qui se passe ?!", pitch: 0.8 },
  { at: 31, who: 'Lyra', text: 'Ah… te voilà enfin. Ne panique pas, joueur.', pitch: 1.25 },
  { at: 36, who: 'Lyra', text: "Tu n'es plus devant ton écran. Tu es dedans. Bienvenue dans le Manoir.", pitch: 1.25 },
  { at: 42.5, who: 'Lyra', text: 'Je suis Lyra, ton assistante. Je te guiderai à chaque niveau du labyrinthe.', pitch: 1.25 },
  { at: 49, who: 'Lyra', text: 'Ta mission : terminer tous les niveaux sans mourir…', pitch: 1.25 },
  { at: 53.5, who: 'Lyra', text: "… et retrouver le portail dimensionnel. C'est ta seule chance de rentrer chez toi.", pitch: 1.25 },
  { at: 58.5, who: 'Toi', text: 'Et si je meurs ? Je recommence au dernier checkpoint, non ?', pitch: 0.8 },
  { at: 62, who: 'Lyra', text: "Hahaha… Ceci n'est pas un jeu. Si tu meurs… tu meurs.", pitch: 1.05 },
  { at: 66, who: 'Toi', text: 'Minou ?! NON !', pitch: 0.8 },
  { at: 68, who: 'Lyra', text: "Voilà. Maintenant tu sais qui est le patron ici. Avance.", pitch: 1.05 }
]

const ZAP_AT = 65.3

const clamp01 = x => Math.min(Math.max(x, 0), 1)
const smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x) }
const mix = (a, b, k) => a + (b - a) * k

function makePlayer() {
  const g = new THREE.Group()
  const hoodie = new THREE.MeshStandardMaterial({ color: 0x5b6e9b, roughness: 0.8 })
  const pants = new THREE.MeshStandardMaterial({ color: 0x222831, roughness: 0.9 })
  const skin = new THREE.MeshStandardMaterial({ color: 0xd9a77f, roughness: 0.8 })
  const dark = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.4 })
  const glow = new THREE.MeshStandardMaterial({ color: 0x00ffcc, emissive: 0x00ffcc, emissiveIntensity: 2 })

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.45, 4, 12), hoodie)
  body.position.y = 1.05
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 20), skin)
  head.position.y = 1.6
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 20, 0, Math.PI * 2, 0, Math.PI / 2), dark)
  hair.position.y = 1.63
  const headset = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.025, 8, 24, Math.PI), dark)
  headset.position.y = 1.62
  const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 16), glow)
  earL.rotation.z = Math.PI / 2
  earL.position.set(-0.21, 1.6, 0)
  const earR = earL.clone()
  earR.position.x = 0.21
  g.add(body, head, hair, headset, earL, earR)

  const limbs = {}
  for (const side of [-1, 1]) {
    const hip = new THREE.Group()
    hip.position.set(side * 0.13, 0.78, 0)
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.3, 4, 8), pants)
    thigh.position.y = -0.2
    const knee = new THREE.Group()
    knee.position.y = -0.4
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.28, 4, 8), pants)
    shin.position.y = -0.18
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.24), dark)
    foot.position.set(0, -0.38, 0.06)
    knee.add(shin, foot)
    hip.add(thigh, knee)

    const shoulder = new THREE.Group()
    shoulder.position.set(side * 0.34, 1.32, 0)
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.2, 4, 8), hoodie)
    upper.position.y = -0.15
    const elbow = new THREE.Group()
    elbow.position.y = -0.3
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.2, 4, 8), hoodie)
    fore.position.y = -0.14
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), skin)
    hand.position.y = -0.3
    elbow.add(fore, hand)
    shoulder.add(upper, elbow)

    g.add(hip, shoulder)
    const n = side < 0 ? 'L' : 'R'
    limbs['leg' + n] = hip
    limbs['knee' + n] = knee
    limbs['arm' + n] = shoulder
    limbs['elbow' + n] = elbow
  }
  g.userData = limbs
  return g
}

function poseSitting(p, t) {
  const u = p.userData
  u.legL.rotation.set(-Math.PI / 2, 0, 0.08)
  u.legR.rotation.set(-Math.PI / 2, 0, -0.08)
  u.kneeL.rotation.x = Math.PI / 2
  u.kneeR.rotation.x = Math.PI / 2
  u.armL.rotation.set(-0.7, 0, 0.15)
  u.armR.rotation.set(-0.7, 0, -0.15)
  u.elbowL.rotation.set(-0.85 + Math.sin(t * 18) * 0.06, 0, -0.25)
  u.elbowR.rotation.set(-0.85 + Math.cos(t * 21) * 0.06, 0, 0.25)
}

function poseStanding(p, t) {
  const u = p.userData
  u.legL.rotation.set(0, 0, 0)
  u.legR.rotation.set(0, 0, 0)
  u.kneeL.rotation.x = 0
  u.kneeR.rotation.x = 0
  u.armL.rotation.set(Math.sin(t * 2) * 0.05, 0, -0.12)
  u.armR.rotation.set(-Math.sin(t * 2) * 0.05, 0, 0.12)
  u.elbowL.rotation.set(-0.25, 0, 0)
  u.elbowR.rotation.set(-0.25, 0, 0)
}

function makeCat() {
  const g = new THREE.Group()
  const fur = new THREE.MeshStandardMaterial({ color: 0xe08a3c, roughness: 0.9 })
  const white = new THREE.MeshStandardMaterial({ color: 0xf5efe6, roughness: 0.9 })
  const eye = new THREE.MeshBasicMaterial({ color: 0x9cff57 })
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.12, 4, 10), fur)
  body.position.set(0, 0.13, 0)
  body.rotation.x = -0.4
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12), white)
  chest.position.set(0, 0.14, 0.07)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 16), fur)
  head.position.set(0, 0.29, 0.05)
  const earGeo = new THREE.ConeGeometry(0.03, 0.06, 4)
  const earL = new THREE.Mesh(earGeo, fur)
  earL.position.set(-0.045, 0.36, 0.04)
  const earR = earL.clone()
  earR.position.x = 0.045
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), eye)
  eyeL.position.set(-0.028, 0.3, 0.118)
  const eyeR = eyeL.clone()
  eyeR.position.x = 0.028
  const tail = new THREE.Group()
  tail.position.set(0, 0.06, -0.09)
  const tailMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.16, 4, 6), fur)
  tailMesh.position.y = 0.09
  tail.add(tailMesh)
  g.add(body, chest, head, earL, earR, eyeL, eyeR, tail)
  g.userData.tail = tail
  return g
}

function makeDust(count) {
  const pos = new Float32Array(count * 3)
  const vel = Array.from({ length: count }, () => new THREE.Vector3((Math.random() - 0.5) * 1.5, 0.5 + Math.random() * 2, (Math.random() - 0.5) * 1.5))
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xff7a33, size: 0.04, transparent: true }))
  points.visible = false
  return { points, pos, vel, count }
}

function makeScreen() {
  const canvas = document.createElement('canvas')
  canvas.width = 320
  canvas.height = 180
  const ctx = canvas.getContext('2d')
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace

  function draw(t, glitch) {
    ctx.fillStyle = '#050816'
    ctx.fillRect(0, 0, 320, 180)
    ctx.strokeStyle = '#2ee6a6'
    ctx.lineWidth = 3
    for (let i = 0; i < 9; i++) {
      for (let j = 0; j < 5; j++) {
        const h = Math.sin(i * 12.9 + j * 78.2) > 0
        const x = 20 + i * 32 - ((t * 20) % 32)
        const y = 20 + j * 30
        ctx.beginPath()
        ctx.moveTo(x, y)
        if (h) ctx.lineTo(x + 32, y)
        else ctx.lineTo(x, y + 30)
        ctx.stroke()
      }
    }
    ctx.fillStyle = '#ffd34d'
    ctx.beginPath()
    ctx.arc(160, 95 + Math.sin(t * 6) * 3, 6, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 14px monospace'
    ctx.fillText('LEVEL 99', 10, 172)
    ctx.fillText('HP ♥♥♥', 240, 172)

    if (glitch > 0) {
      const bars = Math.floor(glitch * 25)
      for (let i = 0; i < bars; i++) {
        ctx.fillStyle = `hsla(${Math.random() * 360},100%,60%,${0.3 + glitch * 0.6})`
        ctx.fillRect(0, Math.random() * 180, 320, Math.random() * 12)
      }
      const img = ctx.getImageData(0, 0, 320, 180)
      for (let i = 0; i < img.data.length; i += 4) {
        if (Math.random() < glitch * 0.4) {
          const v = Math.random() * 255
          img.data[i] = v
          img.data[i + 1] = v * 0.5
          img.data[i + 2] = 255
        }
      }
      ctx.putImageData(img, 0, 0)
      if (glitch > 0.5) {
        ctx.fillStyle = `rgba(255,255,255,${glitch - 0.5})`
        ctx.font = 'bold 22px monospace'
        ctx.fillText('ENTRE…', 120 + Math.random() * 6, 95)
      }
    }
    texture.needsUpdate = true
  }
  return { texture, draw }
}

function buildRoom() {
  const g = new THREE.Group()
  const wall = new THREE.MeshStandardMaterial({ color: 0x1b1d2b, roughness: 1 })
  const wood = new THREE.MeshStandardMaterial({ color: 0x3a2a20, roughness: 0.7 })
  const black = new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.3 })

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshStandardMaterial({ color: 0x15151c }))
  floor.rotation.x = -Math.PI / 2
  const back = new THREE.Mesh(new THREE.PlaneGeometry(10, 5), wall)
  back.position.set(0, 2.5, -1.2)
  const side = new THREE.Mesh(new THREE.PlaneGeometry(10, 5), wall)
  side.rotation.y = Math.PI / 2
  side.position.set(-2.5, 2.5, 0)

  const desk = new THREE.Mesh(new THREE.BoxGeometry(2, 0.06, 0.9), wood)
  desk.position.set(0, 0.78, -0.4)
  const legGeo = new THREE.BoxGeometry(0.06, 0.78, 0.06)
  for (const [x, z] of [[-0.95, -0.8], [0.95, -0.8], [-0.95, 0], [0.95, 0]]) {
    const leg = new THREE.Mesh(legGeo, wood)
    leg.position.set(x, 0.39, z)
    g.add(leg)
  }

  const monitor = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.72, 0.05), black)
  monitor.position.set(0, 1.3, -0.62)
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.08), black)
  stand.position.set(0, 0.95, -0.65)
  const screen = makeScreen()
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.64), new THREE.MeshBasicMaterial({ map: screen.texture }))
  screenMesh.position.set(0, 1.3, -0.594)

  const keyboard = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.03, 0.2), black)
  keyboard.position.set(0, 0.82, -0.02)
  const rgb = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.005, 0.22), new THREE.MeshBasicMaterial({ color: 0xff00aa }))
  rgb.position.set(0, 0.805, -0.02)

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.6), black)
  seat.position.set(0, 0.5, 0.65)
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 0.08), new THREE.MeshStandardMaterial({ color: 0xaa1133, roughness: 0.6 }))
  backrest.position.set(0, 1.0, 0.98)

  const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1), new THREE.MeshStandardMaterial({ color: 0x5522aa, emissive: 0x220044 }))
  poster.position.set(1.2, 2.1, -1.19)

  const ambient = new THREE.AmbientLight(0x404070, 0.6)
  const screenLight = new THREE.PointLight(0x66aaff, 6, 6, 1.5)
  screenLight.position.set(0, 1.3, -0.2)
  const lamp = new THREE.PointLight(0xffaa55, 3, 5, 1.5)
  lamp.position.set(-1.6, 2, 0.5)

  const fill = new THREE.DirectionalLight(0x8899ff, 1.2)
  fill.position.set(2, 3, 4)
  g.add(fill)
  g.add(floor, back, side, desk, monitor, stand, screenMesh, keyboard, rgb, seat, backrest, poster, ambient, screenLight, lamp)
  return { group: g, screen, screenLight, rgb }
}

function buildTunnel() {
  const g = new THREE.Group()
  const rings = []
  for (let i = 0; i < 60; i++) {
    const color = new THREE.Color().setHSL(0.5 + (i % 6) * 0.06, 1, 0.55)
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3, 0.04, 6, 6),
      new THREE.MeshBasicMaterial({ color })
    )
    ring.position.z = -i * 2
    rings.push(ring)
    g.add(ring)
  }
  const count = 1500
  const pos = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2
    const r = 1 + Math.random() * 2
    pos[i * 3] = Math.cos(a) * r
    pos[i * 3 + 1] = Math.sin(a) * r
    pos[i * 3 + 2] = -Math.random() * 200
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x66ffdd, size: 0.06 }))
  g.add(stars)
  return { group: g, rings, stars }
}

function makeMaze(size) {
  const grid = Array.from({ length: size * 2 + 1 }, () => Array(size * 2 + 1).fill(1))
  const stack = [[0, 0]]
  const seen = new Set(['0,0'])
  grid[1][1] = 0
  let seed = 7
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  while (stack.length) {
    const [x, y] = stack[stack.length - 1]
    const next = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => [x + dx, y + dy, dx, dy])
      .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < size && ny < size && !seen.has(nx + ',' + ny))
    if (!next.length) {
      stack.pop()
      continue
    }
    const [nx, ny, dx, dy] = next[Math.floor(rand() * next.length)]
    grid[y * 2 + 1 + dy][x * 2 + 1 + dx] = 0
    grid[ny * 2 + 1][nx * 2 + 1] = 0
    seen.add(nx + ',' + ny)
    stack.push([nx, ny])
  }
  const n = size * 2 + 1
  for (let y = 1; y < 6; y++) {
    for (let x = 1; x < 6; x++) {
      grid[y][x] = 0
      grid[n - 1 - y][n - 1 - x] = 0
    }
  }
  return grid
}

function makePortal() {
  const g = new THREE.Group()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  grad.addColorStop(0, '#ffffff')
  grad.addColorStop(0.25, '#c77dff')
  grad.addColorStop(0.6, '#5a189a')
  grad.addColorStop(1, 'rgba(10,0,30,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 256)
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'
  ctx.lineWidth = 3
  for (let i = 0; i < 6; i++) {
    ctx.beginPath()
    for (let a = 0; a < 12; a += 0.1) {
      const r = a * 9
      const x = 128 + Math.cos(a + i) * r
      const y = 128 + Math.sin(a + i) * r
      if (a === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.6, 48), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false }))
  const frame = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.15, 12, 48), new THREE.MeshStandardMaterial({ color: 0x9d4edd, emissive: 0x9d4edd, emissiveIntensity: 2 }))
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.2, 40, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xc77dff, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }))
  beam.position.y = 20
  const light = new THREE.PointLight(0xc77dff, 30, 20, 1.5)
  g.add(disc, frame, beam, light)
  g.userData.disc = disc
  return g
}

function makeAssistant() {
  const g = new THREE.Group()
  const cyan = new THREE.MeshBasicMaterial({ color: 0x4cf2ff, wireframe: true, transparent: true, opacity: 0.8 })
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 24), new THREE.MeshBasicMaterial({ color: 0xbff9ff }))
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 1), cyan)
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.015, 8, 64), new THREE.MeshBasicMaterial({ color: 0x4cf2ff }))
  const ring2 = ring1.clone()
  ring2.rotation.x = Math.PI / 2
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.4, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0x4cf2ff, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }))
  cone.position.y = -0.9
  cone.rotation.x = Math.PI
  const light = new THREE.PointLight(0x4cf2ff, 8, 8, 1.5)
  g.add(core, shell, ring1, ring2, cone, light)
  g.userData = { core, shell, ring1, ring2 }
  return g
}

function buildMaze() {
  const g = new THREE.Group()
  const grid = makeMaze(8)
  const cell = 2
  const n = grid.length
  const offset = (n * cell) / 2
  let walls = 0
  grid.forEach(r => r.forEach(v => (walls += v)))
  const stone = new THREE.MeshStandardMaterial({ color: 0x4a4a55, roughness: 0.95 })
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(cell, 3, cell), stone, walls)
  const m = new THREE.Matrix4()
  let k = 0
  const torches = []
  grid.forEach((row, y) =>
    row.forEach((v, x) => {
      if (!v) return
      const px = x * cell - offset + cell / 2
      const pz = y * cell - offset + cell / 2
      m.makeTranslation(px, 1.5, pz)
      mesh.setMatrixAt(k++, m)
      if ((x * 7 + y * 3) % 11 === 0) torches.push([px, pz])
    })
  )
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(n * cell, n * cell), new THREE.MeshStandardMaterial({ color: 0x23202a, roughness: 1 }))
  floor.rotation.x = -Math.PI / 2
  g.add(mesh, floor, new THREE.AmbientLight(0x404070, 1.2), new THREE.HemisphereLight(0x8888ff, 0x221111, 0.6))

  const flames = []
  for (const [x, z] of torches.slice(0, 10)) {
    const light = new THREE.PointLight(0xff8833, 4, 6, 1.5)
    light.position.set(x, 2.4, z)
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffaa33 }))
    flame.position.copy(light.position)
    g.add(light, flame)
    flames.push(light)
  }

  const gridPos = (gx, gy) => new THREE.Vector3(gx * cell - offset + cell / 2, 0, gy * cell - offset + cell / 2)
  const start = gridPos(3, 3)
  const exit = gridPos(n - 4, n - 4)

  const assistant = makeAssistant()
  g.add(assistant)
  const portal = makePortal()
  portal.position.copy(exit).setY(1.8)
  g.add(portal)

  return { group: g, start, exit, assistant, portal, flames }
}

function makeOverlay(container) {
  const wrap = document.createElement('div')
  wrap.style.cssText = 'position:absolute;inset:0;pointer-events:none;font-family:system-ui,sans-serif;color:#fff'
  const flash = document.createElement('div')
  flash.style.cssText = 'position:absolute;inset:0;background:#fff;opacity:0'
  const fade = document.createElement('div')
  fade.style.cssText = 'position:absolute;inset:0;background:#000;opacity:1'
  const bars = document.createElement('div')
  bars.style.cssText = 'position:absolute;inset:0;border-top:9vh solid #000;border-bottom:9vh solid #000'
  const sub = document.createElement('div')
  sub.style.cssText = 'position:absolute;left:50%;bottom:12vh;transform:translateX(-50%);max-width:80%;text-align:center;font-size:clamp(16px,2.2vw,26px);text-shadow:0 2px 6px #000;line-height:1.4'
  const title = document.createElement('div')
  title.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;opacity:0;letter-spacing:.3em;text-shadow:0 0 30px #c77dff'
  title.innerHTML = '<div style="font-size:clamp(40px,8vw,110px);font-weight:800">LE MANOIR</div><div style="font-size:clamp(14px,1.6vw,20px);letter-spacing:.5em;margin-top:1em;opacity:.8">TROUVE LE PORTAIL</div>'
  const skip = document.createElement('button')
  skip.textContent = 'Passer ▸'
  skip.style.cssText = 'position:absolute;right:24px;bottom:calc(9vh + 16px);pointer-events:auto;background:rgba(0,0,0,.5);color:#fff;border:1px solid #fff5;padding:8px 16px;border-radius:6px;cursor:pointer;font-size:14px'
  wrap.append(flash, bars, sub, title, fade, skip)
  container.appendChild(wrap)
  return { wrap, flash, fade, sub, title, skip }
}

function speak(line) {
  if (!('speechSynthesis' in window)) return
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(line.text)
  u.lang = 'fr-FR'
  u.pitch = line.pitch
  u.rate = 1
  const voice = speechSynthesis.getVoices().find(v => v.lang.startsWith('fr'))
  if (voice) u.voice = voice
  speechSynthesis.speak(u)
}

export async function playIntro(container, options = {}) {
  const onEnd = options.onEnd || (() => {})
  const startAt = options.startAt || 0
  const withSound = options.sound !== false

  if (getComputedStyle(container).position === 'static') container.style.position = 'relative'
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(container.clientWidth, container.clientHeight)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  container.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(50, container.clientWidth / container.clientHeight, 0.05, 300)
  const ui = makeOverlay(container)

  const room = buildRoom()
  const tunnel = buildTunnel()
  const maze = buildMaze()
  const player = makePlayer()
  scene.add(room.group, tunnel.group, maze.group, player)

  const swirlCount = 600
  const swirlPos = new Float32Array(swirlCount * 3)
  const swirlSeed = Array.from({ length: swirlCount }, () => [Math.random() * Math.PI * 2, 0.3 + Math.random() * 2, Math.random()])
  const swirlGeo = new THREE.BufferGeometry()
  swirlGeo.setAttribute('position', new THREE.BufferAttribute(swirlPos, 3))
  const swirl = new THREE.Points(swirlGeo, new THREE.PointsMaterial({ color: 0x7af7ff, size: 0.025, transparent: true }))
  scene.add(swirl)

  const cat = makeCat()
  const dust = makeDust(500)
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 1, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xff2244, transparent: true, opacity: 0.9 }))
  const scorch = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.7 }))
  scorch.rotation.x = -Math.PI / 2
  scene.add(cat, dust.points, beam, scorch)
  const deskCat = new THREE.Vector3(0.75, 0.81, -0.3)
  const catSpot = maze.start.clone().add(new THREE.Vector3(0.9, 0, -0.3))
  scorch.position.copy(catSpot).setY(0.01)
  const cyan = new THREE.Color(0x4cf2ff)
  const red = new THREE.Color(0xff2244)
  let zapped = false

  const screenPos = new THREE.Vector3(0, 1.3, -0.6)
  const seatPos = new THREE.Vector3(0, -0.2, 0.62)
  const lookAt = new THREE.Vector3()

  if (withSound) await initMusic()

  let phase = null
  let lineIndex = LINES.findIndex(l => l.at >= startAt)
  if (lineIndex < 0) lineIndex = LINES.length
  let finished = false
  let typing = null

  function showLine(line) {
    clearInterval(typing)
    let i = 0
    ui.sub.innerHTML = ''
    const color = line.who === 'Lyra' ? '#4cf2ff' : '#ffd34d'
    typing = setInterval(() => {
      i++
      ui.sub.innerHTML = `<b style="color:${color}">${line.who} :</b> ${line.text.slice(0, i)}`
      if (i >= line.text.length) clearInterval(typing)
    }, 28)
    if (withSound) speak(line)
  }

  function enter(name) {
    phase = name
    room.group.visible = ['room', 'glitch', 'suck'].includes(name)
    tunnel.group.visible = name === 'tunnel'
    maze.group.visible = ['fall', 'assistant', 'portal'].includes(name)
    swirl.visible = name === 'suck'
    player.visible = name !== 'tunnel'
    cat.visible = name !== 'tunnel' && name !== 'portal'
    beam.visible = false
    scorch.visible = name === 'portal'
    if (name === 'tunnel') {
      scene.background = new THREE.Color(0x02010a)
      scene.fog = new THREE.Fog(0x02010a, 10, 80)
    } else if (maze.group.visible) {
      scene.background = new THREE.Color(0x07060d)
      scene.fog = new THREE.FogExp2(0x07060d, 0.035)
    } else {
      scene.background = new THREE.Color(0x05050a)
      scene.fog = null
    }
    if (withSound) playTrack(MUSIC[name])
  }

  function finish() {
    if (finished) return
    finished = true
    renderer.setAnimationLoop(null)
    clearInterval(typing)
    if (withSound) {
      stopMusic()
      if ('speechSynthesis' in window) speechSynthesis.cancel()
    }
    window.removeEventListener('resize', resize)
    renderer.dispose()
    container.removeChild(renderer.domElement)
    container.removeChild(ui.wrap)
    onEnd()
  }
  ui.skip.onclick = finish

  function resize() {
    camera.aspect = container.clientWidth / container.clientHeight
    camera.updateProjectionMatrix()
    renderer.setSize(container.clientWidth, container.clientHeight)
  }
  window.addEventListener('resize', resize)

  const t0 = performance.now() / 1000 - startAt

  function update() {
    const t = performance.now() / 1000 - t0
    const current = PHASES.find(p => t >= p.start && t < p.end)
    if (!current) return finish()
    if (current.name !== phase) enter(current.name)
    const k = (t - current.start) / (current.end - current.start)

    while (lineIndex < LINES.length && t >= LINES[lineIndex].at) showLine(LINES[lineIndex++])

    ui.fade.style.opacity = t < 2 ? 1 - t / 2 : 0
    ui.flash.style.opacity = 0
    ui.flash.style.background = '#fff'
    ui.title.style.opacity = 0
    cat.userData.tail.rotation.z = Math.sin(t * 3) * 0.5

    if (phase === 'room' || phase === 'glitch') {
      const glitch = phase === 'glitch' ? smooth(k) : 0
      room.screen.draw(t, glitch)
      room.screenLight.intensity = 6 + glitch * Math.random() * 20
      room.screenLight.color.setHSL(phase === 'glitch' ? Math.random() : 0.6, 0.8, 0.6)
      room.rgb.material.color.setHSL((t * 0.2) % 1, 1, 0.5)
      player.position.copy(seatPos)
      player.rotation.set(0, Math.PI, 0)
      player.scale.setScalar(1)
      poseSitting(player, t)
      cat.position.copy(deskCat)
      cat.rotation.set(0, 0.9, 0)
      cat.scale.setScalar(1.2)
      if (phase === 'room') {
        const a = smooth(k)
        camera.position.set(mix(2.4, 1.0, a), mix(2.3, 1.75, a), mix(3.2, 1.7, a))
        lookAt.set(0, 1.2, -0.3)
      } else {
        const shake = glitch * 0.03
        player.userData.armL.rotation.x = mix(-0.7, -1.6, glitch)
        player.userData.armR.rotation.x = mix(-0.7, -1.6, glitch)
        player.userData.elbowL.rotation.x = mix(-0.85, 0, glitch)
        player.userData.elbowR.rotation.x = mix(-0.85, 0, glitch)
        camera.position.set(mix(1.0, 0.8, glitch) + (Math.random() - 0.5) * shake, 1.7 + (Math.random() - 0.5) * shake, mix(1.7, 1.4, glitch))
        lookAt.set(0, 1.25, -0.5)
      }
    }

    if (phase === 'suck') {
      const a = smooth(k)
      room.screen.draw(t, 1)
      room.screenLight.intensity = 10 + a * 60
      player.position.lerpVectors(seatPos, screenPos, a)
      player.position.y += Math.sin(a * Math.PI) * 0.4 - a * 0.6
      player.rotation.set(a * 1.5, Math.PI + a * 8, a * 3)
      player.scale.setScalar(mix(1, 0.05, a * a))
      player.userData.armL.rotation.x = -2.5
      player.userData.armR.rotation.x = -2.5
      player.userData.elbowL.rotation.x = 0
      player.userData.elbowR.rotation.x = 0
      const c = smooth((k - 0.15) / 0.85)
      cat.position.lerpVectors(deskCat, screenPos, c)
      cat.rotation.set(c * 6, c * 9, 0)
      cat.scale.setScalar(mix(1.2, 0.05, c * c))
      for (let i = 0; i < swirlCount; i++) {
        const [ang, r, off] = swirlSeed[i]
        const p = (off + t * 0.6) % 1
        const rr = r * (1 - p)
        swirlPos[i * 3] = screenPos.x + Math.cos(ang + p * 10) * rr
        swirlPos[i * 3 + 1] = screenPos.y + Math.sin(ang + p * 10) * rr * 0.6
        swirlPos[i * 3 + 2] = screenPos.z + (1 - p) * 2.5
      }
      swirlGeo.attributes.position.needsUpdate = true
      camera.position.set(mix(0.8, 0, a), mix(1.7, 1.3, a), mix(1.4, -0.3, a * a))
      lookAt.copy(screenPos)
      ui.flash.style.opacity = smooth((k - 0.8) / 0.2)
    }

    if (phase === 'tunnel') {
      const speed = 25
      camera.position.set(Math.sin(t * 1.3) * 0.4, Math.cos(t * 1.1) * 0.4, -(t - 20) * speed)
      lookAt.set(Math.sin(t) * 2, Math.cos(t * 0.8) * 2, camera.position.z - 20)
      tunnel.rings.forEach((r, i) => {
        r.rotation.z = t * (i % 2 ? 1 : -1) * 0.4
        if (r.position.z > camera.position.z + 2) r.position.z -= 120
      })
      ui.flash.style.opacity = Math.max(1 - k * 4, smooth((k - 0.85) / 0.15))
    }

    if (maze.group.visible) {
      maze.flames.forEach((f, i) => (f.intensity = 4 + Math.sin(t * 13 + i) * 0.8 + Math.random() * 0.5))
      const as = maze.assistant
      as.userData.shell.rotation.y = t * 0.8
      as.userData.ring1.rotation.y = t * 1.5
      as.userData.ring2.rotation.z = t * 1.2
      as.userData.core.scale.setScalar(1 + Math.sin(t * 8) * 0.08)
      maze.portal.userData.disc.rotation.z = -t * 1.5
      maze.portal.lookAt(camera.position.x, 1.8, camera.position.z)
    }

    if (phase === 'fall') {
      const a = clamp01(k / 0.6)
      player.scale.setScalar(1)
      player.position.copy(maze.start).setY(mix(14, 0, a * a))
      player.rotation.set(a < 1 ? t * 3 : 0, 0, 0)
      poseStanding(player, t)
      if (a < 1) {
        player.userData.armL.rotation.z = -2.5
        player.userData.armR.rotation.z = 2.5
      }
      const land = a >= 1 ? Math.max(0, 1 - (k - 0.6) / 0.15) : 0
      camera.position.copy(maze.start).add(new THREE.Vector3(3, 2.2 + land * (Math.random() - 0.5) * 0.3, 3))
      lookAt.copy(player.position).setY(player.position.y + 1)
      maze.assistant.visible = false
      const c = clamp01((k - 0.1) / 0.6)
      cat.scale.setScalar(1.5)
      cat.position.copy(catSpot).setY(mix(14, 0, c * c))
      cat.rotation.set(c < 1 ? t * 4 : 0, c < 1 ? t * 2 : -2.2, 0)
      ui.flash.style.opacity = Math.max(0, 1 - k * 3)
    }

    if (phase === 'assistant') {
      player.position.copy(maze.start)
      player.rotation.set(0, t < 64 ? Math.PI * 0.25 : Math.PI * 0.5, 0)
      poseStanding(player, t)
      const appear = smooth((t - 30) / 3)
      const as = maze.assistant
      as.visible = true
      as.scale.setScalar(Math.max(0.001, appear))
      as.position.copy(maze.start).add(new THREE.Vector3(1.1, 1.9 + Math.sin(t * 2) * 0.1, 1.1))
      const angry = t > 61.5 && t < 70
      const col = angry ? red : cyan
      as.userData.core.material.color.copy(angry ? new THREE.Color(0xffc0c8) : new THREE.Color(0xbff9ff))
      as.userData.shell.material.color.copy(col)
      as.userData.ring1.material.color.copy(col)
      as.children.forEach(o => o.isLight && o.color.copy(col))

      if (!zapped) {
        cat.visible = true
        cat.position.copy(catSpot)
        cat.rotation.set(0, -2.2, 0)
      }
      if (!zapped && t >= ZAP_AT) {
        zapped = true
        cat.visible = false
        dust.points.visible = true
        for (let i = 0; i < dust.count; i++) {
          dust.pos[i * 3] = catSpot.x + (Math.random() - 0.5) * 0.25
          dust.pos[i * 3 + 1] = Math.random() * 0.4
          dust.pos[i * 3 + 2] = catSpot.z + (Math.random() - 0.5) * 0.25
        }
        if (withSound) playTrack('threat')
      }
      const sinceZap = t - ZAP_AT
      if (sinceZap > -0.6 && sinceZap < 0.5) {
        const from = as.position
        const to = catSpot.clone().setY(0.15)
        beam.visible = Math.random() > 0.2
        beam.position.lerpVectors(from, to, 0.5)
        beam.scale.set(1 + Math.random(), from.distanceTo(to), 1 + Math.random())
        beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize())
      } else {
        beam.visible = false
      }
      if (zapped) {
        scorch.visible = true
        const dt = 1 / 60
        for (let i = 0; i < dust.count; i++) {
          const v = dust.vel[i]
          dust.pos[i * 3] += v.x * dt
          dust.pos[i * 3 + 1] += v.y * dt
          dust.pos[i * 3 + 2] += v.z * dt
        }
        dust.points.geometry.attributes.position.needsUpdate = true
        dust.points.material.opacity = Math.max(0, 1 - sinceZap / 3)
        if (sinceZap < 0.4) {
          ui.flash.style.background = '#ff2244'
          ui.flash.style.opacity = 0.6 * (1 - sinceZap / 0.4)
        }
      }

      if (t < 58) {
        const orbit = mix(-0.6, 0.6, smooth((t - 30) / 28))
        camera.position.copy(maze.start).add(new THREE.Vector3(Math.cos(orbit + 3.9) * 2.6, 1.9, Math.sin(orbit + 3.9) * 2.6))
        lookAt.lerpVectors(player.position.clone().setY(1.5), as.position, 0.6)
      } else if (t < 64.5) {
        camera.position.copy(maze.start).add(new THREE.Vector3(-2.2, 1.7, -1.6))
        lookAt.copy(maze.start).add(new THREE.Vector3(0.7, 1, 0.2))
      } else if (t < 68) {
        const shake = sinceZap > 0 && sinceZap < 0.6 ? 0.05 : 0
        camera.position.copy(catSpot).add(new THREE.Vector3(-0.2 + (Math.random() - 0.5) * shake, 1.0, -1.5))
        lookAt.copy(catSpot).setY(0.6)
      } else {
        const p = smooth((t - 68) / 3)
        camera.position.copy(maze.start).add(new THREE.Vector3(-2.2, 1.9 + p * 2, -1.6))
        lookAt.lerpVectors(as.position, maze.portal.position, p)
      }
    }

    if (phase === 'portal') {
      const a = smooth(k / 0.7)
      dust.points.visible = false
      player.position.copy(maze.start)
      poseStanding(player, t)
      maze.assistant.visible = true
      const from = maze.start.clone().add(new THREE.Vector3(1, 4, 2))
      const to = maze.exit.clone().add(new THREE.Vector3(4, 5, 6))
      camera.position.lerpVectors(from, to, a)
      lookAt.copy(maze.portal.position)
      ui.title.style.opacity = smooth((k - 0.35) / 0.2)
      ui.fade.style.opacity = smooth((k - 0.85) / 0.15)
      ui.sub.style.opacity = 1 - smooth(k * 3)
    } else {
      ui.sub.style.opacity = 1
    }

    camera.lookAt(lookAt)
    if (phase === 'tunnel') camera.rotateZ(t * 0.3)
    renderer.render(scene, camera)
  }

  renderer.setAnimationLoop(update)
  return { stop: finish }
}
