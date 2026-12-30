//! Offline spherical cloud volume for the flight deck. No runtime ray marching.
//! rustc -C opt-level=3 -C target-cpu=native tools/bake_airship_clouds.rs -o tools/out/clouds.exe
//! tools/out/clouds.exe 4096 > tools/out/clouds.rgb  (use binary stdout)
use std::{
    f32::consts::TAU,
    io::{self, Write},
    thread,
};

fn mix(a: f32, b: f32, t: f32) -> f32 {
    a + (b - a) * t
}
fn smooth(x: f32) -> f32 {
    let q = x.clamp(0., 1.);
    q * q * (3. - 2. * q)
}
#[derive(Copy, Clone)]
struct V(f32, f32, f32);
impl V {
    fn add(self, b: V, k: f32) -> V {
        V(self.0 + b.0 * k, self.1 + b.1 * k, self.2 + b.2 * k)
    }
}
struct Sky {
    table: [f32; 32768],
}
impl Sky {
    fn noise(&self, p: V, f: f32) -> f32 {
        let V(x, y, z) = V(p.0 * f + 128.73, p.1 * f + 33.53, p.2 * f + 162.23);
        let (i, j, k) = (x.floor() as i32, y.floor() as i32, z.floor() as i32);
        let (tx, ty, tz) = (
            smooth(x - i as f32),
            smooth(y - j as f32),
            smooth(z - k as f32),
        );
        let line = |dj: i32, dk: i32| {
            let a = (((k + dk) & 31) << 10) | (((j + dj) & 31) << 5);
            mix(
                self.table[(a | (i & 31)) as usize],
                self.table[(a | ((i + 1) & 31)) as usize],
                tx,
            )
        };
        mix(
            mix(line(0, 0), line(1, 0), ty),
            mix(line(0, 1), line(1, 1), ty),
            tz,
        )
    }
    // Folded terrain beyond the cumulus layer. Rays are integrated into a
    // separate strip of the atlas, so the mountains never drift with the wind.
    fn crags(&self, p: V) -> f32 {
        let mut h = self.noise(p, 0.031) * 3.5;
        let mut f = 0.056;
        let mut amp = 5.8;
        for _ in 0..8 {
            h += amp * (0.42 - self.noise(p, f).abs());
            f *= 2.13;
            amp *= 0.53;
        }
        // Ease into the terrain so the first step never slices through a hill.
        let radius = (p.0 * p.0 + p.2 * p.2).sqrt();
        h + 1.65 - (52. - radius).max(0.) * 0.775
    }
    fn mountain(&self, x: f32, z: f32, slope: f32) -> [u8; 3] {
        let mut t = 26.;
        while t < 114. {
            let p = V(x * t, 0., z * t);
            let h = self.crags(p);
            let d = t * slope - h;
            if d < 0. {
                let step = 0.034;
                let a = (h - self.crags(p.add(V(1., 0., 0.), step))) / step;
                let b = (h - self.crags(p.add(V(0., 0., 1.), step))) / step;
                let up = 1. / (a * a + b * b + 1.).sqrt();
                let lambert = ((0.53 - 0.84 * a - 0.23 * b) * up).max(0.);
                let snow = smooth(h * 0.66 + up * 3.93 - 4.86);
                let sun = lambert * (0.28 + 0.72 * snow);
                return [
                    (sun * 255.) as u8,
                    (snow * 255.) as u8,
                    ((t - 26.) * 2.35) as u8,
                ];
            }
            t += (d * 0.245).clamp(0.043, 2.1);
        }
        [0, 0, 255]
    }
    fn field(&self, p: V, detail: bool) -> f32 {
        // Stacked cumulus, with a low, denser stratus blanket underneath.
        let V(x, y, z) = p;
        let r2 = x * x + z * z;
        let terrain = V(x, 0., z);
        let mass = self.noise(terrain, 0.046) * 0.68 + self.noise(terrain, 0.091) * 0.39;
        let towers = smooth((mass + 0.05) * 2.3);
        let top = -6.78 + mass * 4.1 + towers * 5.55;
        let body = (top - y)
            .min(1.7 + 3.3 * self.noise(p, 0.14) - y * 0.22)
            .max(-7.3 - y);
        let edge = body - 5.5 * (1. - smooth((r2 - 48.) / 1510.));
        if edge < -3.8 {
            return edge;
        }
        let mut d = edge + 1.49 * self.noise(p, 0.392) + 0.763 * self.noise(p, 0.773);
        if detail && d > -1.1 && d < 1.8 {
            d += 0.48 * self.noise(p, 1.44)
                + 0.26 * self.noise(p, 2.93)
                + 0.136 * self.noise(p, 6.07)
                + 0.072 * self.noise(p, 12.36)
                + 0.04 * self.noise(p, 25.23);
        }
        d
    }
    fn ray(&self, v: V, jitter: f32) -> [u8; 3] {
        let mut t = 4.5 + jitter * 0.21;
        let mut trans = 1.;
        let (mut direct, mut ambient) = (0., 0.);
        let sun = V(-0.813, 0.478, -0.332);
        while t < 110. && t * v.1 < 9. && trans > 0.006 {
            let p = V(v.0 * t, v.1 * t, v.2 * t);
            let d = self.field(p, true);
            let step = (0.043 + t * 0.0027).max((-d - 0.23) * 0.29).min(1.7);
            if d > -0.14 {
                let alpha = 1. - (-step * 3.7 * smooth((d + 0.14) * 1.7)).exp();
                let mut optical = 0.;
                let mut dist = 0.097;
                for k in 0..10 {
                    let s = self.field(p.add(sun, dist), k < 5);
                    optical += smooth((s + 0.12) * 1.8) * dist;
                    dist *= 1.79;
                    if optical > 14. {
                        break;
                    }
                }
                let w = trans * alpha;
                let haze = 1. - (-0.011 * (t - 7.).max(0.)).exp();
                let light = 0.58 * (-optical * 0.96).exp() + 0.42 * (-optical * 0.135).exp();
                let up = self.field(p.add(V(0., 1., 0.), 1.1), false);
                let fill = (0.46 + 0.035 * p.1 - 0.12 * up.clamp(-2., 2.)).clamp(0., 1.);
                direct += w * mix(light, 0.58, haze);
                ambient += w * mix(fill, 1., haze);
                trans *= 1. - alpha;
            }
            t += step;
        }
        [direct, ambient, trans].map(|a| (a * 255. + 0.5) as u8)
    }
}

