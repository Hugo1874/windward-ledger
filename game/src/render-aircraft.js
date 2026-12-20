// Vector aircraft art and the cockpit frame. The chase aircraft is a twin-pusher island courier
// with a cream wing, teal hull, orange cargo pod and cyan engine glow, drawn in screen space.

const TAU = Math.PI * 2;

function polygon(context, points) {
  context.beginPath();
  context.moveTo(points[0][0], points[0][1]);
  for (let index = 1; index < points.length; index += 1) context.lineTo(points[index][0], points[index][1]);
  context.closePath();
}

function drawVapor(context, aircraft, time) {
  const intensity = Math.max(0, Math.min(1, (aircraft.speed - 58) / 55)) + (aircraft.boost ? 0.5 : 0);
  if (intensity <= 0.05) return;
  context.save();
  context.globalCompositeOperation = 'lighter';
  for (const side of [-1, 1]) {
    const startX = 640 + side * 148;
    const startY = 535;
    const flutter = Math.sin(time * 5 + side) * 4;
    const gradient = context.createLinearGradient(startX, startY, startX + side * 90, 720);
    gradient.addColorStop(0, `rgba(190, 244, 255, ${0.24 * intensity})`);
    gradient.addColorStop(0.42, `rgba(150, 224, 255, ${0.10 * intensity})`);
    gradient.addColorStop(1, 'rgba(120, 200, 255, 0)');
    context.fillStyle = gradient;
    context.beginPath();
    context.moveTo(startX, startY);
    context.lineTo(startX + side * 34 + flutter, 720);
    context.lineTo(startX + side * 82 + flutter, 720);
    context.closePath();
    context.fill();
  }
  context.restore();
}

function drawEngineGlow(context, aircraft, time) {
  const pulse = 0.78 + Math.sin(time * 18) * 0.12 + (aircraft.boost ? 0.35 : 0);
  context.save();
  context.globalCompositeOperation = 'lighter';
  for (const side of [-1, 1]) {
    const x = 640 + side * 68;
    const y = 568;
    const gradient = context.createRadialGradient(x, y, 0, x, y, aircraft.boost ? 36 : 24);
    gradient.addColorStop(0, `rgba(150, 246, 255, ${0.52 * pulse})`);
    gradient.addColorStop(0.35, `rgba(73, 190, 255, ${0.22 * pulse})`);
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    context.fillStyle = gradient;
    context.fillRect(x - 42, y - 42, 84, 84);
    if (aircraft.boost) {
      context.fillStyle = `rgba(255, 176, 86, ${0.22 * pulse})`;
      context.beginPath();
      context.ellipse(x, y + 18, 11, 28 + Math.sin(time * 28) * 4, 0, 0, TAU);
      context.fill();
    }
  }
  context.restore();
}

