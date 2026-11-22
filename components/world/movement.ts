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
      before: corner.clone().addScaledVector(prev.clone().sub(corner).normalize(), .62),
      after: corner.clone().addScaledVector(next.clone().sub(corner).normalize(), .62),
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

export function animateVillage(objects: Object3D[], time: number) {
  for (const object of objects) {
    const i = Number(object.name.slice(-2));
    if (object.name.startsWith("Vehicle")) {
      const route = roads[i];
      const fraction = ((time * (.79 + i * .083) / route.length + [.11,.32,.18,.12][i]) % 1) * 720;
      const index = Math.floor(fraction);
      const a = route.samples[index], b = route.samples[index + 1];
      object.position.lerpVectors(a, b, fraction - index);
      object.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    } else if (object.name.startsWith("Reeds")) {
      object.rotation.z = Math.sin(time * 1.38 + i) * .066;
      object.rotation.x = Math.sin(time * .93 + i) * .035;
    } else {
      const [a, b] = walks[i];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const distance = Math.hypot(dx, dz);
      if (!distance) continue;
      const duration = distance / (.22 + (i % 3) * .025);
      const rest = 2.8 + i % 4;
      const phase = (time + i * 1.71) % (2 * (duration + rest));
      const returning = phase >= duration + rest;
      const step = returning ? phase - duration - rest : phase;
      const progress = Math.min(step / duration, 1);
      const t = returning ? 1 - progress : progress;
      const bounce = progress === 1 ? 0 : .012 * Math.abs(Math.sin(time * 5.1 + i));
      object.position.set(a[0] + dx * t, .277 + bounce, a[1] + dz * t);
      object.rotation.y = Math.atan2(dx, dz) + (returning ? Math.PI : 0);
    }
  }
}
