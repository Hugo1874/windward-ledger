// HUD instruments, heading tape, radar, target markers, radio messages, title/mission select and
// pause/result panels. All text is drawn in the fixed 1280x720 logical space.

import { FIELD, FONT, MONO } from './config.js';
import { projectPoint } from './projection.js';

const TAU = Math.PI * 2;

function withAlpha(color, alpha) {
  if (typeof color !== 'string') return `rgba(143, 244, 255, ${alpha})`;
  if (color.startsWith('rgba(')) return color.replace(/,\s*[0-9.]+\)$/, `, ${alpha})`);
  if (!color.startsWith('#')) return color;
  const value = color.slice(1);
  const expanded = value.length === 3 ? value.split('').map((part) => part + part).join('') : value;
  const red = Number.parseInt(expanded.slice(0, 2), 16);
  const green = Number.parseInt(expanded.slice(2, 4), 16);
  const blue = Number.parseInt(expanded.slice(4, 6), 16);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function panel(context, x, y, width, height, theme, radius = 14) {
  context.save();
  context.fillStyle = theme.panel;
  context.strokeStyle = theme.panelLine;
  context.lineWidth = 1.4;
  context.shadowColor = 'rgba(0, 0, 0, 0.45)';
  context.shadowBlur = 18;
  context.shadowOffsetY = 6;
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fill();
  context.shadowColor = 'transparent';
  context.stroke();
  context.restore();
}

