// Procedural, silent test scene. No camera data or precomputed keypoints.
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

function paint({ t, wide, oblique, company }) {
  const c = document.querySelector('canvas').getContext('2d');
  const box = (x, y, w, h, fill, r = 0) => {
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };
  const ellipse = (x, y, a, b, fill, angle = 0) => {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(x, y, a, b, angle, 0, Math.PI * 2);
    c.fill();
  };
  const path = (fill, ...pts) => {
    c.fillStyle = fill;
    c.beginPath();
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath();
    c.fill();
  };
  const line = (p, q, width, color) => {
    c.lineCap = 'round';
    c.lineWidth = width;
    c.strokeStyle = color;
    c.beginPath();
    c.moveTo(...p);
    c.lineTo(...q);
    c.stroke();
  };
  const grad = c.createLinearGradient(0, 0, 768, 0);
  grad.addColorStop(0, '#f0e5d5');
  grad.addColorStop(1, '#c0d3cd');
  box(0, 0, 768, 432, grad);
  box(0, 314, 768, 118, '#cfb292');
  box(0, 299, 768, 16, '#fff8eb');
  for (let x = -80; x < 900; x += 120) line([x, 316], [x + (x - 384) * 0.25, 432], 1, '#bca488');
  for (let y = 322; y < 432; y += 28) box(0, y, 768, 1, '#bca488');
  box(38, -16, 161, 225, '#b7cacf');
  box(33, -14, 158, 216, '#fcf9ee');
  box(41, -2, 142, 194, '#b5dae2');
  ellipse(146, 56, 23, 23, '#fff7d0');
  path('#7eb2aa', 41, 140, 95, 77, 160, 140, 183, 109, 183, 192, 41, 192);
  path('#4e958a', 41, 111, 108, 164, 147, 131, 183, 157, 183, 192, 41, 192);
  box(107, 0, 8, 195, '#fcf9ee');
  box(40, 91, 145, 8, '#fcf9ee');
  box(27, 195, 171, 10, '#fffefa', 2);
  path('#fffae533', 40, 205, 183, 205, 414, 314, 227, 314);
  path('#fffbe12b', 227, 315, 414, 315, 727, 432, 434, 432);
  box(467, 53, 119, 107, '#b2bcb1', 2);
  box(463, 49, 119, 107, '#87684d', 2);
  box(469, 55, 107, 95, '#fff9e8');
  box(479, 65, 87, 75, '#f0dec3');
  ellipse(537, 89, 16, 16, '#e18951');
  path('#70a392', 479, 130, 512, 91, 566, 137, 566, 140, 479, 140);
  path('#356e68', 479, 140, 542, 108, 566, 126, 566, 140);
  ellipse(600, 335, 157, 13, '#876f5844');
  for (const x of [472, 695]) box(x, 300, 11, 37, '#5b4940', 3);
  box(462, 203, 259, 103, '#456e72', 22);
  box(470, 211, 118, 71, '#668e90', 16);
  box(590, 211, 120, 71, '#668e90', 16);
  box(456, 272, 276, 48, '#385d61', 10);
  box(458, 267, 270, 28, '#789b99', 12);
  box(446, 250, 36, 70, '#517a7e', 12);
  box(701, 250, 36, 70, '#517a7e', 12);
  c.save();
  c.translate(663, 246);
  c.rotate(0.2);
  box(-24, -24, 48, 48, '#f3c078', 10);
  box(-14, -24, 6, 48, '#fcdba4');
  c.restore();
  ellipse(97, 332, 45, 6, '#876f5844');
  for (let i = -2; i <= 2; i++) {
    line([96, 295], [96 + i * 18, 221 + Math.abs(i) * 16], 3, '#4b6e53');
    ellipse(96 + i * 19, 218 + Math.abs(i) * 14, 11, 31, i % 2 ? '#528269' : '#336748', i * 0.5);
  }
  path('#c16d48', 66, 278, 129, 278, 119, 331, 76, 331);
  box(63, 271, 69, 13, '#e38f68', 4);
  path('#739894', 153, 345, 614, 345, 701, 411, 85, 411);
  path('#a5c2b5', 162, 349, 608, 349, 684, 406, 100, 406);
  path('#93b4a8', 171, 355, 600, 355, 656, 400, 123, 400);
  if (company) {
    // A seated reader on the sofa. Limbs, torso and book are procedural.
    c.save();
    c.translate(583, 268);
    ellipse(-50, 74, 69, 7, '#59463738');
    for (const side of [-1, 1]) {
      const x = -40 + side * 12;
      const knee = [x, 10 + side * 4],
        ankle = [x - 6, 62 + side * 5];
      const navy = side < 0 ? '#24354a' : '#345074';
      line([side * 7, -1], knee, 22, navy);
      line(knee, ankle, 16, navy);
      line([ankle[0] + 4, ankle[1] + 4], [ankle[0] - 14, ankle[1] + 5], 10, '#263446');
      line([ankle[0] + 6, ankle[1] + 9], [ankle[0] - 18, ankle[1] + 10], 2, '#fefcf4');
    }
    const skin = '#a76647',
      shirt = '#365390';
    line([-8, -59], [-15, -74], 12, skin);
    path(shirt, -21, -54, -8, -63, 9, -57, 16, -23, 12, -4, -18, -5, -18, -32);
    path('#243e72', -20, -52, -10, -42, -13, -16, 10, -6, -18, -5);
    ellipse(-16, -84, 14, 17, '#be7d55', -0.22);
    ellipse(-13, -93, 16, 9, '#272d37');
    ellipse(-4, -84, 6, 13, '#272d37');
    ellipse(-8, -82, 3, 4, '#d99773');
    path('#be7d55', -28, -85, -33, -78, -26, -78);
    ellipse(-25, -84, 1.3, 1.6, '#222535');
    line([-20, -87], [-26, -88], 1.5, '#272d37');
    path('#f4ddb2', -57, -43, -39, -35, -24, -40, -26, -22, -38, -17, -54, -21);
    path('#8f3f30', -59, -41, -39, -33, -23, -38, -25, -21, -38, -15, -54, -20);
    line([-39, -33], [-38, -16], 1.6, '#fbb067');
    ellipse(-53, -25, 4, 6, skin);
    line([2, -51], [1, -26], 14, shirt);
    line([1, -26], [-3, -17], 10, skin);
    line([-3, -17], [-27, -23], 9, '#be7d55');
    ellipse(-28, -24, 5, 6, '#c98662');
    c.restore();
  }
  // Articulated side fall, with the arms reaching down before the torso.
  const clamp = (v) => Math.min(1, Math.max(0, v)),
    smooth = (v) => {
      v = clamp(v);
      return v * v * (3 - 2 * v);
    };
  const u = wide ? clamp((t - 2.0) / (oblique ? 0.56 : 0.68)) : clamp((t - 1.25) / 0.95),
    k = smooth(u ** 1.7),
    lean = smooth(u),
    reach = smooth((u - 0.15) * 1.6);
  const walk = wide ? smooth((t - 0.1) / 1.6) : 1;
  const step = Math.sin(walk * 6 * Math.PI);
  c.save();
  if (wide) {
    // Project the forward axis onto a diagonal path on the floor.
    if (oblique) {
      c.translate(-70 + 384 * walk, 310 + 26 * walk);
      c.transform(0.51, 0.15, 0, 0.49, 0, 0);
    } else {
      // Wider side view. Enter the frame, then slide forward while losing balance.
      c.translate(-70 + 384 * walk + 54 * k, 344);
      c.scale(0.5, 0.49);
    }
    c.translate(-290, -381);
  }
  const theta = lean * 0.35 + 1.19 * k;
  const hip = [290 + 109 * k + 5 * lean, 216 + 139 * k + Math.sin(t * 3) * (1 - u)];
  const shoulder = [hip[0] + 110 * Math.sin(theta), hip[1] - 110 * Math.cos(theta)];
  const head = [hip[0] + 147 * Math.sin(theta) + 5, hip[1] - 147 * Math.cos(theta) - 1];
  ellipse(290 + 130 * k, 381, 54 + 118 * k, 6 + 3 * k, '#16292c38');
  for (const side of [-1, 1]) {
    const off = side * (15 - 11 * k);
    const h = [hip[0] + off, hip[1] - side * 4 * k];
    const knee = [
      h[0] + side * step * 24 - 66 * k + 15 * Math.sin(Math.PI * u),
      h[1] + 73 * (1 - k) - side * 5 * k,
    ];
    const ankle = [
      290 + off * 1.7 - 37 * k + side * step * 32,
      366 - side * 7 - 7 * k - Math.max(0, side * step * 11),
    ];
    line(h, knee, 32, side === 1 ? '#273952' : '#1f2c42');
    line(knee, ankle, 24, side === 1 ? '#2e425c' : '#192940');
    line([knee[0] + 6, knee[1]], [ankle[0] + 6, ankle[1] - 3], 2, '#52647b');
    c.save();
    c.translate(...ankle);
    c.rotate(0.95 * k);
    box(-12, -6, 23, 14, '#f9f3e1', 3);
    box(-13, 1, 39, 14, '#23303e', 6);
    box(-14, 12, 42, 4, '#fff9e8', 2);
    line([5, 3], [13, 6], 2.5, '#fff5dc');
    c.restore();
  }
  const arm = (side) => {
    const s = [
      shoulder[0] + side * 21 * Math.cos(theta),
      shoulder[1] + side * 12 * Math.sin(theta),
    ];
    const elbow = [
      s[0] + side * 7 + (45 + side * 9) * reach,
      Math.min(370, s[1] + 58 - 16 * reach),
    ];
    const wrist = [
      elbow[0] + 10 + (33 + side * 9) * reach,
      Math.min(374, elbow[1] + 50 - 10 * reach),
    ];
    const skin = side < 0 ? '#b96b47' : '#dd8f63';
    line(s, elbow, 18, skin);
    line(elbow, wrist, 15, skin);
    ellipse(wrist[0] + 2, wrist[1], 9, 12, skin, -0.32);
    line(
      s,
      [(s[0] + elbow[0] * 1.5) / 2.5, (s[1] + elbow[1] * 1.5) / 2.5],
      23,
      side < 0 ? '#ad482f' : '#dc5d32',
    );
  };
  arm(-1);
  line(shoulder, head, 20, '#bd6a49');
  c.save();
  c.translate(...hip);
  c.rotate(theta);
  box(-29, -35, 57, 49, '#273952', 15);
  path('#e77640', -35, -110, -18, -122, 15, -122, 34, -111, 26, -51, 31, -9, -33, -8, -29, -48);
  path('#c95033', -35, -110, -18, -75, -21, -31, 15, -14, -33, -8, -29, -48);
  line([-12, -118], [7, -117], 6, '#913d2f');
  line([-20, -24], [6, -18], 2, '#ba502e');
  c.restore();
  c.save();
  c.translate(...head);
  c.rotate(theta * 0.68);
  ellipse(0, 0, 20, 25, '#dd8f63');
  path('#dd8f63', 14, -5, 25, 5, 13, 8);
  ellipse(-4, -14, 23, 15, '#282f35');
  ellipse(-13, -4, 9, 20, '#282f35');
  ellipse(-6, 1, 5, 7, '#e9a478');
  ellipse(12, -2, 1.6, 2.2, '#182429');
  line([10, -8], [15, -7], 2, '#242930');
  c.restore();
  arm(1);
  c.restore();
  return c.canvas.toDataURL('image/png').split(',')[1];
}
const company = process.argv.includes('--company');
const oblique = company || process.argv.includes('--oblique');
const wide = oblique || process.argv.includes('--wide');
const binary =
  process.env.CHROME_PATH ||
  ['/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => existsSync(p));
const browser = await chromium.launch(binary ? { executablePath: binary } : { channel: 'chrome' });
try {
  const page = await browser.newPage({ offline: true });
  await page.setContent('<canvas width="768" height="432"></canvas>');
  const images = [];
  for (let i = 0; i < 100; i++)
    images.push(
      Buffer.from(await page.evaluate(paint, { t: i / 20, wide, oblique, company }), 'base64'),
    );
  execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-f',
      'image2pipe',
      '-framerate',
      '20',
      '-i',
      '-',
      '-an',
      '-pix_fmt',
      'yuv420p',
      '-threads',
      '2',
      '-c:v',
      'libx264',
      '-g',
      '10',
      '-crf',
      '20',
      '-movflags',
      '+faststart',
      '-y',
      company
        ? 'assets/fall-company.mp4'
        : oblique
          ? 'assets/fall-oblique.mp4'
          : wide
            ? 'assets/fall-wide.mp4'
            : 'assets/fall-demo.mp4',
    ],
    { input: Buffer.concat(images) },
  );
} finally {
  await browser.close();
}
