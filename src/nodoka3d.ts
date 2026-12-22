// Das Maskottchen als 3D-Modell (three.js). Die Form kommt aus dem Logo
// (tools/logo/nodoka.svg), hier in Hundertstel der Logo-Maße und um den Mittelpunkt
// des Onigiri verschoben. Wird erst auf dem Startbildschirm geladen.
import {
  BackSide,
  BufferGeometry,
  CapsuleGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/** Dauer einer Runde in Sekunden: winken → blinzeln → umschauen → zwinkern → blinzeln */
export const RUNDE = 14

const REIS = '#fffefb'
const KONTUR = '#2a4437'
const KONTUR_BREITE = 0.075

// ---------------------------------------------------------------------------
// Körper: Umriss als Abstand vom Mittelpunkt je Winkel, zur Mitte hin gewölbt
// ---------------------------------------------------------------------------

const MITTE = [512, 545]
const TIEFE = 1.75
/** Kleiner = bauchiger */
const WOELBUNG = 0.62
const WINKEL = 360

const UMRISS: number[][] = [
  [512, 206, 592, 206, 642, 256, 692, 344],
  [692, 344, 731, 415, 771, 485, 810, 556],
  [810, 556, 874, 676, 810, 794, 684, 794],
  [684, 794, 570, 794, 454, 794, 340, 794],
  [340, 794, 214, 794, 150, 676, 214, 556],
  [214, 556, 253, 485, 293, 415, 332, 344],
  [332, 344, 382, 256, 432, 206, 512, 206],
]

const RADIEN = (() => {
  const punkte: [number, number][] = []
  for (const [x0, y0, x1, y1, x2, y2, x3, y3] of UMRISS)
    for (let i = 0; i < 80; i++) {
      const t = i / 80
      const s = 1 - t
      const x = s * s * s * x0 + 3 * s * s * t * x1 + 3 * s * t * t * x2 + t * t * t * x3 - MITTE[0]
      const y = MITTE[1] - (s * s * s * y0 + 3 * s * s * t * y1 + 3 * s * t * t * y2 + t * t * t * y3)
      punkte.push([Math.atan2(y, x), Math.hypot(x, y) / 100])
    }
  const roh = Array.from({ length: WINKEL }, (_, i) => {
    const w = (i / WINKEL) * 2 * Math.PI - Math.PI
    let best = punkte[0]
    for (const p of punkte) if (Math.abs(p[0] - w) < Math.abs(best[0] - w)) best = p
    return best[1]
  })
  // Glätten macht die geraden Seiten etwas rundlicher
  return roh.map((_, i) => {
    let summe = 0
    for (let k = -12; k <= 12; k++) summe += roh[(i + k + WINKEL) % WINKEL]
    return summe / 25
  })
})()

function radius(winkel: number): number {
  const i = (((winkel + Math.PI) / (2 * Math.PI)) * WINKEL + WINKEL) % WINKEL
  const a = Math.floor(i) % WINKEL
  return RADIEN[a] + (RADIEN[(a + 1) % WINKEL] - RADIEN[a]) * (i - Math.floor(i))
}

/** Vordere Oberfläche an der Stelle x/y */
function tiefeBei(x: number, y: number): number {
  const anteil = Math.min(1, Math.hypot(x, y) / radius(Math.atan2(y, x)))
  return TIEFE * Math.sqrt(1 - Math.pow(anteil, 2 / WOELBUNG))
}

function aufKoerper(x: number, y: number, abstand = 0): Vector3 {
  return new Vector3(x, y, tiefeBei(x, y)).addScaledVector(senkrechte(x, y), abstand)
}

function senkrechte(x: number, y: number): Vector3 {
  const e = 0.02
  return new Vector3(tiefeBei(x - e, y) - tiefeBei(x + e, y), tiefeBei(x, y - e) - tiefeBei(x, y + e), 2 * e).normalize()
}

/** Gitter aus Punkten zu einer Fläche verbinden */
function gitter(spalten: number, zeilen: number, punkt: (u: number, v: number) => Vector3): BufferGeometry {
  const orte: number[] = []
  const uv: number[] = []
  const ecken: number[] = []
  for (let j = 0; j <= zeilen; j++) for (let i = 0; i <= spalten; i++) {
      orte.push(...punkt(i / spalten, j / zeilen).toArray())
      uv.push(i / spalten, 1 - j / zeilen)
    }
  for (let j = 0; j < zeilen; j++)
    for (let i = 0; i < spalten; i++) {
      const a = j * (spalten + 1) + i
      const b = a + spalten + 1
      ecken.push(a, b, a + 1, b, b + 1, a + 1)
    }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(orte, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  g.setIndex(ecken)
  g.computeVertexNormals()
  return g
}

function koerperForm(): BufferGeometry {
  const g = gitter(180, 90, (u, v) => {
    const w = u * 2 * Math.PI
    const h = Math.PI / 2 - v * Math.PI
    const r = radius(Math.atan2(Math.sin(w), Math.cos(w))) * Math.pow(Math.max(0, Math.cos(h)), WOELBUNG)
    return new Vector3(Math.cos(w) * r, Math.sin(w) * r, Math.sin(h) * TIEFE)
  })
  // Muster und Wangen liegen von vorn auf dem Körper
  const p = g.getAttribute('position')
  const uv = g.getAttribute('uv')
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / FELD + 0.5, p.getY(i) / FELD + 0.5)
  // Naht schließen: erste und letzte Spalte bekommen dieselbe Senkrechte
  const n = g.getAttribute('normal')
  for (let j = 0; j <= 90; j++) {
    const a = j * 181
    const v = new Vector3().fromBufferAttribute(n, a).add(new Vector3().fromBufferAttribute(n, a + 180)).normalize()
    n.setXYZ(a, v.x, v.y, v.z)
    n.setXYZ(a + 180, v.x, v.y, v.z)
  }
  return g
}

/** So breit und hoch ist der Ausschnitt, den die Muster des Körpers abdecken */
const FELD = 8

const ALGE_OBEN = -0.95
const ALGE_BREITE = 1.55

/** Algenblatt: liegt vorn an, läuft unten herum und hinten wieder hoch */
function algenForm(dicke: number, ueberstand = 0): BufferGeometry {
  return gitter(48, 96, (u, v) => {
    const quer = u * 2 - 1
    // Ränder liegen auf dem Reis, dazwischen steht das Blatt etwas ab
    const rand = Math.min(1, Math.min(u, 1 - u) * 24, Math.min(v, 1 - v) * 40)
    // obere Ecken abrunden
    const zumRand = Math.min(v, 1 - v) * 9
    const schmaler = zumRand < 1 ? 0.22 * (1 - Math.sqrt(1 - (1 - zumRand) ** 2)) : 0
    const x = quer * (ALGE_BREITE + ueberstand - schmaler)
    let unten = -1
    while (Math.hypot(x, unten) < radius(Math.atan2(unten, x))) unten -= 0.01
    const y = ALGE_OBEN + ueberstand + (unten - ALGE_OBEN - ueberstand) * Math.sin(v * Math.PI)
    const raus = dicke * rand - 0.02
    const z = tiefeBei(x, y)
    const n = senkrechte(x, Math.max(y, unten + 0.05))
    const vorn = v <= 0.5 ? 1 : -1
    const tief = Math.sin(v * Math.PI) ** 8
    return new Vector3(x, y - raus * tief + n.y * raus * (1 - tief), vorn * (z + n.z * raus))
  })
}

// ---------------------------------------------------------------------------
// Oberflächen: kleine gezeichnete Muster statt Bilddateien
// ---------------------------------------------------------------------------

/** Zufall mit festem Start, damit das Maskottchen immer gleich aussieht */
function zufall(start: number) {
  let s = start
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

function muster(breite: number, malen: (c: CanvasRenderingContext2D, b: number) => void): CanvasTexture {
  const flaeche = document.createElement('canvas')
  flaeche.width = flaeche.height = breite
  malen(flaeche.getContext('2d')!, breite)
  const m = new CanvasTexture(flaeche)
  m.anisotropy = 4
  return m
}

/** Reiskörner als sanftes Relief */
function reisRelief(): CanvasTexture {
  const z = zufall(7)
  return muster(1024, (c, b) => {
    c.fillStyle = '#707070'
    c.fillRect(0, 0, b, b)
    for (let i = 0; i < 2600; i++) {
      c.save()
      c.translate(z() * b, z() * b)
      c.rotate(z() * Math.PI)
      c.scale(1, 0.48)
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 25)
      g.addColorStop(0, 'rgba(255,255,255,.75)')
      g.addColorStop(0.6, 'rgba(205,205,205,.6)')
      g.addColorStop(0.88, 'rgba(70,70,70,.4)')
      g.addColorStop(1, 'rgba(70,70,70,0)')
      c.fillStyle = g
      c.beginPath()
      c.arc(0, 0, 25, 0, 7)
      c.fill()
      c.restore()
    }
  })
}

const WANGEN = { x: 2, y: -0.5 }

/** Grundfarbe mit weich aufgetragenen Wangen */
function reisFarbe(): CanvasTexture {
  const m = muster(1024, (c, b) => {
    c.fillStyle = REIS
    c.fillRect(0, 0, b, b)
    for (const s of [-1, 1]) {
      c.save()
      c.translate((0.5 + (s * WANGEN.x) / FELD) * b, (0.5 - WANGEN.y / FELD) * b)
      c.scale(1, 0.78)
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 76)
      g.addColorStop(0, 'rgba(255,128,108,.95)')
      g.addColorStop(0.55, 'rgba(255,138,118,.8)')
      g.addColorStop(1, 'rgba(255,150,130,0)')
      c.fillStyle = g
      c.fillRect(-76, -76, 152, 152)
      c.restore()
    }
  })
  m.colorSpace = SRGBColorSpace
  return m
}

