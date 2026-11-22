import { CurvePath, LineCurve3, QuadraticBezierCurve3, Vector3, type Object3D } from "three";

type Point = readonly [number, number];

function road(points: Point[]) {
  const path = new CurvePath<Vector3>();
  const vertices = points.map(([x, z]) => new Vector3(x, .276, z));
  const corners = vertices.map((corner, i) => {
    const prev = vertices[(i + vertices.length - 1) % vertices.length];
    const next = vertices[(i + 1) % vertices.length];
    return {
      corner,
      before: corner.clone().addScaledVector(prev.clone().sub(corner).normalize(), .68),
      after: corner.clone().addScaledVector(next.clone().sub(corner).normalize(), .68),
    };
  });
  for (let i = 0; i < corners.length; i++) {
    const current = corners[i];
    path.add(new QuadraticBezierCurve3(current.before, current.corner, current.after));
    path.add(new LineCurve3(current.after, corners[(i + 1) % corners.length].before));
  }
  return { length: path.getLength(), samples: path.getSpacedPoints(720) };
}

const roads = [
  road([[-14.36, .29], [-5.99, .29], [-5.99, 6.77], [-14.36, 6.77]]),
  road([[5.39, -.40], [5.39, -7.34], [13.91, -7.34], [13.91, -.40]]),
  road([[5.99, 6.75], [14.36, 6.75], [14.36, .26], [5.99, .26]]),
  road([[-14.39, -7.31], [-6.00, -7.31], [-6.00, -.42], [-14.39, -.42]]),
];

const walks: [Point, Point][] = [
  [[-2.06,-1.55],[.1,-1.65]], [[-8.34,1.31],[-11.67,1.31]],
  [[7.86,-1.34],[11.07,-1.34]], [[2.46,3.95],[2.46,3.95]],
  [[-4.74,-4.11],[-4.74,-1.48]], [[11.18,1.44],[9.75,1.63]],
  [[4.39,4.15],[4.39,1.40]], [[-11.80,5.66],[-9.98,5.90]],
  [[-1.03,-1.74],[-1.03,-1.74]], [[6.69,-3.40],[6.69,-1.38]],
  [[-7.63,5.63],[-7.63,5.63]], [[-.91,3.76],[.95,3.76]],
];

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function animateVillage(objects: Object3D[], time: number) {
  for (const object of objects) {
    const i = Number(object.name.slice(-2));
    if (object.name.startsWith("Vehicle")) {
      const route = roads[i];
      const count = route.samples.length - 1;
      const fraction = ((time * (.82 + i * .085) / route.length + [.11, .32, .18, .12][i]) % 1) * count;
      const index = Math.floor(fraction);
      const next = (index + 1) % count;
      const ahead = (index + 4) % count;
      const a = route.samples[index], b = route.samples[next], c = route.samples[ahead];
      object.position.lerpVectors(a, b, fraction - index);
      // Subtle suspension vibration as miniature vehicles glide over roads.
      object.position.y += Math.sin(time * 16 + i * 2.1) * .0028;
      const heading = Math.atan2(b.x - a.x, b.z - a.z);
      const nextHeading = Math.atan2(c.x - a.x, c.z - a.z);
      let turnDelta = nextHeading - heading;
      while (turnDelta > Math.PI) turnDelta -= Math.PI * 2;
      while (turnDelta < -Math.PI) turnDelta += Math.PI * 2;
      object.rotation.y = heading;
      object.rotation.z = Math.max(-.045, Math.min(.045, -turnDelta * .18));
    } else if (object.name.startsWith("Reeds")) {
      object.rotation.z = Math.sin(time * 1.38 + i) * .066 + Math.sin(time * 2.6 + i * 1.7) * .018;
      object.rotation.x = Math.sin(time * .93 + i) * .035;
    } else {
      const [a, b] = walks[i];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const distance = Math.hypot(dx, dz);
      if (!distance) {
        // Stationary citizens gently glance around and breathe instead of staying frozen.
        object.position.set(a[0], .277 + Math.sin(time * 2.1 + i * 1.4) * .004, a[1]);
        object.rotation.y = i * 1.35 + Math.sin(time * .55 + i * 2.3) * .32;
        object.rotation.z = Math.sin(time * 1.1 + i) * .016;
        continue;
      }
      const duration = distance / (.23 + (i % 3) * .025);
      const rest = 2.6 + (i % 4) * .85;
      const halfCycle = duration + rest;
      const phase = (time + i * 1.71) % (2 * halfCycle);
      const returning = phase >= halfCycle;
      const step = returning ? phase - halfCycle : phase;
      const rawProgress = Math.min(step / duration, 1);
      // Ease softly out of rest and into arrival.
      const eased = rawProgress < .12
        ? smoothstep(0, .12, rawProgress) * .12
        : rawProgress > .88
          ? .88 + smoothstep(.88, 1, rawProgress) * .12
          : rawProgress;
      const t = returning ? 1 - eased : eased;
      const walking = rawProgress > .01 && rawProgress < .99;
      const speedEnvelope = walking ? Math.sin(Math.min(rawProgress, 1 - rawProgress) * Math.PI * 4) : 0;
      const stride = walking ? Math.min(1, Math.abs(speedEnvelope) + .45) : 0;
      const bounce = stride * .013 * Math.abs(Math.sin(time * 5.6 + i));
      const sway = stride * .042 * Math.sin(time * 5.6 + i);
      // Smoothly turn around during the final slice of the rest pause.
      const restProgress = rawProgress >= 1 ? (step - duration) / rest : 0;
      const turnEase = smoothstep(.76, 1, restProgress);
      const baseYaw = Math.atan2(dx, dz);
      const yaw = returning
        ? baseYaw + Math.PI * (1 - turnEase)
        : baseYaw + Math.PI * turnEase;
      object.position.set(a[0] + dx * t, .277 + bounce, a[1] + dz * t);
      object.rotation.y = yaw;
      object.rotation.z = sway;
    }
  }
}
