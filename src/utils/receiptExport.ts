import { AppSettings, WeeklyRollup, WeeklyVerdict } from '../types';
import { formatShortDate, getWeekdayLabel } from './dates';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  let line = '';
  let currentY = y;
  let lineCount = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      lineCount++;
      if (lineCount >= maxLines) {
        ctx.fillText(`${line}...`, x, currentY);
        return currentY + lineHeight;
      }
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

/**
 * Generates a Stitch monochrome Weekly Receipt PNG (1080x1440) and triggers download.
 */
export function exportWeeklyReceiptPng(
  rollup: WeeklyRollup,
  settings: AppSettings,
  verdict: WeeklyVerdict | null
): void {
  const W = 1080;
  const H = 1440;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1. Stitch Obsidian Canvas
  ctx.fillStyle = '#0B0B0D';
  ctx.fillRect(0, 0, W, H);

  // 2. Main Elevated Squircle Card
  const pad = 48;
  drawRoundedRect(ctx, pad, pad, W - pad * 2, H - pad * 2, 40);
  ctx.fillStyle = '#141417';
  ctx.fill();
  ctx.strokeStyle = '#222228';
  ctx.lineWidth = 2;
  ctx.stroke();

  const innerX = pad + 48;
  const innerW = W - (pad + 48) * 2;

  // 3. Header
  ctx.fillStyle = '#8A8A93';
  ctx.font = '600 19px "Inter", sans-serif';
  ctx.fillText('LOCK IN // WEEKLY RECEIPT', innerX, 128);

  ctx.fillStyle = '#F2F2F4';
  ctx.font = '600 36px "Inter", sans-serif';
  ctx.fillText(
    `${formatShortDate(rollup.weekStart)} — ${formatShortDate(rollup.weekEnd)}`,
    innerX,
    180
  );

  // Rings Closed Pill (Top Right)
  const pillText = `${rollup.totalRingsClosed}/21 RINGS`;
  ctx.font = '600 20px "Inter", sans-serif';
  const pillW = ctx.measureText(pillText).width + 40;
  drawRoundedRect(ctx, W - pad - 48 - pillW, 136, pillW, 48, 24);
  ctx.fillStyle = '#1C1C21';
  ctx.fill();
  ctx.strokeStyle = '#222228';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#F4F4F5';
  ctx.fillText(pillText, W - pad - 48 - pillW + 20, 167);

  // Hairline Divider
  ctx.strokeStyle = '#222228';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(innerX, 218);
  ctx.lineTo(innerX + innerW, 218);
  ctx.stroke();

  // 4. Hero Section: 3 Monochrome Activity Rings (Left) + 7-Day Streak Grid (Right)
  const ringCx = innerX + 150;
  const ringCy = 395;
  const rings = [
    { label: 'DEV', pct: rollup.avgDevPercent, r: 122, color: '#F4F4F5' },
    { label: 'DIET', pct: rollup.avgDietPercent, r: 92, color: '#A1A1AA' },
    { label: 'WORKOUT', pct: rollup.avgWorkoutPercent, r: 62, color: '#52525B' },
  ];

  for (const ring of rings) {
    ctx.beginPath();
    ctx.arc(ringCx, ringCy, ring.r, 0, Math.PI * 2);
    ctx.strokeStyle = '#1F1F23';
    ctx.lineWidth = 22;
    ctx.stroke();

    const sweep = Math.max(0.02, Math.min(1, ring.pct / 100)) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(ringCx, ringCy, ring.r, -Math.PI / 2, -Math.PI / 2 + sweep);
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#F2F2F4';
  ctx.font = '600 32px "Inter", sans-serif';
  ctx.fillText(`${rollup.perfectDays}/7`, ringCx, ringCy + 6);
  ctx.fillStyle = '#8A8A93';
  ctx.font = '500 13px "Inter", sans-serif';
  ctx.fillText('PERFECT', ringCx, ringCy + 28);
  ctx.textAlign = 'left';

  // Right of Rings: 7-Day Streak Grid
  const gridX = innerX + 345;
  const gridW = innerW - 345;
  drawRoundedRect(ctx, gridX, 258, gridW, 274, 24);
  ctx.fillStyle = '#1C1C21';
  ctx.fill();
  ctx.strokeStyle = '#222228';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#8A8A93';
  ctx.font = '500 15px "Inter", sans-serif';
  ctx.fillText('7-DAY STREAK GRID', gridX + 28, 298);

  const cellGap = 14;
  const cellW = (gridW - 56 - cellGap * 6) / 7;
  const cellY = 330;

  rollup.days.forEach(({ date, scores }, idx) => {
    const cx = gridX + 28 + idx * (cellW + cellGap);
    const dayLbl = getWeekdayLabel(date).slice(0, 3).toUpperCase();

    ctx.fillStyle = '#8A8A93';
    ctx.font = '500 14px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(dayLbl, cx + cellW / 2, cellY);

    const sqY = cellY + 18;
    const sqH = 74;
    drawRoundedRect(ctx, cx, sqY, cellW, sqH, 12);
    const closed = scores.closedCount;
    ctx.fillStyle =
      closed === 3
        ? '#F4F4F5'
        : closed === 2
        ? '#A1A1AA'
        : closed === 1
        ? '#52525B'
        : '#1F1F23';
    ctx.fill();

    ctx.fillStyle = closed >= 2 ? '#0B0B0D' : '#B0B0B8';
    ctx.font = '600 19px "Inter", sans-serif';
    ctx.fillText(`${closed}/3`, cx + cellW / 2, sqY + 45);

    const dotY = sqY + sqH + 22;
    const dotColors = [
      scores.dev.closed ? '#F4F4F5' : '#26262C',
      scores.diet.closed ? '#A1A1AA' : '#26262C',
      scores.workout.closed ? '#52525B' : '#26262C',
    ];
    dotColors.forEach((col, dIdx) => {
      ctx.beginPath();
      ctx.arc(cx + cellW / 2 + (dIdx - 1) * 14, dotY, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
    });
  });
  ctx.textAlign = 'left';

  // Ring Averages Legend Line
  ctx.font = '500 16px "Inter", sans-serif';
  ctx.fillStyle = '#F4F4F5';
  ctx.fillText(`DEV ${rollup.avgDevPercent}%`, gridX + 28, 500);
  ctx.fillStyle = '#A1A1AA';
  ctx.fillText(`DIET ${rollup.avgDietPercent}%`, gridX + 185, 500);
  ctx.fillStyle = '#8A8A93';
  ctx.fillText(`WORKOUT ${rollup.avgWorkoutPercent}%`, gridX + 345, 500);

  // 5. 6-Stat Metrics Grid (2x3)
  const devHours = (rollup.totalDevMinutes / 60).toFixed(1);
  const deltaStr =
    rollup.weightDeltaKg === null
      ? '--'
      : `${rollup.weightDeltaKg > 0 ? '+' : ''}${rollup.weightDeltaKg.toFixed(2)} kg`;

  const statCards = [
    {
      label: 'WEEKLY KG DELTA',
      value: deltaStr,
      sub:
        rollup.avgWeightKg !== null
          ? `7d avg ${rollup.avgWeightKg.toFixed(1)} kg`
          : 'No weigh-ins logged',
      accent: '#F4F4F5',
    },
    {
      label: 'DEV OUTPUT',
      value: `${devHours} hrs`,
      sub: `${rollup.devTopics.length} topics completed`,
      accent: '#F4F4F5',
    },
    {
      label: 'CUT NUTRITION',
      value: rollup.avgCalories !== null ? `${rollup.avgCalories} kcal` : '--',
      sub: `Avg protein ${rollup.avgProtein ?? '--'}g / ${settings.proteinTargetGrams}g`,
      accent: '#A1A1AA',
    },
    {
      label: 'WORKOUT SPLIT',
      value: `${rollup.gymDaysClosed}/${rollup.gymDaysScheduled} gym`,
      sub: `${rollup.totalExercisesCompleted}/${rollup.totalExercisesScheduled} lifts done`,
      accent: '#B0B0B8',
    },
    {
      label: 'DAILY STEPS',
      value: rollup.avgSteps.toLocaleString(),
      sub: `Target ${settings.stepsTarget.toLocaleString()} / day`,
      accent: '#F2F2F4',
    },
    {
      label: 'SLEEP & WATER',
      value: `${rollup.avgSleepHours !== null ? `${rollup.avgSleepHours.toFixed(1)}h` : '--'} / ${
        rollup.avgWaterLiters !== null ? `${rollup.avgWaterLiters.toFixed(1)}L` : '--'
      }`,
      sub: 'Daily recovery avg',
      accent: '#B0B0B8',
    },
  ];

  const cardGap = 20;
  const cardW = (innerW - cardGap * 2) / 3;
  const cardH = 148;
  const gridStartY = 568;

  statCards.forEach((st, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = innerX + col * (cardW + cardGap);
    const y = gridStartY + row * (cardH + cardGap);

    drawRoundedRect(ctx, x, y, cardW, cardH, 20);
    ctx.fillStyle = '#1C1C21';
    ctx.fill();
    ctx.strokeStyle = '#222228';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#8A8A93';
    ctx.font = '500 14px "Inter", sans-serif';
    ctx.fillText(st.label, x + 24, y + 38);

    ctx.fillStyle = st.accent;
    ctx.font = '600 32px "Inter", sans-serif';
    ctx.fillText(st.value, x + 24, y + 90);

    ctx.fillStyle = '#8A8A93';
    ctx.font = '400 16px "Inter", sans-serif';
    ctx.fillText(st.sub, x + 24, y + 124);
  });

  // 6. AI Verdict Block
  const verdictY = gridStartY + cardH * 2 + cardGap + 28;
  const verdictH = H - pad - 48 - verdictY - 52;
  drawRoundedRect(ctx, innerX, verdictY, innerW, verdictH, 22);
  ctx.fillStyle = '#1C1C21';
  ctx.fill();
  ctx.strokeStyle = '#222228';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const headline = verdict
    ? verdict.headline
    : `WEEKLY AUDIT // ${rollup.totalRingsClosed}/21 RINGS`;
  const summaryText = verdict
    ? verdict.performanceSummary
    : `Closed ${rollup.totalRingsClosed}/21 rings (${rollup.perfectDays}/7 perfect days), logged ${devHours}h of Dev across ${rollup.devTopics.length} topics, averaged ${rollup.avgCalories ?? '--'} kcal and ${rollup.avgSteps.toLocaleString()} steps/day.`;
  const adviceText = verdict
    ? verdict.cutAdvice
    : 'Generate an AI Weekly Review inside LOCK IN to print custom cut advice.';

  ctx.fillStyle = '#F2F2F4';
  ctx.font = '600 18px "Inter", sans-serif';
  ctx.fillText(headline, innerX + 30, verdictY + 46);

  ctx.fillStyle = '#B0B0B8';
  ctx.font = '400 21px "Inter", sans-serif';
  const afterSummaryY = wrapText(
    ctx,
    summaryText,
    innerX + 30,
    verdictY + 88,
    innerW - 60,
    32,
    4
  );

  ctx.fillStyle = '#8A8A93';
  ctx.font = '500 14px "Inter", sans-serif';
  ctx.fillText('CUT ADVICE', innerX + 30, afterSummaryY + 24);

  ctx.fillStyle = '#F2F2F4';
  ctx.font = '400 20px "Inter", sans-serif';
  wrapText(ctx, adviceText, innerX + 30, afterSummaryY + 56, innerW - 60, 30, 3);

  // 7. Footer Stamp
  ctx.fillStyle = '#8A8A93';
  ctx.font = '500 15px "Inter", sans-serif';
  ctx.fillText('LOCK IN // DAILY DISCIPLINE', innerX, H - pad - 24);
  ctx.textAlign = 'right';
  ctx.fillText(`GENERATED ${new Date().toISOString().slice(0, 10)}`, innerX + innerW, H - pad - 24);
  ctx.textAlign = 'left';

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.download = `lock-in-weekly-receipt-${rollup.weekStart}.png`;
  link.href = dataUrl;
  link.click();
}