/** Geröstetes Nori: faserig, mit helleren Stellen und Flecken */
function algenMuster(farbig: boolean): CanvasTexture {
  const z = zufall(23)
  const m = muster(512, (c, b) => {
    c.fillStyle = farbig ? '#234f38' : '#808080'
    c.fillRect(0, 0, b, b)
    for (let i = 0; i < 2600; i++) {
      const hell = z() > 0.5
      const kraft = 0.08 + z() * 0.2
      c.strokeStyle = farbig
        ? hell ? `rgba(104,168,112,${kraft})` : `rgba(14,44,30,${kraft})`
        : hell ? `rgba(255,255,255,${kraft})` : `rgba(0,0,0,${kraft})`
      c.lineWidth = 1 + z() * 3
      const x = z() * b
      const y = z() * b
      const w = z() * Math.PI
      const l = 8 + z() * 26
      c.beginPath()
      c.moveTo(x, y)
      c.quadraticCurveTo(x + z() * 14 - 7, y + z() * 14 - 7, x + Math.cos(w) * l, y + (Math.sin(w) * l) / 2)
      c.stroke()
    }
  })
  m.wrapS = m.wrapT = RepeatWrapping
  m.repeat.set(1, 2)
  if (farbig) m.colorSpace = SRGBColorSpace
  return m
}