function drawChaseAircraft(context, aircraft, theme, time) {
  drawVapor(context, aircraft, time);
  drawEngineGlow(context, aircraft, time);

  context.save();
  context.translate(640 - aircraft.roll * 14, 530 - aircraft.pitch * 16);
  context.rotate(aircraft.roll * 0.72);
  const scaleFactor = 1 + Math.min(0.08, aircraft.speed / 1300);
  context.scale(scaleFactor, scaleFactor);

  // Twin tail fins and the horizontal stabilizer.
  for (const side of [-1, 1]) {
    context.fillStyle = '#0c3542';
    context.strokeStyle = '#061e29';
    context.lineWidth = 2;
    polygon(context, [
      [side * 46, 46],
      [side * 72, 54],
      [side * 84, 120],
      [side * 60, 112],
    ]);
    context.fill();
    context.stroke();
    context.fillStyle = '#ee8a4b';
    polygon(context, [
      [side * 73, 54],
      [side * 82, 94],
      [side * 68, 90],
    ]);
    context.fill();
  }
  context.fillStyle = '#1d6672';
  context.strokeStyle = '#082936';
  context.lineWidth = 2;
  polygon(context, [
    [-116, 82],
    [116, 82],
    [88, 108],
    [-88, 108],
  ]);
  context.fill();
  context.stroke();

  // Swept main wing with orange recognition bands.
  const wingGradient = context.createLinearGradient(-170, 0, 170, 60);
  wingGradient.addColorStop(0, '#f6e8c9');
  wingGradient.addColorStop(0.5, '#dfd0ae');
  wingGradient.addColorStop(1, '#f1dfbd');
  context.fillStyle = wingGradient;
  context.strokeStyle = '#163744';
  context.lineWidth = 3;
  polygon(context, [
    [-176, 16],
    [-108, -12],
    [108, -12],
    [176, 16],
    [132, 46],
    [-132, 46],
  ]);
  context.fill();
  context.stroke();
  context.fillStyle = '#ee8a4b';
  for (const side of [-1, 1]) {
    polygon(context, [
      [side * 118, 4],
      [side * 154, 16],
      [side * 132, 34],
      [side * 108, 24],
    ]);
    context.fill();
    context.fillStyle = '#153a47';
    polygon(context, [
      [side * 172, 14],
      [side * 190, 22],
      [side * 186, 48],
      [side * 166, 36],
    ]);
    context.fill();
    context.fillStyle = '#ee8a4b';
  }

  // Engine nacelles and pusher propellers.
  for (const side of [-1, 1]) {
    context.fillStyle = '#123d4b';
    context.strokeStyle = '#061e29';
    context.lineWidth = 2.5;
    context.beginPath();
    context.roundRect(side * 68 - 18, 12, 36, 56, 12);
    context.fill();
    context.stroke();
    context.fillStyle = '#0a202c';
    context.beginPath();
    context.ellipse(side * 68, 60, 16, 9, 0, 0, TAU);
    context.fill();
    context.save();
    context.translate(side * 68, 57);
    context.rotate(time * (aircraft.boost ? 28 : 18) * side);
    context.strokeStyle = 'rgba(180, 235, 245, 0.34)';
    context.lineWidth = 3;
    for (let blade = 0; blade < 4; blade += 1) {
      context.rotate(Math.PI / 2);
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(0, 24);
      context.stroke();
    }
    context.restore();
    context.strokeStyle = 'rgba(143, 244, 255, 0.42)';
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(side * 68, 57, 24, 0, TAU);
    context.stroke();
  }

  // Fuselage with a lit canopy and belly cargo pod.
  const hullGradient = context.createLinearGradient(-28, -70, 28, 80);
  hullGradient.addColorStop(0, '#2f8793');
  hullGradient.addColorStop(0.45, '#1c6672');
  hullGradient.addColorStop(1, '#0b303e');
  context.fillStyle = hullGradient;
  context.strokeStyle = '#061e29';
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(0, -88);
  context.bezierCurveTo(24, -66, 28, -18, 25, 38);
  context.bezierCurveTo(24, 65, 15, 86, 0, 92);
  context.bezierCurveTo(-15, 86, -24, 65, -25, 38);
  context.bezierCurveTo(-28, -18, -24, -66, 0, -88);
  context.closePath();
  context.fill();
  context.stroke();

  context.fillStyle = '#f3dfb9';
  context.beginPath();
  context.arc(0, -86, 9, 0, TAU);
  context.fill();
  context.fillStyle = '#ee8a4b';
  context.beginPath();
  context.arc(0, -88, 4, 0, TAU);
  context.fill();

  context.fillStyle = '#071b27';
  context.strokeStyle = '#5ec6d5';
  context.lineWidth = 2;
  context.beginPath();
  context.ellipse(0, -44, 17, 25, 0, 0, TAU);
  context.fill();
  context.stroke();
  context.fillStyle = 'rgba(158, 238, 255, 0.36)';
  context.beginPath();
  context.ellipse(-5, -51, 7, 12, -0.35, 0, TAU);
  context.fill();

  context.fillStyle = '#173d48';
  context.strokeStyle = '#071e28';
  context.lineWidth = 2;
  context.beginPath();
  context.roundRect(-20, 24, 40, 44, 10);
  context.fill();
  context.stroke();
  context.fillStyle = '#ee8a4b';
  context.fillRect(-18, 38, 36, 8);
  context.fillStyle = 'rgba(143, 244, 255, 0.72)';
  context.fillRect(-12, 52, 24, 3);

  // Panel lines and nav lights.
  context.strokeStyle = 'rgba(6, 30, 41, 0.46)';
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(-16, -20);
  context.lineTo(-17, 24);
  context.moveTo(16, -20);
  context.lineTo(17, 24);
  context.stroke();
  const strobe = Math.sin(time * 8) > 0.72 ? 1 : 0.45;
  context.save();
  context.globalCompositeOperation = 'lighter';
  context.fillStyle = `rgba(255, 78, 88, ${0.9 * strobe})`;
  context.beginPath();
  context.arc(-174, 19, 4.5, 0, TAU);
  context.fill();
  context.fillStyle = `rgba(92, 255, 171, ${0.9 * strobe})`;
  context.beginPath();
  context.arc(174, 19, 4.5, 0, TAU);
  context.fill();
  context.fillStyle = `rgba(245, 250, 255, ${0.85 * strobe})`;
  context.beginPath();
  context.arc(0, 108, 3.5, 0, TAU);
  context.fill();
  context.restore();

  context.restore();
}

