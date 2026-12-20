// Paints the world behind the HUD: sky, sea, clouds, faceted islands, runways, glowing gates, storm
// cells and weather. All geometry is projected from the same camera the flight model moves.

import { FIELD } from './config.js';
import { add, cross, dot, normalize, projectMany, projectPoint, scale, subtract } from './projection.js';

const TAU = Math.PI * 2;
const WORLD_UP = { x: 0, y: 1, z: 0 };

function polygonPath(context, points) {
  context.beginPath();
  context.moveTo(points[0].x, points[0].y);
  for (let index = 1; index < points.length; index += 1) context.lineTo(points[index].x, points[index].y);
  context.closePath();
}

function fillPolygon(context, points, fill, stroke = null, lineWidth = 1) {
  if (!points || points.length < 3) return;
  polygonPath(context, points);
  context.fillStyle = fill;
  context.fill();
  if (stroke) {
    context.strokeStyle = stroke;
    context.lineWidth = lineWidth;
    context.stroke();
  }
}

function rgbaFromTheme(theme, key, alpha) {
  const value = theme[key];
  if (typeof value === 'string' && value.startsWith('rgba(')) {
    return value.replace(/,\s*[0-9.]+\)$/, `, ${alpha})`);
  }
  return value;
}

function drawSky(context, camera, state, theme, time) {
  const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
  gradient.addColorStop(0, theme.sky[0]);
  gradient.addColorStop(0.34, theme.sky[1]);
  gradient.addColorStop(0.66, theme.sky[2]);
  gradient.addColorStop(1, theme.sky[3]);
  context.fillStyle = gradient;
  context.fillRect(0, 0, FIELD.width, FIELD.height);

  if (theme.stars > 0) {
    for (let index = 0; index < 110; index += 1) {
      const x = (index * 197.37 + Math.sin(time * 0.03 + index) * 2) % FIELD.width;
      const y = ((index * 83.71) % 430) + 8;
      const alpha = 0.28 + 0.55 * Math.abs(Math.sin(index * 12.9898 + time * 0.6));
      context.fillStyle = `rgba(220, 235, 255, ${alpha.toFixed(3)})`;
      context.fillRect(x, y, index % 11 === 0 ? 2 : 1, index % 11 === 0 ? 2 : 1);
    }
  }

  const sunAzimuth = theme.name === 'storm' ? 0.9 : theme.name === 'night' ? -0.65 : 0.52;
  const sunHeight = theme.name === 'night' ? 1500 : 1050;
  const sunPoint = {
    x: camera.position.x + Math.sin(sunAzimuth) * 9000,
    y: sunHeight,
    z: camera.position.z + Math.cos(sunAzimuth) * 9000,
  };
  let sunScreen = projectPoint(camera, sunPoint);
  if (!sunScreen) {
    const relativeAngle = Math.atan2(Math.sin(sunAzimuth) - camera.forward.x, Math.cos(sunAzimuth) - camera.forward.z);
    sunScreen = { x: FIELD.width * 0.5 + relativeAngle * 420, y: FIELD.height * 0.27, scale: 1 };
  }
  const glowRadius = theme.name === 'storm' ? 95 : theme.name === 'night' ? 78 : 128;
  const glow = context.createRadialGradient(sunScreen.x, sunScreen.y, 0, sunScreen.x, sunScreen.y, glowRadius);
  glow.addColorStop(0, theme.sunGlow);
  glow.addColorStop(0.28, theme.sunGlow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = glow;
  context.fillRect(sunScreen.x - glowRadius, sunScreen.y - glowRadius, glowRadius * 2, glowRadius * 2);
  context.beginPath();
  context.arc(sunScreen.x, sunScreen.y, theme.name === 'storm' ? 20 : theme.name === 'night' ? 24 : 30, 0, TAU);
  context.fillStyle = theme.sun;
  context.fill();
  if (theme.name === 'night') {
    context.beginPath();
    context.arc(sunScreen.x + 9, sunScreen.y - 6, 21, 0, TAU);
    context.fillStyle = theme.sky[1];
    context.fill();
  }

  const clouds = state.terrain.clouds
    .map((cloud) => ({ cloud, screen: projectPoint(camera, cloud) }))
    .filter((entry) => entry.screen && entry.screen.z > 50 && entry.screen.z < 2200)
    .sort((left, right) => right.screen.z - left.screen.z);
  for (const { cloud, screen } of clouds) {
    if (screen.x < -260 || screen.x > FIELD.width + 260 || screen.y < -180 || screen.y > FIELD.height + 80) continue;
    const size = Math.max(18, Math.min(230, cloud.radius * screen.scale * 1.15));
    const alpha = theme.name === 'storm' ? 0.72 : 0.62;
    for (let lobe = 0; lobe < 6; lobe += 1) {
      const offsetX = (lobe - 2.5) * size * 0.28;
      const offsetY = Math.sin(lobe * 2.1 + cloud.seed * 8) * size * 0.12;
      const lobeRadius = size * (0.45 + ((lobe * 37) % 19) / 70);
      const cloudGradient = context.createRadialGradient(
        screen.x + offsetX,
        screen.y + offsetY,
        0,
        screen.x + offsetX,
        screen.y + offsetY,
        lobeRadius,
      );
      cloudGradient.addColorStop(0, rgbaFromTheme(theme, 'cloudLight', alpha));
      cloudGradient.addColorStop(0.62, rgbaFromTheme(theme, 'cloudDark', alpha * 0.72));
      cloudGradient.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = cloudGradient;
      context.fillRect(
        screen.x + offsetX - lobeRadius,
        screen.y + offsetY - lobeRadius,
        lobeRadius * 2,
        lobeRadius * 2,
      );
    }
  }
  return sunScreen;
}

function horizonPoints(camera) {
  const yaw = Math.atan2(camera.forward.x, camera.forward.z);
  const horizontal = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
  const side = { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) };
  const distance = 18000;
  const leftWorld = {
    x: camera.position.x + horizontal.x * distance - side.x * distance * 1.5,
    y: 0,
    z: camera.position.z + horizontal.z * distance - side.z * distance * 1.5,
  };
  const rightWorld = {
    x: camera.position.x + horizontal.x * distance + side.x * distance * 1.5,
    y: 0,
    z: camera.position.z + horizontal.z * distance + side.z * distance * 1.5,
  };
  const left = projectPoint(camera, leftWorld);
  const right = projectPoint(camera, rightWorld);
  if (!left || !right || Math.abs(right.x - left.x) < 2) {
    const fallback = FIELD.height * (0.44 + camera.forward.y * 0.3);
    return { leftY: fallback, rightY: fallback };
  }
  const slope = (right.y - left.y) / (right.x - left.x);
  return {
    leftY: left.y + slope * (0 - left.x),
    rightY: left.y + slope * (FIELD.width - left.x),
  };
}