/** Weicher Schatten auf dem Boden */
function bodenSchatten(): CanvasTexture {
  return muster(256, (c, b) => {
    const g = c.createRadialGradient(b / 2, b / 2, 0, b / 2, b / 2, b / 2)
    g.addColorStop(0, 'rgba(18,52,36,.55)')
    g.addColorStop(0.45, 'rgba(18,52,36,.32)')
    g.addColorStop(1, 'rgba(18,52,36,0)')
    c.fillStyle = g
    c.fillRect(0, 0, b, b)
  })
}

// ---------------------------------------------------------------------------
// Bewegung
// ---------------------------------------------------------------------------

const weich = (t: number) => t * t * (3 - 2 * t)

/** Wert aus einer Liste [Sekunde, Wert], dazwischen weich */
function verlauf(t: number, punkte: [number, number][]): number {
  if (t <= punkte[0][0]) return punkte[0][1]
  for (let i = 1; i < punkte.length; i++) {
    const [t0, w0] = punkte[i - 1]
    const [t1, w1] = punkte[i]
    if (t <= t1) return w0 + (w1 - w0) * weich((t - t0) / (t1 - t0))
  }
  return punkte[punkte.length - 1][1]
}

const DREHUNG: [number, number][] = [[0, 0], [1, 0], [1.8, -0.2], [4, -0.2], [4.8, 0], [6.6, 0], [7.3, -0.5], [8.1, -0.5], [9, 0.5], [9.8, 0.5], [10.6, 0], [14, 0]]
const NEIGUNG: [number, number][] = [[0, 0], [1, 0], [1.8, 0.09], [4, 0.09], [4.8, 0], [10.6, 0], [11.1, -0.1], [12, -0.1], [12.6, 0], [14, 0]]
/** Kleiner Hüpfer vor dem Winken: erst in die Knie, dann hoch */
const HUEPFER: [number, number][] = [[0, 0], [0.7, 0], [0.95, -1], [1.25, 1], [1.55, -0.55], [1.85, 0], [14, 0]]
/** Offener, lachender Mund beim Winken */
const MUND: [number, number][] = [[0, 0], [1.2, 0], [1.5, 1], [3.9, 1], [4.3, 0], [14, 0]]
const ARM: [number, number][] = [[0, 0], [1, 0], [1.7, 2.15], [2.05, 1.65], [2.4, 2.2], [2.75, 1.65], [3.1, 2.2], [3.45, 1.65], [3.8, 2.1], [4.6, 0], [14, 0]]
/** 1 = offen, 0 = zu */
const LINKS: [number, number][] = [[0, 1], [5.6, 1], [5.7, 0.08], [5.8, 1], [13, 1], [13.1, 0.08], [13.2, 1], [14, 1]]
const RECHTS: [number, number][] = [[0, 1], [5.6, 1], [5.7, 0.08], [5.8, 1], [11, 1], [11.12, 0], [11.9, 0], [12.02, 1], [13, 1], [13.1, 0.08], [13.2, 1], [14, 1]]

