"use strict";

const canvas = document.getElementById("route-map");
const ctx = canvas.getContext("2d");
const mapInstruction = document.getElementById("map-instruction");
const mapWeather = document.getElementById("map-weather");
const stageNumber = document.getElementById("stage-number");
const relayLabel = document.getElementById("relay-label");
const packCount = document.getElementById("pack-count");
const packBar = document.getElementById("pack-bar");
const packMessage = document.getElementById("pack-message");
const relayButton = document.getElementById("continue");
const stormFindings = document.getElementById("storm-findings");
const emptyPack = document.getElementById("empty-pack");

const sceneTitles = ["camp-title", "pack-title", "ridge-title", "storm-title", "report-title"];
const gearNames = ["the old service path", "a receiver log", "a field photo", "a field note"];
const gearWeights = [2, 3, 2, 1];
const packed = [false, false, false, false];
const used = [false, false, false, false];
const originalUseLabels = [];
const usedLabels = ["Chart opened", "Signal recovered", "Photo logged", "Note logged"];
const capacity = 5;

const routeX = [82, 213, 294, 396];
const routeY = [276, 208, 139, 74];
const serviceTurnX = 345;
const serviceTurnY = 151;
const accent = "#ffad72";
const animationDuration = 950;
let stage = 1;
let load = 0;
let reachedRelay = false;
let markerX = routeX[0];
let markerY = routeY[0];
let startX = markerX;
let startY = markerY;
let targetX = markerX;
let targetY = markerY;
let animationStart = 0;
let animationRunning = false;
let movingThroughRidge = false;
let followingServicePath = false;
let snowProgress = 0;

function setVisible(element, visible) {
  if (visible) {
    element.classList.remove("hide");
  } else {
    element.classList.add("hide");
  }
}

function showStage(nextStage) {
  for (let i = 1; i <= 5; i++) {
    const scene = document.getElementById("stage-" + i);
    setVisible(scene, i === nextStage);
  }
  stage = nextStage;
  stageNumber.textContent = "0" + stage + " / 05";
  updateMap();
  drawMap();
  document.getElementById(sceneTitles[stage - 1]).focus();
}

function toggleGear(index) {
  const weight = gearWeights[index];
  if (packed[index]) {
    packed[index] = false;
    load = load - weight;
  } else if (load + weight > capacity) {
    packMessage.textContent = "That will not fit. Take something out first.";
    return;
  } else {
    packed[index] = true;
    load = load + weight;
  }
  packMessage.textContent = "";
  updatePack();
}

function updatePack() {
  packCount.textContent = load + " / " + capacity + " slots";
  packBar.style.width = load / capacity * 100 + "%";

  for (let i = 0; i < gearWeights.length; i++) {
    const button = document.getElementById("gear-" + i);
    const label = document.getElementById("gear-state-" + i);
    button.setAttribute("aria-pressed", packed[i]);
    if (packed[i]) {
      label.textContent = "Packed";
    } else {
      label.textContent = "Add";
    }
  }
}

function openPack() {
  showStage(2);
}

function leaveCamp() {
  showStage(3);
  moveMarker(1, false, false);
}

function enterStorm() {
  setVisible(emptyPack, load === 0);

  for (let i = 0; i < gearWeights.length; i++) {
    setVisible(document.getElementById("use-" + i), packed[i]);
  }

  snowProgress = 0;
  showStage(4);
  moveMarker(2, false, false);
}

function useGear(index) {
  if (!packed[index] || used[index]) {
    return;
  }

  used[index] = true;
  setVisible(stormFindings, true);
  setVisible(document.getElementById("clue-" + index), true);
  const button = document.getElementById("use-" + index);
  button.textContent = usedLabels[index];
  button.disabled = true;
  setVisible(relayButton, used[0] || used[1]);
  updateMap();
  drawMap();
}

function finishExpedition(continueClimb) {
  if (continueClimb && !used[0] && !used[1]) {
    return;
  }

  reachedRelay = continueClimb;
  const title = document.getElementById("report-title");
  const summary = document.getElementById("report-summary");
  const photo = document.getElementById("report-photo");
  const outcome = document.getElementById("report-outcome");

  if (reachedRelay) {
    title.textContent = "Relay 04 reached.";
    summary.textContent = "The team reached the station and added its last reading to the field log.";
    outcome.textContent = "Last station reading recovered";
    photo.src = "images/station.jpg";
    photo.alt = "A round building just below the edge of a snowy slope";
  } else {
    title.textContent = "Back together.";
    summary.textContent = "You called the turnaround at the pass. The whole team returned to camp with a record of where the route became uncertain.";
    outcome.textContent = "Team returned to base camp";
    photo.src = "images/base-camp.jpg";
    photo.alt = "The red tent back at base camp";
  }

  let evidence = "";
  for (let i = 0; i < used.length; i++) {
    if (used[i]) {
      if (evidence !== "") {
        evidence = evidence + ", ";
      }
      evidence = evidence + gearNames[i];
    }
  }
  if (evidence === "") {
    evidence = "Route and turnaround point";
  }
  document.getElementById("report-load").textContent = load + " / " + capacity + " slots";
  document.getElementById("report-evidence").textContent = evidence;
  showStage(5);

  if (reachedRelay) {
    moveMarker(3, false, used[0]);
  } else {
    moveMarker(0, true, false);
  }
}