fn main() {
    let width = std::env::args().nth(1).unwrap().parse::<usize>().unwrap();
    let height = width * 3 / 8;
    let mut seed = 1701u32;
    let world = Sky {
        table: std::array::from_fn(|_| {
            seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
            seed as f32 / 2147483648. - 1.
        }),
    };
    let mut rgb = vec![0u8; 3 * width * height];
    // Interleave bands across workers; rays close to the horizon are more expensive.
    let threads = thread::available_parallelism().unwrap().get().min(20);
    thread::scope(|scope| {
        let mut workers = Vec::new();
        for j in 0..threads {
            let sky = &world;
            workers.push(scope.spawn(move || {
                let mut data = Vec::new();
                for row in (j..height).step_by(threads) {
                    let alt = TAU * (0.125 - (row as f32 + 0.5) / width as f32);
                    let (sa, ca) = alt.sin_cos();
                    for col in 0..width {
                        let (sx, cx) = (TAU * ((col as f32 + 0.5) / width as f32 - 0.5)).sin_cos();
                        let jitter = ((row * 131 + col * 71) % 127) as f32 / 127.;
                        let pixel = if row < width / 16 {
                            sky.mountain(sx, -cx, 0.38 - (row as f32 + 0.5) * 7.04 / width as f32)
                        } else {
                            sky.ray(V(sx * ca, sa, -cx * ca), jitter)
                        };
                        data.extend_from_slice(&pixel);
                    }
                }
                data
            }));
        }
        for (j, worker) in workers.into_iter().enumerate() {
            let data = worker.join().unwrap();
            for (a, b) in rgb
                .chunks_mut(width * 3)
                .skip(j)
                .step_by(threads)
                .zip(data.chunks(width * 3))
            {
                a.copy_from_slice(b);
            }
        }
    });
    io::stdout().write_all(&rgb).unwrap();
}