// ---------------------------------------------------------------------------
// Aufbau
// ---------------------------------------------------------------------------

export interface Nodoka3d {
  /** Bild zum Zeitpunkt t (Sekunden) zeichnen */
  zeigen: (t: number) => void
  ende: () => void
}

/** Baut das Modell in die Zeichenfläche. Wirft einen Fehler, wenn das Gerät kein WebGL kann. */
export function nodokaBauen(flaeche: HTMLCanvasElement, groesse: number, dichte: number): Nodoka3d {
  const renderer = new WebGLRenderer({ canvas: flaeche, alpha: true, antialias: true })
  renderer.setPixelRatio(dichte)
  renderer.setSize(groesse, groesse, false)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap

  renderer.toneMapping = NeutralToneMapping
  renderer.toneMappingExposure = 1.06

  const szene = new Scene()
  const kamera = new PerspectiveCamera(27.5, 1, 1, 60)
  kamera.position.set(0, 1.3, 20)
  kamera.lookAt(0, -0.05, 0)

  // Weiches Studiolicht aus einer Umgebung, dazu eine Sonne für Schatten und eine Lichtkante von hinten
  const pmrem = new PMREMGenerator(renderer)
  const umgebung = pmrem.fromScene(new RoomEnvironment(), 0.04)
  szene.environment = umgebung.texture
  szene.environmentIntensity = 0.5
  const sonne = new DirectionalLight('#fff8ee', 2.5)
  sonne.position.set(-5, 8, 9)
  sonne.castShadow = true
  sonne.shadow.mapSize.set(1024, 1024)
  sonne.shadow.radius = 6
  sonne.shadow.bias = -0.003
  sonne.shadow.normalBias = 0.1
  Object.assign(sonne.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 30 })
  szene.add(sonne)
  const kante = new DirectionalLight('#d8fff0', 1.4)
  kante.position.set(7, 3, -5)
  szene.add(kante)

  const relief = reisRelief()
  const glatt = { roughness: 0.62, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new Color('#fff3ea') }
  const reis = new MeshPhysicalMaterial({ map: reisFarbe(), bumpMap: relief, bumpScale: 1.1, ...glatt })
  const glieder = new MeshPhysicalMaterial({ color: REIS, ...glatt })
  const alge = new MeshPhysicalMaterial({
    map: algenMuster(true),
    bumpMap: algenMuster(false),
    bumpScale: 1.4,
    roughness: 0.48,
    clearcoat: 0.25,
    clearcoatRoughness: 0.45,
  })
  // Augen fast matt: Glanzlichter sind nur die beiden weißen Punkte, keine echten Spiegelungen
  const dunkel = new MeshPhysicalMaterial({ color: '#14211b', roughness: 0.7, specularIntensity: 0.35, envMapIntensity: 0.4 })
  const strichFarbe = new MeshPhysicalMaterial({ color: '#1d2f26', roughness: 0.5 })
  const rachen = new MeshPhysicalMaterial({ color: '#7c2230', roughness: 0.6 })
  const zunge = new MeshPhysicalMaterial({ color: '#ff8a86', roughness: 0.45 })
  const glanz = new MeshBasicMaterial({ color: '#ffffff', toneMapped: false })
  const boden = new MeshBasicMaterial({ map: bodenSchatten(), transparent: true, depthWrite: false, toneMapped: false })
  // Outline: dieselbe Form etwas aufgeblasen, nur von innen sichtbar
  const kontur = new MeshBasicMaterial({ color: new Color(KONTUR), side: BackSide, toneMapped: false })
  const linie = new MeshBasicMaterial({ color: new Color(KONTUR), toneMapped: false })

  const schatten = new Mesh(new PlaneGeometry(7.4, 3.6), boden)
  schatten.rotation.x = -Math.PI / 2
  schatten.position.set(0, -3.55, 0.3)
  szene.add(schatten)

  // Drehpunkt an den Füßen, damit Hüpfen und Neigen vom Boden ausgehen
  const FUSS = -3.4
  const stand = new Group()
  stand.position.y = FUSS
  const figur = new Group()
  figur.position.y = -FUSS
  stand.add(figur)
  szene.add(stand)

  const teil = (form: BufferGeometry, stoff: MeshPhysicalMaterial | MeshBasicMaterial, wohin: Group, breite = 0) => {
    const m = new Mesh(form, stoff)
    m.castShadow = breite > 0
    m.receiveShadow = breite > 0
    wohin.add(m)
    if (breite) {
      const huelle = form.clone()
      const p = huelle.getAttribute('position')
      const n = huelle.getAttribute('normal')
      for (let i = 0; i < p.count; i++)
        p.setXYZ(i, p.getX(i) + n.getX(i) * breite, p.getY(i) + n.getY(i) * breite, p.getZ(i) + n.getZ(i) * breite)
      m.add(new Mesh(huelle, kontur))
    }
    return m
  }

  // Die Arme kommen immer hinter den Körper: Sie werden zuerst gezeichnet, dann wird die
  // Tiefe geleert. So bleibt die Outline des Körpers auch an der Schulter durchgehend.
  const koerper = teil(koerperForm(), reis, figur, KONTUR_BREITE)
  const umriss = koerper.children[0]
  umriss.renderOrder = -1
  umriss.onBeforeRender = () => renderer.clearDepth()
  teil(algenForm(0.05, 0.075), linie, figur)
  const blatt = teil(algenForm(0.13), alge, figur)
  blatt.receiveShadow = true

  for (const s of [-1, 1]) {
    const fuss = teil(new CapsuleGeometry(0.5, 0.35, 12, 24), glieder, figur, KONTUR_BREITE)
    fuss.position.set(s * 1.05, -2.75, 0.35)
    fuss.rotation.x = 0.35
  }

  const arm = (s: number) => {
    const gelenk = new Group()
    gelenk.position.set(s * 2.75, -0.75, -0.55)
    const form = new CapsuleGeometry(0.4, 1.15, 12, 24)
    form.translate(0, -0.75, 0)
    const glied = teil(form, glieder, gelenk, KONTUR_BREITE)
    glied.renderOrder = glied.children[0].renderOrder = -2
    figur.add(gelenk)
    return gelenk
  }
  const ruheArm = arm(-1)
  const winkArm = arm(1)

  const strich = (punkte: [number, number][], dicke: number) => {
    const kurve = new CatmullRomCurve3(punkte.map(([x, y]) => aufKoerper(x, y, 0.03)))
    const g = new Group()
    teil(new TubeGeometry(kurve, 32, dicke, 12), strichFarbe, g)
    for (const [x, y] of [punkte[0], punkte[punkte.length - 1]])
      teil(new SphereGeometry(dicke, 16, 12), strichFarbe, g).position.copy(aufKoerper(x, y, 0.03))
    figur.add(g)
    return g
  }
  const laecheln = strich([[-0.42, -0.28], [-0.22, -0.45], [0, -0.51], [0.22, -0.45], [0.42, -0.28]], 0.12)


  // Offener Mund: gewölbte Flächen, die auf dem Gesicht liegen
  const MUND_OBEN = -0.27
  const mundForm = (breit: number, oben: number, tief: number, abstand: number) =>
    gitter(28, 14, (u, v) => {
      const q = u * 2 - 1
      const x = q * breit
      const y = oben - 0.06 * (1 - q * q) - v * tief * Math.sqrt(Math.max(0, 1 - Math.abs(q) ** 2.4))
      return aufKoerper(x, y, abstand).sub(new Vector3(0, MUND_OBEN, 0))
    })
  const mund = new Group()
  mund.position.y = MUND_OBEN
  teil(mundForm(0.6, MUND_OBEN + 0.07, 0.65, 0.02), linie, mund)
  teil(mundForm(0.51, MUND_OBEN, 0.51, 0.035), rachen, mund)
  teil(mundForm(0.32, MUND_OBEN - 0.27, 0.2, 0.05), zunge, mund)
  figur.add(mund)

  const auge = (s: number) => {
    const x = s * 1.12
    const y = 0.3
    const offen = new Group()
    offen.position.copy(aufKoerper(x, y))
    offen.lookAt(offen.position.clone().add(senkrechte(x, y)))
    teil(new SphereGeometry(1, 32, 24), dunkel, offen).scale.set(0.37, 0.48, 0.17)
    const punkt = teil(new SphereGeometry(0.13, 20, 14), glanz, offen)
    punkt.position.set(0.1, 0.17, 0.13)
    punkt.scale.z = 0.4
    const klein = teil(new SphereGeometry(0.055, 12, 10), glanz, offen)
    klein.position.set(-0.11, -0.16, 0.14)
    klein.scale.z = 0.4
    figur.add(offen)
    const zu = strich([[x - 0.45, y - 0.12], [x - 0.24, y + 0.12], [x, y + 0.2], [x + 0.24, y + 0.12], [x + 0.45, y - 0.12]], 0.13)
    return { offen, zu }
  }
  const links = auge(-1)
  const rechts = auge(1)

  const augeStellen = (a: { offen: Group; zu: Group }, auf: number) => {
    a.offen.visible = auf >= 0.3
    a.zu.visible = !a.offen.visible
    a.offen.scale.y = Math.max(auf, 0.3)
  }

  return {
    zeigen(zeit) {
      const t = zeit % RUNDE
      const atem = Math.sin((zeit / 3.5) * 2 * Math.PI)
      const sprung = verlauf(t, HUEPFER)
      const hoch = Math.max(0, sprung)
      const dehnung = atem * 0.01 + sprung * 0.07
      stand.scale.set(1 - dehnung / 2, 1 + dehnung, 1 - dehnung / 2)
      stand.position.y = FUSS + hoch * 0.28
      stand.rotation.y = verlauf(t, DREHUNG)
      stand.rotation.z = verlauf(t, NEIGUNG)
      schatten.scale.setScalar(1 - hoch * 0.14)
      boden.opacity = 1 - hoch * 0.3
      const offen = verlauf(t, MUND)
      mund.visible = offen > 0.15
      laecheln.visible = !mund.visible
      mund.scale.y = Math.max(offen, 0.15)
      ruheArm.rotation.z = -0.5 - hoch * 0.5 - atem * 0.02
      winkArm.rotation.z = 0.5 + hoch * 0.3 + atem * 0.02 + verlauf(t, ARM)
      augeStellen(links, verlauf(t, LINKS))
      augeStellen(rechts, verlauf(t, RECHTS))
      renderer.render(szene, kamera)
    },
    ende() {
      szene.traverse((o) => {
        if (o instanceof Mesh) o.geometry.dispose()
      })
      // Muster, Stoffe und Umgebung gibt der Browser mit dem WebGL-Kontext frei
      umgebung.dispose()
      pmrem.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
