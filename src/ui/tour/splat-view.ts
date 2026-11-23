import { Box3, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { SparkRenderer, SplatMesh } from '@sparkjsdev/spark'

/**
 * A unit type's splat (a 3D model made of many soft coloured points), turned
 * by dragging (2026-11-23). Loaded only when a visitor opens a virtual tour,
 * so the map itself never downloads the 3D library.
 *
 * Nothing about the view is typed: where it looks and how far it stands are
 * read from the model's own size once it is decoded, so a re-exported model
 * frames itself.
 *
 * The engine's own tour reads a delivered tour package rather than a bare
 * splat, which is why this lives here for now (see assets/tours/README.md).
 */
export interface SplatView {
  dispose(): void
}

/**
 * The model's solid part: where most of its visible points are. A scan keeps
 * stray points far out round the subject, and framing all of them would show
 * the subject as a speck, so each side is cut where the outermost tenth of the
 * points begins.
 */
function core(mesh: SplatMesh): Box3 {
  const xs: number[] = []
  const ys: number[] = []
  const zs: number[] = []
  mesh.forEachSplat((_index, center, _scales, _quaternion, opacity) => {
    if (opacity < 0.5) return
    xs.push(center.x)
    ys.push(center.y)
    zs.push(center.z)
  })
  if (xs.length === 0) return new Box3().copy(mesh.getBoundingBox(true))
  const share = (values: number[], at: number) => values[Math.floor(at * (values.length - 1))]!
  const span = (values: number[]) => {
    values.sort((a, b) => a - b)
    return [share(values, 0.1), share(values, 0.9)] as const
  }
  const [x0, x1] = span(xs)
  const [y0, y1] = span(ys)
  const [z0, z1] = span(zs)
  return new Box3(new Vector3(x0, y0, z0), new Vector3(x1, y1, z1))
}

export async function openSplat(canvas: HTMLCanvasElement, url: string, signal: AbortSignal): Promise<SplatView | undefined> {
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  const scene = new Scene()
  scene.add(new SparkRenderer({ renderer }))
  const camera = new PerspectiveCamera(50, 1, 0.01, 1000)
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true

  const fit = () => {
    const { clientWidth: width, clientHeight: height } = canvas
    if (width === 0 || height === 0) return
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }
  const resize = new ResizeObserver(fit)
  resize.observe(canvas)
  fit()

  const mesh = new SplatMesh({ url })
  // These models stand with Z up; three.js stands Y up.
  mesh.rotation.x = -Math.PI / 2
  let running = true
  const dispose = () => {
    running = false
    resize.disconnect()
    controls.dispose()
    mesh.dispose()
    renderer.dispose()
  }

  try {
    await mesh.initialized
  } catch (problem) {
    dispose()
    throw problem
  }
  if (signal.aborted) {
    dispose()
    return undefined
  }
  scene.add(mesh)
  mesh.updateMatrixWorld()

  // Framed from the model: its middle, from a little above, far enough to hold all of it.
  const box = core(mesh).applyMatrix4(mesh.matrixWorld)
  const middle = box.getCenter(new Vector3())
  const size = box.getSize(new Vector3())
  const radius = size.length() / 2
  const distance = radius / Math.sin((camera.fov * Math.PI) / 360)
  controls.target.copy(middle)
  camera.position.copy(middle).add(new Vector3(0, 0.5, 1).normalize().multiplyScalar(distance))
  camera.near = radius / 100
  camera.far = distance + radius * 10
  camera.updateProjectionMatrix()
  controls.minDistance = radius * 0.1
  controls.maxDistance = distance * 2
  controls.update()

  renderer.setAnimationLoop(() => {
    if (!running) {
      renderer.setAnimationLoop(null)
      return
    }
    controls.update()
    renderer.render(scene, camera)
  })

  return { dispose }
}