function drawSea(context, camera, state, theme, time, sunScreen) {
  const { leftY, rightY } = horizonPoints(camera);
  const averageY = (leftY + rightY) / 2;
  const gradient = context.createLinearGradient(0, averageY, 0, FIELD.height);
  gradient.addColorStop(0, theme.sea[0]);
  gradient.addColorStop(0.46, theme.sea[1]);
  gradient.addColorStop(1, theme.sea[2]);
  context.beginPath();
  context.moveTo(0, leftY);
  context.lineTo(FIELD.width, rightY);
  context.lineTo(FIELD.width, FIELD.height);
  context.lineTo(0, FIELD.height);
  context.closePath();
  context.fillStyle = gradient;
  context.fill();

  context.save();
  context.beginPath();
  context.moveTo(0, leftY);
  context.lineTo(FIELD.width, rightY);
  context.lineTo(FIELD.width, FIELD.height);
  context.lineTo(0, FIELD.height);
  context.closePath();
  context.clip();
  for (let row = 0; row < 18; row += 1) {
    const ratio = (row + 0.6) / 18;
    const y = averageY + (FIELD.height - averageY) * Math.pow(ratio, 1.55);
    const wave = Math.sin(time * 0.7 + row * 1.9 + camera.position.x * 0.006) * (4 + ratio * 9);
    context.beginPath();
    context.moveTo(-40, y + wave * 0.25);
    for (let x = -40; x <= FIELD.width + 40; x += 80) {
      const ripple = Math.sin(x * 0.014 + time * 1.4 + row * 2.3) * (2.5 + ratio * 6);
      context.lineTo(x, y + ripple);
    }
    context.strokeStyle = rgbaFromTheme(theme, 'foam', 0.08 + ratio * 0.18);
    context.lineWidth = 1 + ratio * 2.2;
    context.stroke();
  }
  if (sunScreen) {
    const reflection = context.createLinearGradient(0, averageY, 0, FIELD.height);
    reflection.addColorStop(0, rgbaFromTheme(theme, 'sunGlow', 0.36));
    reflection.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = reflection;
    context.beginPath();
    context.moveTo(sunScreen.x - 20, averageY);
    context.lineTo(sunScreen.x + 20, averageY);
    context.lineTo(sunScreen.x + 150, FIELD.height);
    context.lineTo(sunScreen.x - 150, FIELD.height);
    context.closePath();
    context.fill();
  }
  context.restore();

  context.beginPath();
  context.moveTo(0, leftY);
  context.lineTo(FIELD.width, rightY);
  context.strokeStyle = rgbaFromTheme(theme, 'sunGlow', 0.42);
  context.lineWidth = 2.5;
  context.stroke();
  context.fillStyle = rgbaFromTheme(theme, 'sunGlow', 0.10);
  context.fillRect(0, Math.min(leftY, rightY) - 10, FIELD.width, 26);
}