function restart() {
  load = 0;
  reachedRelay = false;
  for (let i = 0; i < gearWeights.length; i++) {
    packed[i] = false;
    used[i] = false;
    setVisible(document.getElementById("clue-" + i), false);
    const button = document.getElementById("use-" + i);
    button.disabled = false;
    button.textContent = originalUseLabels[i];
  }
  setVisible(stormFindings, false);
  setVisible(relayButton, false);
  packMessage.textContent = "";
  markerX = routeX[0];
  markerY = routeY[0];
  startX = markerX;
  startY = markerY;
  targetX = markerX;
  targetY = markerY;
  movingThroughRidge = false;
  followingServicePath = false;
  snowProgress = 0;
  updatePack();
  showStage(1);
}

function updateMap() {
  const relayVisible = stage < 4 || used[0] || used[1];
  setVisible(relayLabel, relayVisible);
  mapWeather.textContent = "CLEAR";
  if (stage === 1) {
    mapInstruction.textContent = "Select the highlighted base camp to open your pack.";
  } else if (stage === 2) {
    mapInstruction.textContent = "Select North Ridge when your pack is ready.";
  } else if (stage === 3) {
    mapWeather.textContent = "CLOUD IN";
    mapInstruction.textContent = "Select Whiteout Pass to look for the relay.";
  } else if (stage === 4) {
    mapWeather.textContent = "WHITEOUT";
    if (used[0] || used[1]) {
      mapInstruction.textContent = "Relay 04 is marked again. Select it to continue, or return to camp.";
    } else {
      mapInstruction.textContent = "Relay 04 is obscured. Try your equipment or return to camp.";
    }
  } else {
    mapWeather.textContent = "LOG SAVED";
    mapInstruction.textContent = "The orange line records the route your team explored.";
  }
}

