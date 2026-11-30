import { initStrudel, evaluate, hush } from '@strudel/web'

const tracks = {
  room: `
stack(
  note("<[c3,e3,g3,b3] [a2,c3,e3,g3] [f2,a2,c3,e3] [g2,b2,d3,f3]>").s("triangle").lpf(900).attack(.2).release(1).gain(.25).room(.6),
  note("c5 e5 g5 b5 a5 g5 e5 d5").s("sine").gain(.08).delay(.4).slow(2),
  s("white*8").decay(.02).sustain(0).gain(.06).degradeBy(.5).hpf(4000)
)`,
  glitch: `
stack(
  note("c2 c#2 c2 [c#2 d2]").s("sawtooth").lpf(sine.range(200, 3000).fast(4)).crush(5).gain(.3),
  s("white*16").decay(.03).sustain(0).gain(.12).degradeBy(.6).coarse(6),
  note("c6 ~ f#6 ~").s("square").gain(.05).fast(2).crush(3)
)`,
  suck: `
stack(
  note("c2 g2 c3 g3 c4 g4 c5 g5").s("sawtooth").fast(2).lpf(3000).gain(.18).room(.8),
  s("pink").lpf(saw.range(200, 9000).slow(2)).gain(.25),
  note("c1").s("sine").gain(.5)
)`,
  tunnel: `
stack(
  note("c2 c2 c3 c2 eb2 c2 bb1 c2").s("sawtooth").lpf(700).fast(2).gain(.3),
  note("c4 eb4 g4 bb4").s("square").fast(4).lpf(2500).gain(.07).delay(.3),
  note("c1*4").s("sine").decay(.15).sustain(0).gain(.8),
  s("white*8").decay(.03).sustain(0).hpf(6000).gain(.08)
)`,
  maze: `
stack(
  note("<c2 ab1 f1 g1>").s("sawtooth").lpf(400).attack(1).release(2).gain(.22).room(.9),
  note("g5 ~ ~ eb6 ~ ~ ~ ~").s("sine").gain(.06).delay(.5).slow(2),
  note("<[c4,eb4,g4] [ab3,c4,eb4] [f3,ab3,c4] [g3,b3,d4]>").s("triangle").attack(1).release(2).gain(.08).room(.9)
)`,
  threat: `
stack(
  note("<c1 c#1>").s("sawtooth").lpf(300).gain(.35).room(.9),
  note("c4 ~ ~ ~ c#4 ~ ~ ~").s("square").crush(4).gain(.06).slow(2),
  note("c1*2").s("sine").decay(.4).sustain(0).gain(.6)
)`,
  portal: `
stack(
  note("<[c4,eb4,g4,c5] [ab3,c4,eb4,ab4] [bb3,d4,f4,bb4] [g3,b3,d4,g4]>").s("sawtooth").lpf(1800).attack(.4).release(1.5).gain(.15).room(.9),
  note("c2 ~ c2 ~ ab1 ~ bb1 ~").s("sawtooth").lpf(500).gain(.3),
  note("c1*2").s("sine").decay(.3).sustain(0).gain(.7)
)`
}

let ready = false

export async function initMusic() {
  try {
    await initStrudel()
    ready = true
  } catch (e) {
    ready = false
  }
}

export function playTrack(name) {
  if (ready && tracks[name]) evaluate(tracks[name])
}

export function stopMusic() {
  if (ready) hush()
}