function islandPalette(island, theme) {
  if (island.kind === 'grass') {
    return { light: theme.grassLight, dark: theme.grassDark, rock: theme.rock };
  }
  if (island.kind === 'volcano') {
    return { light: theme.rockLight, dark: theme.rockDark, rock: theme.rock };
  }
  return { light: theme.rockLight, dark: theme.rockDark, rock: theme.rock };
}

function drawIsland(context, camera, island, theme, time) {
  const base = projectMany(camera, island.base);
  if (!base) return;
  fillPolygon(context, base, theme.sandDark, rgbaFromTheme(theme, 'foam', 0.55), 2);

  if (island.kind === 'airfield') {
    const middle = projectMany(camera, island.mid);
    if (middle) fillPolygon(context, middle, theme.sand, rgbaFromTheme(theme, 'foam', 0.28), 1.5);
    const top = projectMany(camera, island.top);
    if (top) fillPolygon(context, top, theme.grassDark, theme.grassLight, 2);
    return;
  }

  const middle = projectMany(camera, island.mid);
  if (middle) fillPolygon(context, middle, theme.grassDark, null);
  const palette = islandPalette(island, theme);
  const facets = island.facets
    .map((facet) => ({ facet, screen: projectMany(camera, facet.points) }))
    .filter((entry) => entry.screen)
    .sort((left, right) => {
      const leftDepth = left.screen.reduce((sum, point) => sum + point.z, 0) / left.screen.length;
      const rightDepth = right.screen.reduce((sum, point) => sum + point.z, 0) / right.screen.length;
      return rightDepth - leftDepth;
    });
  for (const { facet, screen } of facets) {
    const fill = facet.tone === 'light' ? palette.light : facet.tone === 'dark' ? palette.dark : palette.rock;
    fillPolygon(context, screen, fill, rgbaFromTheme(theme, 'cloudDark', 0.28), 0.8);
  }

  if (island.snowCap) {
    const snow = projectMany(camera, island.snowCap);
    if (snow) fillPolygon(context, snow, theme.snow, null);
  }
  if (island.crater) {
    const craterCenter = projectPoint(camera, island.crater.center);
    if (craterCenter) {
      const pulse = 0.72 + Math.sin(time * 2.2 + island.seed) * 0.18;
      const glow = context.createRadialGradient(
        craterCenter.x,
        craterCenter.y,
        0,
        craterCenter.x,
        craterCenter.y,
        Math.max(14, craterCenter.scale * island.crater.radius * 2.4),
      );
      glow.addColorStop(0, rgbaFromTheme(theme, 'lava', 0.95));
      glow.addColorStop(0.35, rgbaFromTheme(theme, 'lava', 0.55 * pulse));
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = glow;
      const radius = Math.max(18, craterCenter.scale * island.crater.radius * 2.2);
      context.fillRect(craterCenter.x - radius, craterCenter.y - radius, radius * 2, radius * 2);
      context.beginPath();
      context.arc(craterCenter.x, craterCenter.y, Math.max(3, craterCenter.scale * island.crater.radius), 0, TAU);
      context.fillStyle = theme.lava || '#ff5a36';
      context.fill();
    }
  }
}