function drawContours(centerX, centerY, spreadX, spreadY) {
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(142, 179, 192, 0.18)";
  for (let ring = 1; ring <= 8; ring++) {
    ctx.beginPath();
    for (let point = 0; point <= 40; point++) {
      const angle = point / 40 * Math.PI * 2;
      const shape = 1 + Math.sin(angle * 3 + ring / 6) * 0.20;
      const x = centerX + Math.cos(angle) * spreadX * ring / 8 * shape;
      const y = centerY + Math.sin(angle) * spreadY * ring / 8 * shape;
      if (point === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  }
}

function drawLeg(x1, y1, x2, y2, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawPoint(x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawStorm() {
  const fogHeight = canvas.height * (0.55 + snowProgress * 0.3);
  ctx.fillStyle = "rgba(195, 218, 227, 0.46)";
  ctx.fillRect(0, 0, canvas.width, fogHeight);

  const windX = snowProgress * 140;
  const windY = snowProgress * 55;
  for (let i = 0; i < 52; i++) {
    // A snow line that passes the edge starts again on the opposite side.
    const x = (i * 67 + windX) % canvas.width;
    const y = (i * 41 + windY) % canvas.height;
    drawLeg(x, y, x + 16, y + 4, "rgba(234, 245, 248, 0.55)", 1);
  }
}

function nextPoint() {
  if (stage === 1) return 0;
  if (stage === 2) return 1;
  if (stage === 3) return 2;
  if (stage === 4 && (used[0] || used[1])) return 3;
  return -1;
}

function drawMap() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#203641";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let i = 40; i < canvas.width; i = i + 40) {
    drawLeg(i, 0, i, canvas.height, "#2c4754", 1);
  }
  for (let i = 35; i < canvas.height; i = i + 35) {
    drawLeg(0, i, canvas.width, i, "#2c4754", 1);
  }
  drawContours(136, 117, 156, 96);
  drawContours(383, 176, 131, 135);
  drawContours(42, 342, 143, 111);

  let activeLegs = 0;
  if (stage === 3) activeLegs = 1;
  if (stage >= 4) activeLegs = 2;
  if (stage === 5 && reachedRelay) activeLegs = 3;

  if (stage === 4) {
    drawStorm();
  }

  const relayVisible = !relayLabel.classList.contains("hide");
  for (let i = 0; i < 3; i++) {
    if (i < 2 || relayVisible) {
      let color = "#b4c8ce";
      if (i < activeLegs) {
        color = accent;
      }
      if (i === 2 && used[0]) {
        drawLeg(routeX[2], routeY[2], serviceTurnX, serviceTurnY, color, 3);
        drawLeg(serviceTurnX, serviceTurnY, routeX[3], routeY[3], color, 3);
      } else {
        drawLeg(routeX[i], routeY[i], routeX[i + 1], routeY[i + 1], color, 3);
      }
    }
  }

  const next = nextPoint();
  for (let i = 0; i < routeX.length; i++) {
    if (i === 3 && !relayVisible) {
      continue;
    }
    if (i === next || (stage === 4 && i === 0)) {
      drawPoint(routeX[i], routeY[i], 16, accent);
      drawPoint(routeX[i], routeY[i], 13, "#203641");
    }
    drawPoint(routeX[i], routeY[i], 7, "#203641");
    drawPoint(routeX[i], routeY[i], 4, "#e4edef");
  }

  drawPoint(markerX, markerY, 9, "#14222b");
  drawPoint(markerX, markerY, 6, accent);
}

function moveMarker(index, returnViaRidge, useServicePath) {
  startX = markerX;
  startY = markerY;
  targetX = routeX[index];
  targetY = routeY[index];
  movingThroughRidge = returnViaRidge;
  followingServicePath = useServicePath;
  animationStart = 0;
  if (!animationRunning) {
    animationRunning = true;
    requestAnimationFrame(animateMap);
  }
}

function animateMap(time) {
  if (animationStart === 0) {
    animationStart = time;
  }
  let progress = (time - animationStart) / animationDuration;
  if (progress > 1) {
    progress = 1;
  }
  let turnX = startX;
  let turnY = startY;
  if (movingThroughRidge) {
    turnX = routeX[1];
    turnY = routeY[1];
  } else if (followingServicePath) {
    turnX = serviceTurnX;
    turnY = serviceTurnY;
  }
  const hasTurn = movingThroughRidge || followingServicePath;
  if (hasTurn && progress < 0.5) {
    markerX = startX + (turnX - startX) * progress * 2;
    markerY = startY + (turnY - startY) * progress * 2;
  } else {
    let stretch = progress;
    if (hasTurn) {
      stretch = (progress - 0.5) * 2;
    }
    markerX = turnX + (targetX - turnX) * stretch;
    markerY = turnY + (targetY - turnY) * stretch;
  }

  if (stage === 4) {
    snowProgress = progress;
  }
  drawMap();
  if (progress < 1) {
    requestAnimationFrame(animateMap);
  } else {
    animationRunning = false;
  }
}

function clickedPoint(x, y, index) {
  const dx = x - routeX[index];
  const dy = y - routeY[index];
  return dx * dx + dy * dy <= 28 * 28;
}

canvas.addEventListener("click", function (event) {
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * canvas.width / rect.width;
  const y = (event.clientY - rect.top) * canvas.height / rect.height;

  if (stage === 1 && clickedPoint(x, y, 0)) {
    openPack();
  } else if (stage === 2 && clickedPoint(x, y, 1)) {
    leaveCamp();
  } else if (stage === 3 && clickedPoint(x, y, 2)) {
    enterStorm();
  } else if (stage === 4 && clickedPoint(x, y, 0)) {
    finishExpedition(false);
  } else if (stage === 4 && (used[0] || used[1]) && clickedPoint(x, y, 3)) {
    finishExpedition(true);
  }
});

for (let i = 0; i < gearWeights.length; i++) {
  document.getElementById("gear-" + i).addEventListener("click", function () {
    toggleGear(i);
  });
  const button = document.getElementById("use-" + i);
  originalUseLabels[i] = button.textContent;
  button.addEventListener("click", function () {
    useGear(i);
  });
}

document.getElementById("open-pack").addEventListener("click", openPack);
document.getElementById("leave-camp").addEventListener("click", leaveCamp);
document.getElementById("enter-storm").addEventListener("click", enterStorm);
document.getElementById("retreat").addEventListener("click", function () {
  finishExpedition(false);
});
relayButton.addEventListener("click", function () {
  finishExpedition(true);
});
document.getElementById("restart").addEventListener("click", restart);

drawMap();