function drawCockpitFrame(context, theme, time) {
  context.save();
  context.fillStyle = 'rgba(3, 10, 18, 0.62)';
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(112, 0);
  context.lineTo(52, 330);
  context.lineTo(0, 392);
  context.closePath();
  context.fill();
  context.beginPath();
  context.moveTo(1280, 0);
  context.lineTo(1168, 0);
  context.lineTo(1228, 330);
  context.lineTo(1280, 392);
  context.closePath();
  context.fill();

  const dash = context.createLinearGradient(0, 560, 0, 720);
  dash.addColorStop(0, 'rgba(8, 18, 28, 0.72)');
  dash.addColorStop(0.16, 'rgba(6, 15, 24, 0.96)');
  dash.addColorStop(1, '#03080f');
  context.fillStyle = dash;
  context.beginPath();
  context.moveTo(0, 602);
  context.quadraticCurveTo(640, 548, 1280, 602);
  context.lineTo(1280, 720);
  context.lineTo(0, 720);
  context.closePath();
  context.fill();
  context.strokeStyle = 'rgba(143, 244, 255, 0.24)';
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(0, 602);
  context.quadraticCurveTo(640, 548, 1280, 602);
  context.stroke();

  context.strokeStyle = 'rgba(5, 14, 23, 0.92)';
  context.lineWidth = 18;
  context.beginPath();
  context.moveTo(0, 660);
  context.lineTo(214, 550);
  context.stroke();
  context.beginPath();
  context.moveTo(1280, 660);
  context.lineTo(1066, 550);
  context.stroke();
  context.strokeStyle = 'rgba(143, 244, 255, 0.16)';
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(0, 651);
  context.lineTo(214, 541);
  context.stroke();
  context.beginPath();
  context.moveTo(1280, 651);
  context.lineTo(1066, 541);
  context.stroke();

  context.fillStyle = 'rgba(5, 15, 24, 0.88)';
  context.beginPath();
  context.roundRect(492, 618, 296, 92, 18);
  context.fill();
  context.strokeStyle = rgba(theme.hud, 0.26);
  context.lineWidth = 1.5;
  context.stroke();
  context.fillStyle = rgba(theme.hud, 0.45 + Math.sin(time * 3) * 0.08);
  for (let index = 0; index < 5; index += 1) {
    context.fillRect(518 + index * 48, 636, 28, 5);
  }
  context.fillStyle = rgba(theme.hudWarm, 0.7);
  context.fillRect(530, 660, 12, 12);
  context.fillRect(552, 660, 12, 12);
  context.fillStyle = rgba(theme.hud, 0.52);
  context.fillRect(574, 660, 12, 12);
  context.restore();
}

function rgba(hex, alpha) {
  if (typeof hex !== 'string') return `rgba(143, 244, 255, ${alpha})`;
  if (hex.startsWith('rgba(')) return hex.replace(/,\s*[0-9.]+\)$/, `, ${alpha})`);
  if (!hex.startsWith('#')) return hex;
  const value = hex.slice(1);
  const expanded = value.length === 3 ? value.split('').map((part) => part + part).join('') : value;
  const red = Number.parseInt(expanded.slice(0, 2), 16);
  const green = Number.parseInt(expanded.slice(2, 4), 16);
  const blue = Number.parseInt(expanded.slice(4, 6), 16);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

export function drawAircraft(context, aircraft, theme, time, viewMode) {
  if (viewMode === 'cockpit') drawCockpitFrame(context, theme, time);
  else drawChaseAircraft(context, aircraft, theme, time);
}