function text(context, value, x, y, size, color, align = 'left', weight = 600, family = FONT) {
  context.font = `${weight} ${size}px ${family}`;
  context.fillStyle = color;
  context.textAlign = align;
  context.textBaseline = 'alphabetic';
  context.fillText(value, x, y);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function formatScore(value) {
  return Math.round(value).toLocaleString('en-US');
}

function drawHeadingTape(context, aircraft, theme) {
  const centerX = FIELD.width / 2;
  const top = 24;
  panel(context, centerX - 196, top, 392, 62, theme, 12);
  const headingDegrees = (((aircraft.heading * 180) / Math.PI) % 360 + 360) % 360;
  context.save();
  context.beginPath();
  context.rect(centerX - 186, top + 4, 372, 38);
  context.clip();
  const pixelsPerDegree = 2.35;
  const first = Math.floor((headingDegrees - 46) / 5) * 5;
  for (let degree = first; degree <= headingDegrees + 46; degree += 5) {
    let difference = degree - headingDegrees;
    if (difference > 180) difference -= 360;
    if (difference < -180) difference += 360;
    const x = centerX + difference * pixelsPerDegree;
    const major = ((degree % 15) + 15) % 15 === 0;
    context.strokeStyle = withAlpha(theme.hud, major ? 0.72 : 0.32);
    context.lineWidth = major ? 2 : 1;
    context.beginPath();
    context.moveTo(x, top + 16);
    context.lineTo(x, top + (major ? 34 : 27));
    context.stroke();
    if (major) {
      const normalized = ((degree % 360) + 360) % 360;
      const cardinal = normalized === 0 ? 'N' : normalized === 90 ? 'E' : normalized === 180 ? 'S' : normalized === 270 ? 'W' : String(normalized).padStart(3, '0');
      text(context, cardinal, x, top + 14, cardinal.length === 1 ? 14 : 11, cardinal.length === 1 ? theme.hudWarm : theme.muted, 'center', 700, MONO);
    }
  }
  context.restore();
  context.fillStyle = theme.hudWarm;
  context.beginPath();
  context.moveTo(centerX - 6, top + 40);
  context.lineTo(centerX + 6, top + 40);
  context.lineTo(centerX, top + 50);
  context.closePath();
  context.fill();
  text(context, `HDG ${String(Math.round(headingDegrees)).padStart(3, '0')}°`, centerX, top + 74, 15, theme.ink, 'center', 700, MONO);
  context.save();
  context.translate(centerX, top + 78);
  context.rotate(-aircraft.roll * 0.8);
  context.strokeStyle = withAlpha(theme.hud, 0.45);
  context.lineWidth = 1.2;
  context.beginPath();
  context.arc(0, 0, 28, -Math.PI * 0.68, -Math.PI * 0.32);
  context.stroke();
  context.fillStyle = theme.hudWarm;
  context.beginPath();
  context.moveTo(0, -26);
  context.lineTo(-4, -34);
  context.lineTo(4, -34);
  context.closePath();
  context.fill();
  context.restore();
}

function drawDial(context, centerX, centerY, radius, value, max, label, unit, color, theme) {
  const background = context.createRadialGradient(centerX - radius * 0.25, centerY - radius * 0.3, 2, centerX, centerY, radius);
  background.addColorStop(0, 'rgba(22, 46, 62, 0.92)');
  background.addColorStop(1, 'rgba(3, 11, 19, 0.94)');
  context.fillStyle = background;
  context.beginPath();
  context.arc(centerX, centerY, radius, 0, TAU);
  context.fill();
  context.strokeStyle = withAlpha(theme.hud, 0.34);
  context.lineWidth = 2;
  context.stroke();
  const start = Math.PI * 0.78;
  const sweep = Math.PI * 1.44;
  for (let index = 0; index <= 10; index += 1) {
    const angle = start + (index / 10) * sweep;
    const major = index % 2 === 0;
    const inner = radius - (major ? 12 : 8);
    context.strokeStyle = withAlpha(theme.hud, major ? 0.72 : 0.34);
    context.lineWidth = major ? 2 : 1;
    context.beginPath();
    context.moveTo(centerX + Math.cos(angle) * inner, centerY + Math.sin(angle) * inner);
    context.lineTo(centerX + Math.cos(angle) * (radius - 3), centerY + Math.sin(angle) * (radius - 3));
    context.stroke();
  }
  const fraction = clamp(value / max, 0, 1);
  const needleAngle = start + fraction * sweep;
  context.save();
  context.translate(centerX, centerY);
  context.rotate(needleAngle);
  context.strokeStyle = color;
  context.shadowColor = color;
  context.shadowBlur = 8;
  context.lineWidth = 2.5;
  context.beginPath();
  context.moveTo(-6, 0);
  context.lineTo(radius - 15, 0);
  context.stroke();
  context.restore();
  context.fillStyle = theme.ink;
  context.beginPath();
  context.arc(centerX, centerY, 5, 0, TAU);
  context.fill();
  text(context, String(Math.round(value)), centerX, centerY + 28, 17, theme.ink, 'center', 700, MONO);
  text(context, unit, centerX, centerY + 42, 9, theme.muted, 'center', 600, MONO);
  text(context, label, centerX, centerY + radius + 18, 11, theme.hud, 'center', 700);
}

function drawInstrumentPanel(context, aircraft, theme) {
  const x = 24;
  const y = 112;
  panel(context, x, y, 246, 246, theme, 16);
  drawDial(context, x + 70, y + 76, 54, aircraft.speed, 130, 'AIRSPEED', 'm/s', theme.hud, theme);
  drawDial(context, x + 178, y + 76, 54, aircraft.position.y, 360, 'ALTITUDE', 'm', theme.hudWarm, theme);

  const bars = [
    { label: 'THR', value: aircraft.throttle, color: theme.hud, display: `${Math.round(aircraft.throttle * 100)}%` },
    {
      label: 'FUEL',
      value: aircraft.fuel / 100,
      color: aircraft.fuel < 20 ? theme.hudDanger : theme.hudWarm,
      display: `${Math.max(0, Math.round(aircraft.fuel))}%`,
    },
    {
      label: 'HULL',
      value: aircraft.hull / 100,
      color: aircraft.hull < 35 ? theme.hudDanger : theme.hudOk,
      display: `${Math.max(0, Math.round(aircraft.hull))}%`,
    },
  ];
  bars.forEach((bar, index) => {
    const barY = y + 158 + index * 27;
    text(context, bar.label, x + 18, barY + 10, 11, theme.muted, 'left', 700, MONO);
    context.fillStyle = 'rgba(255, 255, 255, 0.09)';
    context.beginPath();
    context.roundRect(x + 60, barY, 132, 11, 5);
    context.fill();
    context.fillStyle = bar.color;
    context.shadowColor = bar.color;
    context.shadowBlur = 8;
    context.beginPath();
    context.roundRect(x + 60, barY, Math.max(2, 132 * clamp(bar.value, 0, 1)), 11, 5);
    context.fill();
    context.shadowBlur = 0;
    text(context, bar.display, x + 230, barY + 10, 11, theme.ink, 'right', 700, MONO);
  });
  if (aircraft.boost) {
    context.save();
    context.shadowColor = theme.hudWarm;
    context.shadowBlur = 12;
    text(context, 'BOOST', x + 224, y + 18, 12, theme.hudWarm, 'right', 800, MONO);
    context.restore();
  } else {
    text(context, 'CRUISE', x + 224, y + 18, 10, theme.muted, 'right', 600, MONO);
  }
}

function mapPoint(x, z) {
  return {
    x: 1028 + ((x + 420) / 840) * 204,
    y: 166 + ((z + 300) / 1900) * 132,
  };
}

function drawRadar(context, state, theme, time) {
  const x = 1004;
  const y = 112;
  panel(context, x, y, 252, 252, theme, 16);
  text(context, state.mission.name.toUpperCase(), x + 18, y + 26, 16, theme.ink, 'left', 800);
  text(context, `${state.mission.difficulty} · ${state.mission.subtitle.toUpperCase()}`, x + 18, y + 44, 10, theme.muted, 'left', 700, MONO);
  const mapX = x + 18;
  const mapY = y + 54;
  context.fillStyle = 'rgba(3, 13, 22, 0.72)';
  context.strokeStyle = withAlpha(theme.hud, 0.18);
  context.lineWidth = 1;
  context.beginPath();
  context.roundRect(mapX, mapY, 216, 146, 10);
  context.fill();
  context.stroke();
  context.save();
  context.beginPath();
  context.roundRect(mapX, mapY, 216, 146, 10);
  context.clip();
  context.strokeStyle = withAlpha(theme.hud, 0.08);
  for (let line = 1; line < 6; line += 1) {
    context.beginPath();
    context.moveTo(mapX + (216 / 6) * line, mapY);
    context.lineTo(mapX + (216 / 6) * line, mapY + 146);
    context.stroke();
  }
  for (let line = 1; line < 4; line += 1) {
    context.beginPath();
    context.moveTo(mapX, mapY + (146 / 4) * line);
    context.lineTo(mapX + 216, mapY + (146 / 4) * line);
    context.stroke();
  }
  for (const island of state.terrain.islands) {
    const point = mapPoint(island.x, island.z);
    context.fillStyle = withAlpha(island.kind === 'airfield' ? theme.hudWarm : theme.grassLight, 0.55);
    context.beginPath();
    context.arc(point.x, point.y, clamp(island.radius / 42, 3, 11), 0, TAU);
    context.fill();
  }
  context.strokeStyle = withAlpha(theme.hud, 0.26);
  context.lineWidth = 1.2;
  context.beginPath();
  state.route.forEach((ring, index) => {
    const point = mapPoint(ring.center.x, ring.center.z);
    if (index === 0) context.moveTo(point.x, point.y);
    else context.lineTo(point.x, point.y);
  });
  context.stroke();
  state.route.forEach((ring) => {
    const point = mapPoint(ring.center.x, ring.center.z);
    const active = ring.index === state.aircraft.ringsPassed;
    context.fillStyle = ring.collected
      ? withAlpha(theme.muted, 0.4)
      : active
        ? theme.hudWarm
        : withAlpha(theme.hud, 0.74);
    context.beginPath();
    context.arc(point.x, point.y, active ? 4.5 + Math.sin(time * 4) : 3, 0, TAU);
    context.fill();
  });
  if (state.terrain.runway) {
    const runwayPoint = mapPoint(state.terrain.runway.x, state.terrain.runway.z);
    context.strokeStyle = theme.hudWarm;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(runwayPoint.x - 6, runwayPoint.y);
    context.lineTo(runwayPoint.x + 6, runwayPoint.y);
    context.stroke();
  }
  const aircraftPoint = mapPoint(state.aircraft.position.x, state.aircraft.position.z);
  context.save();
  context.translate(aircraftPoint.x, aircraftPoint.y);
  context.rotate(state.aircraft.heading);
  context.fillStyle = theme.ink;
  context.beginPath();
  context.moveTo(0, -7);
  context.lineTo(5, 6);
  context.lineTo(0, 3);
  context.lineTo(-5, 6);
  context.closePath();
  context.fill();
  context.restore();
  context.strokeStyle = withAlpha(theme.hud, 0.28 + 0.12 * Math.sin(time * 2));
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(aircraftPoint.x, aircraftPoint.y);
  context.lineTo(aircraftPoint.x, aircraftPoint.y - 44);
  context.stroke();
  context.restore();

  const target = activeTargetFor(state);
  const distance = target
    ? Math.round(
        Math.hypot(
          state.aircraft.position.x - target.center.x,
          state.aircraft.position.y - target.center.y,
          state.aircraft.position.z - target.center.z,
        ),
      )
    : 0;
  text(context, target ? `${target.kind === 'ring' ? 'GATE' : 'RUNWAY'} ${distance}m` : 'ROUTE COMPLETE', x + 18, y + 222, 12, theme.hudWarm, 'left', 800, MONO);
  text(context, `T+${state.aircraft.elapsed.toFixed(1)}s`, x + 234, y + 222, 11, theme.muted, 'right', 700, MONO);
  text(context, `SCORE ${formatScore(state.aircraft.score)}`, x + 234, y + 240, 11, theme.ink, 'right', 700, MONO);
}

function activeTargetFor(state) {
  if (state.aircraft.ringsPassed < state.route.length) {
    const ring = state.route[state.aircraft.ringsPassed];
    return { kind: 'ring', center: ring.center, index: ring.index, total: state.route.length };
  }
  if (state.terrain.runway) {
    return { kind: 'runway', center: { x: state.terrain.runway.x, y: state.terrain.runway.y, z: state.terrain.runway.z }, total: state.route.length };
  }
  return null;
}

function drawTargetMarker(context, camera, state, theme, time) {
  const target = activeTargetFor(state);
  if (!target) return;
  const screen = projectPoint(camera, target.center);
  const distance = Math.round(
    Math.hypot(
      state.aircraft.position.x - target.center.x,
      state.aircraft.position.y - target.center.y,
      state.aircraft.position.z - target.center.z,
    ),
  );
  if (screen && screen.x > 28 && screen.x < FIELD.width - 28 && screen.y > 96 && screen.y < FIELD.height - 120) {
    const color = target.kind === 'ring' ? theme.hudWarm : theme.hudOk;
    const radius = target.kind === 'ring' ? 28 : 24;
    context.save();
    context.strokeStyle = withAlpha(color, 0.86);
    context.shadowColor = color;
    context.shadowBlur = 10;
    context.lineWidth = 2;
    for (let corner = 0; corner < 4; corner += 1) {
      const startAngle = corner * (Math.PI / 2) + 0.25;
      context.beginPath();
      context.arc(screen.x, screen.y, radius, startAngle, startAngle + 0.78);
      context.stroke();
    }
    context.restore();
    text(
      context,
      `${target.kind === 'ring' ? 'GATE' : 'RWY'} ${distance}m`,
      screen.x,
      screen.y - radius - 12,
      12,
      color,
      'center',
      800,
      MONO,
    );
    return;
  }

  const dx = target.center.x - state.aircraft.position.x;
  const dz = target.center.z - state.aircraft.position.z;
  const bearing = Math.atan2(dx, dz) - state.aircraft.heading;
  const dy = target.center.y - state.aircraft.position.y;
  const directionX = Math.sin(bearing);
  const directionY = -clamp(dy / Math.max(80, Math.abs(dx) + Math.abs(dz)), -0.6, 0.6);
  const length = Math.hypot(directionX, directionY) || 1;
  const arrowX = FIELD.width / 2 + (directionX / length) * 246;
  const arrowY = FIELD.height / 2 + (directionY / length) * 198;
  const angle = Math.atan2(directionY, directionX);
  const color = target.kind === 'ring' ? theme.hudWarm : theme.hudOk;
  context.save();
  context.translate(arrowX, arrowY);
  context.rotate(angle);
  context.fillStyle = color;
  context.shadowColor = color;
  context.shadowBlur = 12;
  context.beginPath();
  context.moveTo(18, 0);
  context.lineTo(-8, -10);
  context.lineTo(-2, 0);
  context.lineTo(-8, 10);
  context.closePath();
  context.fill();
  context.restore();
  text(context, `${target.kind === 'ring' ? 'GATE' : 'RWY'} ${distance}m`, arrowX, arrowY + 28, 12, color, 'center', 800, MONO);
}

function drawReticle(context, theme, aircraft) {
  const centerX = FIELD.width / 2;
  const centerY = FIELD.height / 2;
  context.save();
  context.strokeStyle = withAlpha(theme.hud, 0.34);
  context.lineWidth = 1.4;
  context.beginPath();
  context.arc(centerX, centerY, 18, 0, TAU);
  context.stroke();
  context.beginPath();
  context.moveTo(centerX - 34, centerY);
  context.lineTo(centerX - 10, centerY);
  context.moveTo(centerX + 10, centerY);
  context.lineTo(centerX + 34, centerY);
  context.moveTo(centerX, centerY - 34);
  context.lineTo(centerX, centerY - 10);
  context.moveTo(centerX, centerY + 10);
  context.lineTo(centerX, centerY + 34);
  context.stroke();
  context.fillStyle = withAlpha(theme.hudWarm, 0.9);
  context.beginPath();
  context.arc(centerX + Math.sin(aircraft.roll) * 42, centerY - Math.sin(aircraft.pitch) * 24, 3.5, 0, TAU);
  context.fill();
  context.restore();
}

function drawMessage(context, state, theme, y) {
  if (state.messageTimer <= 0 || !state.message) return;
  const alpha = Math.min(1, state.messageTimer * 1.8);
  const color = state.messageKind === 'danger' ? theme.hudDanger : state.messageKind === 'good' ? theme.hudOk : theme.hud;
  context.save();
  context.globalAlpha = alpha;
  context.font = `700 17px ${FONT}`;
  const width = context.measureText(state.message).width + 40;
  context.fillStyle = withAlpha(theme.panel, 0.86);
  context.strokeStyle = withAlpha(color, 0.66);
  context.lineWidth = 1.2;
  context.beginPath();
  context.roundRect(FIELD.width / 2 - width / 2, y, width, 34, 10);
  context.fill();
  context.stroke();
  text(context, state.message, FIELD.width / 2, y + 23, 17, color, 'center', 700);
  context.restore();
}

function drawObjective(context, state, theme, viewMode) {
  const ribbonY = viewMode === 'cockpit' ? 500 : 626;
  const target = activeTargetFor(state);
  const width = 560;
  const x = (FIELD.width - width) / 2;
  panel(context, x, ribbonY, width, 68, theme, 14);
  if (target) {
    const distance = Math.round(
      Math.hypot(
        state.aircraft.position.x - target.center.x,
        state.aircraft.position.y - target.center.y,
        state.aircraft.position.z - target.center.z,
      ),
    );
    const heading = target.kind === 'ring' ? `GATE ${target.index + 1} / ${target.total}` : `LAND AT ${state.mission.runway.name.toUpperCase()}`;
    const instruction =
      target.kind === 'ring'
        ? `${distance}m ahead · bank, pitch and thread the light`
        : `${distance}m · line up, ease the throttle and touch down`;
    text(context, heading, FIELD.width / 2, ribbonY + 27, 16, theme.hudWarm, 'center', 800, MONO);
    text(context, instruction, FIELD.width / 2, ribbonY + 49, 13, theme.ink, 'center', 600);
  } else {
    text(context, 'ROUTE COMPLETE', FIELD.width / 2, ribbonY + 40, 20, theme.hudOk, 'center', 800);
  }
  const progressWidth = 220;
  const progressX = FIELD.width / 2 - progressWidth / 2;
  const progressY = ribbonY + 58;
  context.fillStyle = 'rgba(255,255,255,0.10)';
  context.beginPath();
  context.roundRect(progressX, progressY, progressWidth, 4, 2);
  context.fill();
  context.fillStyle = theme.hudWarm;
  context.beginPath();
  context.roundRect(progressX, progressY, Math.max(3, progressWidth * (state.aircraft.ringsPassed / state.route.length)), 4, 2);
  context.fill();
  drawMessage(context, state, theme, ribbonY - 44);
}

export function drawHud(context, state, camera, theme, time, viewMode) {
  drawReticle(context, theme, state.aircraft);
  drawTargetMarker(context, camera, state, theme, time);
  drawHeadingTape(context, state.aircraft, theme);
  drawInstrumentPanel(context, state.aircraft, theme);
  drawRadar(context, state, theme, time);
  drawObjective(context, state, theme, viewMode);
}

function drawMissionCard(context, mission, x, y, width, height, selected, theme) {
  context.save();
  context.fillStyle = selected ? 'rgba(10, 34, 46, 0.86)' : 'rgba(4, 15, 26, 0.68)';
  context.strokeStyle = selected ? theme.hudWarm : withAlpha(theme.hud, 0.25);
  context.lineWidth = selected ? 2.2 : 1.2;
  context.shadowColor = selected ? withAlpha(theme.hudWarm, 0.25) : 'transparent';
  context.shadowBlur = selected ? 20 : 0;
  context.beginPath();
  context.roundRect(x, y, width, height, 14);
  context.fill();
  context.shadowBlur = 0;
  context.stroke();
  text(context, String(mission.number).padStart(2, '0'), x + 18, y + 34, 22, selected ? theme.hudWarm : theme.muted, 'left', 800, MONO);
  text(context, mission.name.toUpperCase(), x + 58, y + 32, 18, theme.ink, 'left', 800);
  text(context, mission.subtitle.toUpperCase(), x + 18, y + 56, 10, theme.muted, 'left', 700, MONO);
  text(context, mission.difficulty, x + width - 16, y + 32, 10, selected ? theme.hudWarm : theme.muted, 'right', 800, MONO);
  text(context, mission.briefing, x + 18, y + 82, 12, theme.ink, 'left', 500);
  text(context, `FUEL ${mission.fuel}%  ·  ${mission.rings.length} GATES`, x + 18, y + height - 14, 10, theme.hud, 'left', 700, MONO);
  context.restore();
}

export function drawTitle(context, state, theme, time) {
  const shade = context.createLinearGradient(0, 0, 0, FIELD.height);
  shade.addColorStop(0, 'rgba(2, 9, 20, 0.08)');
  shade.addColorStop(0.45, 'rgba(2, 9, 20, 0.22)');
  shade.addColorStop(1, 'rgba(2, 8, 17, 0.84)');
  context.fillStyle = shade;
  context.fillRect(0, 0, FIELD.width, FIELD.height);
  context.save();
  context.shadowColor = withAlpha(theme.hudWarm, 0.38);
  context.shadowBlur = 28;
  text(context, 'ARCHIPELAGO AIR MAIL  //  SORTIE BOARD', 72, 88, 12, theme.hud, 'left', 800, MONO);
  text(context, 'WINDWARD', 66, 174, 76, theme.ink, 'left', 800);
  text(context, 'LEDGER', 66, 244, 76, theme.hudWarm, 'left', 800);
  context.restore();
  text(context, 'A hand-built flight game about weather, fuel and keeping a promise.', 72, 282, 17, theme.ink, 'left', 500);
  text(context, 'Fly the gates. Read the sky. Bring it home.', 72, 308, 13, theme.muted, 'left', 600, MONO);
  const cardWidth = 366;
  const cardGap = 22;
  const startX = 72;
  const cardY = 456;
  state.missionList.forEach((mission, index) => {
    drawMissionCard(context, mission, startX + index * (cardWidth + cardGap), cardY, cardWidth, 142, index === state.missionIndex, theme);
  });
  text(context, '1 2 3  SELECT SORTIE     ENTER  LAUNCH', FIELD.width / 2, 630, 16, theme.hudWarm, 'center', 800, MONO);
  text(
    context,
    'W/S pitch  ·  A/D bank  ·  Shift/Ctrl throttle  ·  Space boost  ·  drag mouse / wheel  ·  C camera  ·  P pause',
    FIELD.width / 2,
    662,
    13,
    theme.ink,
    'center',
    600,
  );
  text(context, 'No network. No downloads. Just the route ahead.', FIELD.width / 2, 690, 11, theme.muted, 'center', 600, MONO);
}

export function drawPaused(context, state, theme) {
  context.fillStyle = 'rgba(1, 7, 15, 0.64)';
  context.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(context, 366, 184, 548, 332, theme, 20);
  text(context, 'PAUSED', FIELD.width / 2, 252, 44, theme.ink, 'center', 800);
  text(context, state.mission.name.toUpperCase(), FIELD.width / 2, 288, 14, theme.hudWarm, 'center', 800, MONO);
  text(context, 'W/S pitch  ·  A/D bank  ·  Shift/Ctrl throttle', FIELD.width / 2, 340, 14, theme.ink, 'center', 600);
  text(context, 'Space boost  ·  drag mouse to steer  ·  wheel throttle', FIELD.width / 2, 366, 14, theme.ink, 'center', 600);
  text(context, 'C switches chase / cockpit camera', FIELD.width / 2, 392, 14, theme.muted, 'center', 600);
  text(context, 'P or Esc resumes  ·  R restarts the sortie', FIELD.width / 2, 452, 16, theme.hudWarm, 'center', 800);
}

export function drawComplete(context, state, theme) {
  context.fillStyle = 'rgba(1, 10, 18, 0.66)';
  context.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(context, 330, 138, 620, 444, theme, 22);
  text(context, 'SORTIE COMPLETE', FIELD.width / 2, 212, 42, theme.hudOk, 'center', 800);
  text(context, state.mission.name.toUpperCase(), FIELD.width / 2, 248, 14, theme.hudWarm, 'center', 800, MONO);
  text(context, formatScore(state.aircraft.score), FIELD.width / 2, 330, 62, theme.ink, 'center', 800, MONO);
  text(context, 'FINAL SCORE', FIELD.width / 2, 354, 11, theme.muted, 'center', 700, MONO);
  const stats = [
    ['TIME', `${state.aircraft.elapsed.toFixed(1)}s`],
    ['FUEL', `${Math.max(0, Math.round(state.aircraft.fuel))}%`],
    ['HULL', `${Math.max(0, Math.round(state.aircraft.hull))}%`],
    ['LANDING', `${Math.round(state.aircraft.landingQuality * 100)}%`],
  ];
  stats.forEach((entry, index) => {
    const x = 398 + index * 132;
    text(context, entry[0], x, 418, 10, theme.muted, 'center', 700, MONO);
    text(context, entry[1], x, 444, 18, theme.ink, 'center', 800, MONO);
  });
  const nextMission = state.missionIndex + 1 < state.missionList.length;
  text(context, nextMission ? 'ENTER  NEXT SORTIE     ·     R  REPLAY' : 'ENTER  RETURN TO SORTIE BOARD     ·     R  REPLAY', FIELD.width / 2, 526, 15, theme.hudWarm, 'center', 800, MONO);
}

export function drawCrashed(context, state, theme) {
  context.fillStyle = 'rgba(16, 2, 6, 0.64)';
  context.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(context, 360, 174, 560, 372, theme, 22);
  text(context, 'SORTIE LOST', FIELD.width / 2, 244, 42, theme.hudDanger, 'center', 800);
  text(context, state.mission.name.toUpperCase(), FIELD.width / 2, 280, 14, theme.hudWarm, 'center', 800, MONO);
  const reason =
    state.aircraft.fuel <= 0
      ? 'Fuel exhausted before the airfield.'
      : state.aircraft.hull <= 0
        ? 'Hull destroyed by storm or impact.'
        : 'Terrain impact — keep the aircraft clear of the ridge.';
  text(context, reason, FIELD.width / 2, 340, 16, theme.ink, 'center', 600);
  text(context, `GATES ${state.aircraft.ringsPassed} / ${state.route.length}  ·  SCORE ${formatScore(state.aircraft.score)}`, FIELD.width / 2, 394, 16, theme.hud, 'center', 700, MONO);
  text(context, 'ENTER  RETRY SORTIE     ·     R  RESTART', FIELD.width / 2, 486, 16, theme.hudWarm, 'center', 800, MONO);
}