function drawRunway(context, camera, runway, theme, time, active) {
  const at = (along, lateral, height = 0.6) => ({
    x: runway.x + runway.forward.x * along + runway.right.x * lateral,
    y: runway.y + height,
    z: runway.z + runway.forward.z * along + runway.right.z * lateral,
  });
  const halfLength = runway.length / 2;
  const halfWidth = runway.width / 2;
  const corners = [
    at(-halfLength, -halfWidth),
    at(halfLength, -halfWidth),
    at(halfLength, halfWidth),
    at(-halfLength, halfWidth),
  ];
  const screen = projectMany(camera, corners);
  if (!screen) return;
  fillPolygon(context, screen, theme.runway, theme.runwayEdge, 2.2);

  for (let index = -4; index <= 4; index += 1) {
    if (index === 0) continue;
    const dash = projectMany(camera, [
      at(index * 17 - 6, -0.7, 0.9),
      at(index * 17 + 6, -0.7, 0.9),
      at(index * 17 + 6, 0.7, 0.9),
      at(index * 17 - 6, 0.7, 0.9),
    ]);
    if (dash) fillPolygon(context, dash, rgbaFromTheme(theme, 'runwayEdge', 0.82));
  }
  for (const end of [-1, 1]) {
    for (let stripe = -2; stripe <= 2; stripe += 1) {
      const stripeCenter = stripe * 3.4;
      const bars = projectMany(camera, [
        at(end * (halfLength - 7) - 3.5, stripeCenter - 0.7, 1),
        at(end * (halfLength - 7) + 3.5, stripeCenter - 0.7, 1),
        at(end * (halfLength - 7) + 3.5, stripeCenter + 0.7, 1),
        at(end * (halfLength - 7) - 3.5, stripeCenter + 0.7, 1),
      ]);
      if (bars) fillPolygon(context, bars, rgbaFromTheme(theme, 'runwayEdge', 0.9));
    }
  }

  const lightPositions = [];
  for (let along = -halfLength; along <= halfLength; along += 15) {
    lightPositions.push(at(along, -halfWidth - 1.4, 1.6));
    lightPositions.push(at(along, halfWidth + 1.4, 1.6));
  }
  for (const point of lightPositions) {
    const projected = projectPoint(camera, point);
    if (!projected) continue;
    const radius = Math.max(2, Math.min(6, projected.scale * 1.35));
    const pulse = active ? 0.72 + Math.sin(time * 4.8 + point.z * 0.1) * 0.22 : 0.58;
    context.save();
    context.shadowColor = theme.runwayLight;
    context.shadowBlur = active ? 18 : 10;
    context.fillStyle = rgbaFromTheme(theme, 'runwayLight', pulse);
    context.beginPath();
    context.arc(projected.x, projected.y, radius, 0, TAU);
    context.fill();
    context.restore();
  }

  if (active) {
    for (let step = 1; step <= 5; step += 1) {
      const beacon = projectPoint(camera, at(-halfLength - step * 28, 0, 5 + step * 1.3));
      if (!beacon) continue;
      const alpha = 0.35 + 0.42 * Math.max(0, Math.sin(time * 3.4 - step * 0.8));
      context.fillStyle = rgbaFromTheme(theme, 'runwayLight', alpha);
      context.beginPath();
      context.arc(beacon.x, beacon.y, Math.max(2, Math.min(5, beacon.scale * 1.4)), 0, TAU);
      context.fill();
    }
  }
}

function ringBasis(normal) {
  let horizontal = normalize(cross(normal, WORLD_UP));
  if (!Number.isFinite(horizontal.x) || Math.hypot(horizontal.x, horizontal.y, horizontal.z) < 0.05) {
    horizontal = { x: 1, y: 0, z: 0 };
  }
  const vertical = normalize(cross(horizontal, normal));
  return { horizontal, vertical };
}

