import * as THREE from 'three'

/**
 * Landmarks wobble a little from frame to frame. If we copy them straight onto the glasses the
 * glasses shake, and shaking is the first thing that makes a try-on look fake.
 * This is a "One Euro" style filter: when the head is nearly still it smooths heavily (no
 * jitter); when the head moves fast it smooths very little (no lag).
 */
const alphaFor = (cutoffHz, dt) => 1 - Math.exp(-2 * Math.PI * cutoffHz * dt)

export class PoseSmoother {
  constructor() {
    this.ready = false
    this.pos = new THREE.Vector3()
    this.quat = new THREE.Quaternion()
    this.size = 1
    this.t = 0
  }

  reset() {
    this.ready = false
  }

  update(position, quaternion, size, tSeconds) {
    if (!this.ready) {
      this.pos.copy(position)
      this.quat.copy(quaternion)
      this.size = size
      this.t = tSeconds
      this.ready = true
      return this
    }
    const dt = Math.min(0.2, Math.max(0.001, tSeconds - this.t))
    this.t = tSeconds

    // position: cm and cm/s
    const speed = position.distanceTo(this.pos) / dt
    this.pos.lerp(position, alphaFor(1.6 + 0.25 * speed, dt))

    // rotation: radians and rad/s
    const angular = this.quat.angleTo(quaternion) / dt
    this.quat.slerp(quaternion, alphaFor(1.2 + 2.0 * angular, dt))

    // size changes slowly, so smooth it hard
    this.size += (size - this.size) * alphaFor(0.8, dt)
    return this
  }
}
