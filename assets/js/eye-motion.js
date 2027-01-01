// Movimiento del ojo: radianes, segundos y puntero en [-1, 1]

const DEG = Math.PI / 180;

export const LIMITS = { yaw: 35 * DEG, pitch: 25 * DEG };

const IDLE_AFTER = 2.0; // s hasta el reposo
const SACCADE_EVERY = [0.8, 2.5]; // s entre sacadas
const SACCADE_RANGE = { yaw: 6 * DEG, pitch: 4 * DEG };
export const SEGUIMIENTO = 300; // seguir el cursor: más alto, más rápido
const SACCADE_STIFFNESS = 700;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function targetFromPointer(nx, ny) {
  return {
    yaw: clamp(nx, -1, 1) * LIMITS.yaw,
    pitch: clamp(ny, -1, 1) * LIMITS.pitch,
  };
}

// Muelle críticamente amortiguado
export function springStep(state, target, dt, stiffness = SEGUIMIENTO) {
  const w = Math.sqrt(stiffness);
  const x0 = state.value - target;
  const c = state.vel + w * x0;
  const e = Math.exp(-w * dt);
  return {
    value: target + (x0 + c * dt) * e,
    vel: (state.vel - w * c * dt) * e,
  };
}

// Filtro de primer orden
const ease = (value, target, dt, tau) => value + (target - value) * (1 - Math.exp(-dt / tau));

export function createEyeController({ random = Math.random, reducedMotion = false, start = 0, seguimiento = SEGUIMIENTO } = {}) {
  let base = { yaw: 0, pitch: 0 }; // puntero
  let offset = { yaw: 0, pitch: 0 }; // sacada
  let yaw = { value: 0, vel: 0 };
  let pitch = { value: 0, vel: 0 };
  let lastMove = 0;
  let nextSaccade = Infinity;
  let saccading = false;

  let lastPointer = null;
  let rawSpeed = 0;
  let speed = 0;
  let hovering = false;
  let hoverF = 0;
  let pupil = 0.45;

  const between = ([a, b]) => a + (b - a) * random();

  function resetIdle(t) {
    lastMove = t;
    offset = { yaw: 0, pitch: 0 };
    nextSaccade = t + IDLE_AFTER + between(SACCADE_EVERY);
    saccading = false;
  }

  resetIdle(start);

  return {
    pointerMove(nx, ny, t) {
      if (lastPointer && t > lastPointer.t) {
        rawSpeed = Math.hypot(nx - lastPointer.nx, ny - lastPointer.ny) / (t - lastPointer.t);
      }
      lastPointer = { nx, ny, t };
      base = targetFromPointer(nx, ny);
      resetIdle(t);
    },

    pointerLeave(t) {
      base = { yaw: 0, pitch: 0 };
      lastPointer = null;
      rawSpeed = 0;
      hovering = false;
      resetIdle(t);
    },

    hover(isOver) {
      hovering = Boolean(isOver);
    },

    update(t, dt) {
      if (!reducedMotion && t >= nextSaccade && t - lastMove >= IDLE_AFTER) {
        offset = {
          yaw: (random() * 2 - 1) * SACCADE_RANGE.yaw,
          pitch: (random() * 2 - 1) * SACCADE_RANGE.pitch,
        };
        saccading = true;
        nextSaccade = t + between(SACCADE_EVERY);
      }
      const target = {
        yaw: clamp(base.yaw + offset.yaw, -LIMITS.yaw, LIMITS.yaw),
        pitch: clamp(base.pitch + offset.pitch, -LIMITS.pitch, LIMITS.pitch),
      };
      const k = saccading ? SACCADE_STIFFNESS : seguimiento;
      yaw = springStep(yaw, target.yaw, dt, k);
      pitch = springStep(pitch, target.pitch, dt, k);

      // Pupila
      if (!lastPointer || t - lastPointer.t > 0.1) rawSpeed = 0;
      speed = ease(speed, rawSpeed, dt, 0.15);
      hoverF = ease(hoverF, hovering ? 1 : 0, dt, 0.4);
      const hippus = reducedMotion
        ? 0
        : 0.06 * 0.5 * (Math.sin(2 * Math.PI * 0.13 * t) + Math.sin(2 * Math.PI * 0.31 * t + 1.3));
      const pupilTarget = 0.45 + hippus - 0.3 * clamp(speed / 3, 0, 1) + 0.35 * hoverF;
      pupil = clamp(ease(pupil, pupilTarget, dt, 0.25), 0, 1);

      return { yaw: yaw.value, pitch: pitch.value, pupil };
    },
  };
}