function drawRing(context, camera, state, ring, theme, time, active, future) {
  const { horizontal, vertical } = ringBasis(ring.normal);
  const points = [];
  for (let index = 0; index < 36; index += 1) {
    const angle = (index / 36) * TAU;
    points.push({
      x: ring.center.x + horizontal.x * Math.cos(angle) * ring.radius + vertical.x * Math.sin(angle) * ring.radius,
      y: ring.center.y + horizontal.y * Math.cos(angle) * ring.radius + vertical.y * Math.sin(angle) * ring.radius,
      z: ring.center.z + horizontal.z * Math.cos(angle) * ring.radius + vertical.z * Math.sin(angle) * ring.radius,
    });
  }
  const screen = projectMany(camera, points);
  if (!screen) return;
  const center = projectPoint(camera, ring.center);
  if (!center) return;
  const averageScale = screen.reduce((sum, point) => sum + point.scale, 0) / screen.length;
  const color = active ? theme.hudWarm : theme.hud;
  const alpha = future ? 0.24 : active ? 0.98 : 0.58;
  const pulse = active ? 0.86 + Math.sin(time * 4.2 + ring.index) * 0.14 : 1;
  const lineWidth = Math.max(2.2, Math.min(13, averageScale * (active ? 3.2 : 2.2)));

  const ground = projectPoint(camera, { x: ring.center.x, y: 1, z: ring.center.z });
  if (ground && active) {
    const beam = context.createLinearGradient(ground.x, ground.y, center.x, center.y);
    beam.addColorStop(0, 'rgba(0,0,0,0)');
    beam.addColorStop(1, rgbaFromTheme(theme, 'hudWarm', 0.34));
    context.strokeStyle = beam;
    context.lineWidth = Math.max(2, lineWidth * 0.55);
    context.beginPath();
    context.moveTo(ground.x, ground.y);
    context.lineTo(center.x, center.y);
    context.stroke();
  }

  context.save();
  context.globalCompositeOperation = 'lighter';
  context.shadowColor = color;
  context.shadowBlur = future ? 8 : active ? 26 : 16;
  context.strokeStyle = rgbaFromTheme(theme, active ? 'hudWarm' : 'hud', alpha * pulse);
  context.lineWidth = lineWidth;
  polygonPath(context, screen);
  context.stroke();
  context.shadowBlur = 0;
  context.strokeStyle = rgbaFromTheme(theme, 'ink', future ? 0.18 : 0.72);
  context.lineWidth = Math.max(1, lineWidth * 0.28);
  polygonPath(context, screen);
  context.stroke();

  context.restore();

  const glowRadius = Math.max(14, Math.min(110, center.scale * ring.radius * 0.9));
  const glow = context.createRadialGradient(center.x, center.y, 0, center.x, center.y, glowRadius);
  glow.addColorStop(0, rgbaFromTheme(theme, active ? 'hudWarm' : 'hud', future ? 0.08 : active ? 0.34 : 0.16));
  glow.addColorStop(0.42, rgbaFromTheme(theme, active ? 'hudWarm' : 'hud', future ? 0.04 : active ? 0.13 : 0.07));
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = glow;
  context.fillRect(center.x - glowRadius, center.y - glowRadius, glowRadius * 2, glowRadius * 2);

  const distance = Math.hypot(
    state.aircraft.position.x - ring.center.x,
    state.aircraft.position.y - ring.center.y,
    state.aircraft.position.z - ring.center.z,
  );
  const labelPoint = projectPoint(camera, {
    x: ring.center.x + vertical.x * ring.radius * 1.3,
    y: ring.center.y + vertical.y * ring.radius * 1.3 + 8,
    z: ring.center.z + vertical.z * ring.radius * 1.3,
  });
  if (labelPoint && !future) {
    const label = active ? `GATE ${ring.index + 1}/${state.route.length}  ${Math.round(distance)}m` : `GATE ${ring.index + 1}`;
    context.font = `700 15px ${'"Bahnschrift", "Segoe UI", sans-serif'}`;
    const width = context.measureText(label).width + 18;
    context.fillStyle = rgbaFromTheme(theme, 'panel', 0.82);
    context.strokeStyle = rgbaFromTheme(theme, color === theme.hudWarm ? 'hudWarm' : 'hud', active ? 0.8 : 0.35);
    context.lineWidth = 1;
    context.beginPath();
    context.roundRect(labelPoint.x - width / 2, labelPoint.y - 28, width, 24, 7);
    context.fill();
    context.stroke();
    context.fillStyle = color;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(label, labelPoint.x, labelPoint.y - 15);
  }
}

function drawStormCell(context, camera, cell, theme, time, index) {
  const baseCenter = projectPoint(camera, { x: cell.x, y: 12, z: cell.z });
  const topCenter = projectPoint(camera, { x: cell.x, y: cell.height, z: cell.z });
  if (!baseCenter || !topCenter) return;
  const baseRadius = Math.max(14, cell.radius * baseCenter.scale);
  if (baseRadius > 260 || baseCenter.x < -220 || baseCenter.x > FIELD.width + 220) return;
  const topRadius = Math.max(8, cell.radius * topCenter.scale * 0.55);
  const gradient = context.createLinearGradient(0, topCenter.y, 0, baseCenter.y);
  gradient.addColorStop(0, 'rgba(8, 12, 28, 0.08)');
  gradient.addColorStop(0.35, 'rgba(6, 10, 24, 0.46)');
  gradient.addColorStop(1, 'rgba(3, 7, 16, 0.74)');
  context.fillStyle = gradient;
  context.beginPath();
  context.moveTo(baseCenter.x - baseRadius, baseCenter.y);
  context.lineTo(topCenter.x - topRadius, topCenter.y);
  context.lineTo(topCenter.x + topRadius, topCenter.y);
  context.lineTo(baseCenter.x + baseRadius, baseCenter.y);
  context.closePath();
  context.fill();
  if (theme.lightning) {
    const pulse = Math.max(0, Math.sin(time * 1.8 + index * 2.2));
    if (pulse > 0.55) {
      context.save();
      context.globalCompositeOperation = 'lighter';
      context.strokeStyle = `rgba(190, 205, 255, ${(pulse - 0.55) * 1.5})`;
      context.shadowColor = '#a8b8ff';
      context.shadowBlur = 18;
      context.lineWidth = 2.2;
      context.beginPath();
      let x = topCenter.x;
      let y = topCenter.y;
      context.moveTo(x, y);
      for (let step = 1; step <= 5; step += 1) {
        x += (step % 2 === 0 ? -1 : 1) * (baseRadius * 0.16);
        y += (baseCenter.y - topCenter.y) * 0.16;
        context.lineTo(x, y);
      }
      context.stroke();
      context.restore();
    }
  }
}

function drawWeather(context, state, theme, time) {
  const rain = theme.rain || 0;
  if (rain > 0) {
    const drops = Math.round(95 * rain);
    context.save();
    context.strokeStyle = `rgba(180, 218, 255, ${0.16 + rain * 0.16})`;
    context.lineWidth = 1;
    for (let index = 0; index < drops; index += 1) {
      const x = (index * 149.3 + time * 260 * (0.5 + rain)) % (FIELD.width + 120) - 60;
      const y = (index * 83.7 + time * 520) % (FIELD.height + 100) - 50;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x - 7 - rain * 5, y + 22 + rain * 16);
      context.stroke();
    }
    context.restore();
  }
  if (theme.lightning) {
    const pulse = Math.max(0, Math.sin(time * 1.35 + 0.7));
    if (pulse > 0.4) {
      const alpha = (pulse - 0.4) * 0.65;
      context.save();
      context.globalCompositeOperation = 'lighter';
      context.strokeStyle = `rgba(200, 214, 255, ${alpha})`;
      context.shadowColor = '#aab8ff';
      context.shadowBlur = 28;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(945, 38);
      context.lineTo(912, 138);
      context.lineTo(956, 174);
      context.lineTo(918, 268);
      context.lineTo(946, 330);
      context.stroke();
      context.restore();
      context.fillStyle = `rgba(170, 190, 255, ${alpha * 0.12})`;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }
  if (state.flash > 0) {
    context.fillStyle = `rgba(180, 240, 255, ${state.flash * 0.12})`;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
  }
  const fog = state.mission.weather.visibility;
  if (fog < 1) {
    const haze = context.createLinearGradient(0, 250, 0, FIELD.height);
    haze.addColorStop(0, 'rgba(30, 42, 62, 0)');
    haze.addColorStop(0.6, `rgba(30, 42, 62, ${(1 - fog) * 0.34})`);
    haze.addColorStop(1, 'rgba(10, 16, 30, 0.08)');
    context.fillStyle = haze;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
  }
}

export function drawScene(context, camera, state, theme, time) {
  const sunScreen = drawSky(context, camera, state, theme, time);
  drawSea(context, camera, state, theme, time, sunScreen);

  const islands = state.terrain.islands
    .map((island) => ({
      island,
      distance: Math.hypot(island.x - camera.position.x, island.z - camera.position.z),
    }))
    .sort((left, right) => right.distance - left.distance);
  for (const { island } of islands) drawIsland(context, camera, island, theme, time);

  if (state.terrain.runway) {
    drawRunway(context, camera, state.terrain.runway, theme, time, state.aircraft.ringsPassed >= state.route.length);
  }

  state.terrain.stormCells.forEach((cell, index) => drawStormCell(context, camera, cell, theme, time, index));

  const rings = state.route
    .filter((ring) => !ring.collected && ring.index >= state.aircraft.ringsPassed)
    .map((ring) => ({
      ring,
      distance: Math.hypot(ring.center.x - camera.position.x, ring.center.y - camera.position.y, ring.center.z - camera.position.z),
    }))
    .sort((left, right) => right.distance - left.distance);
  for (const { ring } of rings) {
    const offset = ring.index - state.aircraft.ringsPassed;
    if (offset > 2) continue;
    drawRing(context, camera, state, ring, theme, time, offset === 0, offset > 0);
  }

  drawWeather(context, state, theme, time);
}
