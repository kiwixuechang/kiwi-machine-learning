(() => {
  "use strict";
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const format = (value, digits = 2) => Number(value.toFixed(digits)).toLocaleString("zh-TW", { maximumFractionDigits: digits });
  const signed = (value) => `${value > 0 ? "＋" : value < 0 ? "−" : ""}${format(Math.abs(value))}`;
  const DATA = {
    apple: {
      name: "蘋果", emoji: "🍎", unit: "顆", prefix: "A", min: 120, max: 180, initial: 150,
      samples: [{ x: 120, y: 18 }, { x: 130, y: 17 }, { x: 140, y: 19 }, { x: 160, y: 21 }, { x: 170, y: 21 }, { x: 180, y: 24 }],
      // Separate, self-authored new specimens; never read by fit(). Keys are weights in g.
      newSpecimens: { 120: 18, 125: 16.5, 130: 19.5, 135: 18.5, 140: 18, 145: 21.5, 150: 23, 155: 19.5, 160: 22, 165: 20, 170: 23, 175: 22, 180: 25 }
    },
    banana: {
      name: "香蕉", emoji: "🍌", unit: "根", prefix: "B", min: 100, max: 160, initial: 130,
      samples: [{ x: 100, y: 10.5 }, { x: 110, y: 10.3 }, { x: 120, y: 11.6 }, { x: 140, y: 13.2 }, { x: 150, y: 13.5 }, { x: 160, y: 15.3 }],
      newSpecimens: { 100: 11, 105: 9.9, 110: 11.8, 115: 11.2, 120: 10.8, 125: 13, 130: 14.4, 135: 11.8, 140: 14, 145: 12.6, 150: 14.5, 155: 13.9, 160: 15.8 }
    }
  };
  const fit = (points) => {
    const meanX = points.reduce((sum, p) => sum + p.x, 0) / points.length;
    const meanY = points.reduce((sum, p) => sum + p.y, 0) / points.length;
    const numerator = points.reduce((sum, p) => sum + (p.x - meanX) * (p.y - meanY), 0);
    const denominator = points.reduce((sum, p) => sum + (p.x - meanX) ** 2, 0);
    const slope = numerator / denominator;
    return { slope, intercept: meanY - slope * meanX };
  };
  let state = {};
  const dataset = () => DATA[state.fruit];
  const estimate = (weight) => state.intercept + state.slope * weight;
  const squaredError = () => dataset().samples.reduce((sum, p) => sum + (p.y - estimate(p.x)) ** 2, 0);
  const formula = () => `${format(state.intercept)}＋${format(state.slope, 3)} × 重量`;

  const specimenId = (number) => `${dataset().prefix}${String(number).padStart(2, "0")}`;
  const specimenRange = () => `${specimenId(1)}～${specimenId(6)}`;
  const specimenTextMetrics = new Map();
  const measureSpecimenLabel = (name, size) => {
    const key = name + ":" + size;
    if (!specimenTextMetrics.has(key)) {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("class", "chart-svg");
      svg.style.cssText = "position:absolute;visibility:hidden;width:0;height:0;pointer-events:none";
      const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
      text.setAttribute("class", "specimen-label");
      text.style.fontSize = size + "px";
      text.textContent = name;
      svg.append(text); document.body.append(svg);
      const box = text.getBBox();
      specimenTextMetrics.set(key, {width:box.width, height:box.height, y:box.y});
      svg.remove();
    }
    return specimenTextMetrics.get(key);
  };
  const drawChart = (mode) => {
    const predictMode = mode === "prediction";
    const id = predictMode ? "prediction" : "training";
    const x = (weight) => 68 + weight / 200 * 540;
    const y = (price) => 342 - price / 45 * 302;
    const fontSize = innerWidth <= 700 ? 30 : 22;
    const obstacles = dataset().samples.map(p => ({ x: x(p.x), y: y(p.y) }));
    if (predictMode && state.prediction !== null) {
      obstacles.push({ x: x(state.weight), y: y(state.prediction) });
      if (state.revealed) obstacles.push({ x: x(state.weight), y: y(dataset().newSpecimens[state.weight]) });
    }
    const boxes = [];
    const overlaps = (a, b, gap = 5) => a.left < b.right + gap && a.right > b.left - gap && a.top < b.bottom + gap && a.bottom > b.top - gap;
    const label = (name, px, py, preferred, fresh = false) => {
      const metrics = measureSpecimenLabel(name, fontSize);
      const width = metrics.width + 10, height = metrics.height + 10;
      const offsets = [preferred, [0,-42], [0,48], [-30,-75], [32,80], [0,110], [-80,-110], [80,-110], [-95,100], [95,100], [0,-145], [-130,-55], [130,-55], [-130,55], [130,55]];
      const fallback = [85,140,195,250,305].flatMap(row => [120,200,280,360,440,520,565].map(column => [column-px,row-py]));
      fallback.sort((a,b) => Math.hypot(...a)-Math.hypot(...b));
      const choices = [...offsets,...fallback].map(([dx,dy], rank) => {
        const cx = Math.max(75 + width / 2, Math.min(606 - width / 2, px + dx));
        const baseline = Math.max(45 - metrics.y + 5, Math.min(337 - metrics.y - metrics.height - 5, py + dy));
        const box = { left: cx - width / 2, right: cx + width / 2, top: baseline + metrics.y - 5, bottom: baseline + metrics.y + metrics.height + 5 };
        const collisions = boxes.filter(other => overlaps(box, other)).length
          + obstacles.filter(point => overlaps(box, {left:point.x-12,right:point.x+12,top:point.y-12,bottom:point.y+12}, 3)).length;
        return { cx, baseline, box, score: collisions * 100000 + rank * 100 + Math.hypot(cx-px,baseline-py) };
      });
      const chosen = choices.sort((a,b) => a.score-b.score)[0];
      boxes.push(chosen.box);
      const endX = Math.max(chosen.box.left, Math.min(chosen.box.right, px));
      const endY = Math.max(chosen.box.top, Math.min(chosen.box.bottom, py));
      return `<g class="specimen-annotation${fresh ? " new-specimen-annotation" : ""}" aria-hidden="true"><line class="label-leader" x1="${px}" y1="${py}" x2="${endX}" y2="${endY}"/><text class="specimen-label" data-specimen-label="${name}" x="${chosen.cx}" y="${chosen.baseline}" text-anchor="middle" style="font-size:${fontSize}px">${name}</text></g>`;
    };
    const offsets = [[-20,-36],[0,48],[0,-80],[0,-28],[0,55],[14,-64]];
    const labels = [];
    const points = dataset().samples.map((p, i) => {
      const name = specimenId(i + 1);
      const selected = !predictMode && state.selected === i;
      labels.push(label(name, x(p.x), y(p.y), offsets[i]));
      const point = `<circle class="data-point${selected ? " selected-point" : ""}" data-specimen="${name}" cx="${x(p.x)}" cy="${y(p.y)}" r="9"><title>${name}，${dataset().name} ${p.x} g，實際 ${format(p.y)} 元</title></circle>`;
      if (predictMode) return point;
      return `<g role="button" tabindex="0" data-point="${i}" aria-label="${name}，重量 ${p.x} 公克，實際售價 ${format(p.y)} 元"><line class="gap-line" x1="${x(p.x)}" y1="${y(p.y)}" x2="${x(p.x)}" y2="${y(estimate(p.x))}"/>${point}<circle class="point-hit" cx="${x(p.x)}" cy="${y(p.y)}" r="24"/></g>`;
    }).join("");
    const axes = [0, 50, 100, 150, 200].map(v => `<line class="gridline" x1="${x(v)}" y1="40" x2="${x(v)}" y2="342"/><text x="${x(v)}" y="378" text-anchor="middle">${v}</text>`).join("")
      + [0, 10, 20, 30, 40].map(v => `<line class="gridline" x1="68" y1="${y(v)}" x2="608" y2="${y(v)}"/><text x="53" y="${y(v)+8}" text-anchor="end">${v}</text>`).join("");
    let fresh = "";
    if (predictMode && state.prediction !== null) {
      const px = x(state.weight), py = y(state.prediction), name = specimenId(7);
      fresh = `<line class="gridline" x1="${px}" y1="342" x2="${px}" y2="${py}"/><circle class="new-prediction" data-specimen="${name}" cx="${px}" cy="${py}" r="12"><title>${name} 新${dataset().name}，預測 ${format(state.prediction)} 元</title></circle>`;
      labels.push(label(name, px, py, [0,110], true));
      if (state.revealed) {
        const actual = dataset().newSpecimens[state.weight];
        const same = Math.abs(actual - state.prediction) < 1e-8;
        fresh += `<line class="new-gap" x1="${px}" y1="${py}" x2="${px}" y2="${y(actual)}"/><circle class="new-actual" data-specimen="${name}" cx="${px}" cy="${y(actual)}" r="${same ? 7 : 12}"><title>${name} 新${dataset().name}，實際 ${format(actual)} 元</title></circle>`;
      }
    }
    const svg = `<svg class="chart-svg" viewBox="0 0 640 400" role="group" aria-labelledby="${id}-title ${id}-desc"><title id="${id}-title">${dataset().name}重量與售價散布圖</title><desc id="${id}-desc">橫軸重量 0 到 200 公克，縱軸售價 0 到 45 元。六個綠色點分別標示 ${specimenRange()}，是已知售價的${dataset().name}訓練資料。橘線是${state.fitted ? "模型找到的" : "你正在調整的"}預測線。${predictMode ? `藍點是新${dataset().name} ${specimenId(7)} 的預測；揭曉後，紅點是同一筆 ${specimenId(7)} 的實際售價。` : "可點選資料點查看紀錄。"}</desc><defs><clipPath id="${id}-clip"><rect x="65" y="36" width="547" height="310"/></clipPath></defs>${axes}<path class="axis" d="M68 40V342H608" fill="none"/><g clip-path="url(#${id}-clip)"><line class="trend-line" x1="${x(0)}" y1="${y(estimate(0))}" x2="${x(200)}" y2="${y(estimate(200))}"/>${points}${fresh}</g><g class="specimen-label-layer">${labels.join("")}</g></svg>`;
    $(`#${id}-chart`).innerHTML = svg;
  };

  const updateLine = () => {
    $("#slope-value").value = state.slope.toFixed(3);
    $("#intercept-value").value = format(state.intercept);
    $("#live-formula").textContent = `預測售價＝${formula()}`;
    $("#error-metric").textContent = `目前平方誤差總和：${format(squaredError())} 元²（只計算這 6 筆訓練資料）。`;
    $("#to-predict").disabled = !state.fitted;
    drawChart("training");
  };
  const clearPrediction = () => {
    state.prediction = null;
    state.revealed = false;
    $("#reveal").disabled = true;
    $("#reveal").textContent = "揭曉實際售價";
    $("#predicted-price").textContent = "—";
    $("#substitution").textContent = "先設定重量，再請模型估價。";
    $("#actual-price").textContent = "尚未揭曉";
    $("#actual-note").textContent = "按「揭曉實際售價」後才顯示。";
    $("#residual-value").textContent = "—";
    $("#residual-note").textContent = "揭曉後，比較模型高估或低估多少。";
    $("#prediction-feedback").className = "lab-feedback neutral";
    $("#prediction-feedback").textContent = `小機器人只會看到新${dataset().name}（${specimenId(7)}）的重量，還不知道實際售價。`;
    drawChart("prediction");
  };
  const showStep = (step, moveFocus = false) => {
    state.step = step;
    $$(".lab-step").forEach((panel, i) => { panel.hidden = i + 1 !== step; });
    $$("[data-step]").forEach((item, i) => {
      item.classList.toggle("active", i + 1 === step);
      item.classList.toggle("done", i + 1 < step);
      if (i + 1 === step) item.setAttribute("aria-current", "step");
      else item.removeAttribute("aria-current");
    });
    if (moveFocus) {
      const title = $(`#step${step}-title`);
      title.setAttribute("tabindex", "-1");
      title.focus({ preventScroll: true });
      $(".stepper").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
    }
  };
  const selectTrainingPoint = (index, keyboard = false) => {
    state.selected = index;
    const p = dataset().samples[index];
    $("#point-feedback").textContent = `${specimenId(index + 1)}：重量 ${p.x} g，實際售價 ${format(p.y)} 元；這條線預測 ${format(estimate(p.x))} 元。`;
    drawChart("training");
    if (keyboard) $(`[data-point="${index}"]`).focus({ preventScroll: true });
  };
  const resetLab = (fruit = state.fruit || "apple", announce = false) => {
    state = { fruit, step: 1, slope: 0.04, intercept: 8, fitted: false, selected: -1, weight: DATA[fruit].initial, prediction: null, revealed: false };
    const data = dataset();
    $$("[data-fruit]").forEach(button => {
      const active = button.dataset.fruit === fruit;
      button.classList.toggle("active", active); button.setAttribute("aria-pressed", String(active));
    });
    $("#switch-note").textContent = fruit === "apple" ? "先用蘋果走一遍；完成後再換香蕉。切換水果會重新開始這個實驗。" : "現在用香蕉的獨立資料重新學習；不會沿用蘋果的預測線。";
    $("#step1-title").textContent = `這 6 ${data.unit}${data.name}（${specimenRange()}），已經知道售價`;
    $("#step3-title").textContent = `換一${data.unit}新${data.name}（${specimenId(7)}），猜猜它的售價`;
    $("#step1-description").textContent = `每張卡代表一${data.unit}${data.name}。點選一張卡，看看它的重量與答案。`;
    $("#step2-description").textContent = `每個點是一${data.unit}${data.name}。讓橘線靠近整批資料，不必穿過每個點。`;
    $("#step3-description").textContent = `新${data.name}（${specimenId(7)}）沒有參與訓練。先只給模型重量，預測後才能揭曉實際售價。`;
    $("#step1-name").textContent = `看${data.name}資料`;
    $("#step3-name").textContent = `預測新${data.name}`;
    $("#to-chart").textContent = `把${data.name}放到圖上 →`;
    $("#back-cards").textContent = `← 回看${data.name}卡`;
    $("#to-predict").textContent = `下一步：預測新${data.name} →`;
    $("#training-legend").textContent = `已知售價的${data.name}（${specimenRange()}）`;
    $("#prediction-training-legend").textContent = `訓練資料（${specimenRange()}）`;
    $("#prediction-new-legend").textContent = `預測新${data.name}（${specimenId(7)}）`;
    $("#prediction-actual-legend").textContent = `${specimenId(7)} 揭曉後的實際售價`;
    $("#weight-label").textContent = `新${data.name}（${specimenId(7)}）的重量`;
    $("#weight-description").textContent = `可在訓練資料的重量範圍內選擇；相同重量，也可能是另一${data.unit}售價不同的${data.name}。`;
    $("#least-squares-description").innerHTML = `這個實驗使用<strong>最小平方法</strong>：把每${data.unit}${data.name}「實際售價－預測售價」的差距平方，再加總，找出讓總和最小的斜率與截距。`;
    $("#fruit-cards").innerHTML = data.samples.map((p, i) => `<button type="button" class="fruit-data-card" data-card="${i}" aria-pressed="false" aria-label="${specimenId(i + 1)}，${data.name}重量 ${p.x} 公克，實際售價 ${format(p.y)} 元"><span class="fruit-id">${data.prefix}${String(i + 1).padStart(2, "0")}</span><span class="fruit-icon" aria-hidden="true">${data.emoji}</span><strong>${p.x} g</strong><span class="fruit-price">實際 ${format(p.y)} 元</span></button>`).join("");
    $("#card-feedback").textContent = "重量是線索，實際售價是答案；兩者一起提供給模型學習。";
    $("#slope").value = state.slope; $("#intercept").value = state.intercept;
    $("#new-weight").min = data.min; $("#new-weight").max = data.max; $("#new-weight").value = state.weight;
    $("#weight-value").value = state.weight;
    $("#weight-min").textContent = `${data.min} g`; $("#weight-max").textContent = `${data.max} g`;
    $("#new-fruit-emoji").textContent = data.emoji;
    $("#fit-feedback").className = "lab-feedback neutral";
    $("#fit-feedback").textContent = "先動動滑桿，看看線怎麼改變；準備好後，按「讓模型找一條預測線」。";
    $("#fit-line").textContent = "讓模型找一條預測線";
    $("#point-feedback").textContent = `點圖上的${data.name}資料點，也能查看它的紀錄。`;
    updateLine(); clearPrediction(); showStep(1, announce);
  };

  $$(".task-card[data-task]").forEach(button => button.addEventListener("click", () => {
    $$(".task-card[data-task]").forEach(item => item.setAttribute("aria-pressed", String(item === button)));
    const classification = button.dataset.task === "classify";
    $("#task-feedback-box").dataset.task = button.dataset.task;
    const title = document.createElement("strong");
    title.className = "task-feedback-title";
    title.textContent = classification ? "分類任務" : "迴歸任務";
    const description = document.createElement("span");
    description.className = "task-feedback-copy";
    description.textContent = classification
      ? "答案是「蘋果」或「香蕉」這樣的類別。前兩章的水果名稱是正確答案標籤。"
      : "答案是「多少元」這個數值。這一次重量是輸入特徵，售價是要預測的目標。";
    $("#task-feedback").replaceChildren(title, description);
  }));
  $$("[data-fruit]").forEach(button => button.addEventListener("click", () => {
    if (button.dataset.fruit !== state.fruit) resetLab(button.dataset.fruit);
  }));
  $("#fruit-cards").addEventListener("click", event => {
    const button = event.target.closest("[data-card]"); if (!button) return;
    const p = dataset().samples[Number(button.dataset.card)];
    $$("[data-card]").forEach(item => { item.classList.toggle("selected", item === button); item.setAttribute("aria-pressed", String(item === button)); });
    $("#card-feedback").textContent = `${button.querySelector(".fruit-id").textContent}：這${dataset().unit}${dataset().name}重 ${p.x} g，實際售價 ${format(p.y)} 元。圖上會放在「橫軸 ${p.x}、縱軸 ${format(p.y)}」的位置。`;
  });
  $("#to-chart").addEventListener("click", () => showStep(2, true));
  $("#back-cards").addEventListener("click", () => showStep(1, true));
  ["#slope", "#intercept"].forEach(selector => $(selector).addEventListener("input", () => {
    state.slope = Number($("#slope").value); state.intercept = Number($("#intercept").value);
    state.fitted = false; clearPrediction(); updateLine();
    if (state.selected >= 0) selectTrainingPoint(state.selected);
    $("#fit-feedback").className = "lab-feedback neutral";
    $("#fit-feedback").textContent = "這是你調整的線。按「讓模型找一條預測線」，再用模型學到的線替新水果估價。";
    $("#fit-line").textContent = "讓模型找一條預測線";
  }));
  $("#fit-line").addEventListener("click", () => {
    const before = squaredError();
    const learned = fit(dataset().samples);
    state.slope = learned.slope; state.intercept = learned.intercept; state.fitted = true;
    $("#slope").value = state.slope; $("#intercept").value = state.intercept;
    clearPrediction(); updateLine();
    if (state.selected >= 0) selectTrainingPoint(state.selected);
    $("#fit-feedback").className = "lab-feedback good";
    $("#fit-feedback").textContent = `訓練完成！模型從這 6 筆${dataset().name}資料學到：預測售價＝${formula()}。每增加 1 g，預測售價增加 ${format(state.slope, 3)} 元。它抓整體趨勢，不必穿過每個點。`;
    $("#error-metric").textContent = `調整前平方誤差總和 ${format(before)} 元² → 模型 ${format(squaredError())} 元²。只使用這 6 筆訓練資料計算；尚未看新${dataset().name}的實際售價。`;
    $("#fit-line").textContent = "再讓模型找一次";
  });
  $("#training-chart").addEventListener("click", event => { const point = event.target.closest("[data-point]"); if (point) selectTrainingPoint(Number(point.dataset.point)); });
  $("#training-chart").addEventListener("keydown", event => {
    const point = event.target.closest("[data-point]");
    if (point && ["Enter", " "].includes(event.key)) { event.preventDefault(); selectTrainingPoint(Number(point.dataset.point), true); }
  });
  $("#to-predict").addEventListener("click", () => { if (state.fitted) { drawChart("prediction"); showStep(3, true); } });
  $("#back-line").addEventListener("click", () => showStep(2, true));
  $("#new-weight").addEventListener("input", () => { state.weight = Number($("#new-weight").value); $("#weight-value").value = state.weight; clearPrediction(); });
  $("#predict").addEventListener("click", () => {
    if (!state.fitted) return;
    clearPrediction(); state.prediction = estimate(state.weight);
    $("#predicted-price").textContent = `${format(state.prediction)} 元`;
    $("#substitution").textContent = `${format(state.intercept)}＋${format(state.slope, 3)} × ${state.weight}＝${format(state.prediction)}`;
    $("#reveal").disabled = false;
    $("#prediction-feedback").textContent = `模型根據新${dataset().name}（${specimenId(7)}）的重量 ${state.weight} g，估計售價為 ${format(state.prediction)} 元。接著揭曉實際售價，看看差多少！`;
    drawChart("prediction");
  });
  $("#reveal").addEventListener("click", () => {
    if (state.prediction === null) return;
    state.revealed = true;
    const actual = dataset().newSpecimens[state.weight];
    let residual = actual - state.prediction;
    if (Math.abs(residual) < 1e-8) residual = 0;
    const explanation = residual > 0 ? `模型低估了 ${format(residual)} 元。` : residual < 0 ? `模型高估了 ${format(-residual)} 元。` : "這一筆剛好猜中，殘差是 0。";
    $("#actual-price").textContent = `${format(actual)} 元`;
    $("#actual-note").textContent = `這是自編新${dataset().name} ${specimenId(7)} 的實際售價，未參與訓練。`;
    $("#residual-value").textContent = `${signed(residual)} 元`;
    $("#residual-note").textContent = `${format(actual)}－${format(state.prediction)}＝${signed(residual)}。${explanation}`;
    $("#prediction-feedback").className = "lab-feedback good";
    $("#prediction-feedback").textContent = `${explanation}圖上 ${specimenId(7)} 的藍點是預測值，紅點是同一筆新${dataset().name}的實際售價；兩點之間的垂直差距就是殘差。再調整重量，試試其他${dataset().name}估價情境！`;
    $("#reveal").disabled = true; $("#reveal").textContent = "實際售價已揭曉";
    drawChart("prediction");
  });
  $("#reset-lab").addEventListener("click", () => resetLab(state.fruit, true));

  const residualCases = {
    under: { actual: 23, delta: 3, explain: "實際售價比預測高 3 元，所以模型低估；殘差是正數。" },
    over: { actual: 17, delta: -3, explain: "實際售價比預測低 3 元，所以模型高估；殘差是負數。" },
    exact: { actual: 20, delta: 0, explain: "這一筆實際售價與預測相同，殘差是 0。但不代表模型對每顆水果都會猜中。" }
  };
  const renderResidual = (key) => {
    const entry = residualCases[key];
    $$("[data-residual]").forEach(button => { const active = button.dataset.residual === key; button.classList.toggle("active", active); button.setAttribute("aria-pressed", String(active)); });
    $("#residual-demo-formula").textContent = `${entry.actual}－20＝${signed(entry.delta)} 元`;
    $("#residual-demo-explain").textContent = entry.explain;
    const actualY = 155 - entry.delta * 22;
    $("#residual-diagram").innerHTML = `<svg viewBox="0 0 380 280" role="img" aria-label="預測 20 元，實際 ${entry.actual} 元，殘差 ${signed(entry.delta)} 元"><rect x="1" y="1" width="378" height="278" rx="20" fill="#f5f8ff"/><line x1="30" y1="155" x2="350" y2="155" stroke="#d48714" stroke-width="5"/><text x="30" y="130" fill="#77510e" font-size="21">預測線：20 元</text><line x1="188" y1="155" x2="188" y2="${actualY}" stroke="#d45249" stroke-width="4" stroke-dasharray="6 5"/><circle cx="188" cy="155" r="12" fill="#2e67b7" stroke="white" stroke-width="3"/><circle cx="188" cy="${actualY}" r="${entry.delta === 0 ? 7 : 12}" fill="#d45249" stroke="white" stroke-width="3"/><text x="210" y="${actualY + (entry.delta === 0 ? 35 : 8)}" fill="#a13d35" font-size="21">實際 ${entry.actual} 元</text><text x="30" y="255" fill="#415b74" font-size="19">殘差＝實際－預測</text></svg>`;
  };
  $$("[data-residual]").forEach(button => button.addEventListener("click", () => renderResidual(button.dataset.residual)));

  const industryTabs = $$(".industry-tabs [role=tab]");
  const selectIndustry = (target) => {
    industryTabs.forEach(button => { const active = target === button; button.classList.toggle("active", active); button.setAttribute("aria-selected", String(active)); button.tabIndex = active ? 0 : -1; $(`#${button.getAttribute("aria-controls")}`).hidden = !active; });
  };
  industryTabs.forEach((button, index) => {
    button.addEventListener("click", () => selectIndustry(button));
    button.addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? industryTabs.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + industryTabs.length) % industryTabs.length;
      selectIndustry(industryTabs[next]); industryTabs[next].focus();
    });
  });

  const quizzes = [
    { industry: "🏦 金融情境", question: "要預測客戶「下月消費多少元」，屬於哪一種任務？", options: ["分類：回答消費者屬於哪一類", "迴歸：預測消費金額這個數值", "分群：只把相似客戶分成幾群"], answer: 1, explanations: ["分類回答類別，例如「會／不會消費」。本題要回答多少元，目標是數值。", "正確！消費金額是數值，所以是迴歸任務，和從水果重量預測售價一樣。", "分群用來找相似群體，本題的目標是直接預測消費金額。"] },
    { industry: "🏦 金融情境", question: "示範模型：預測下月消費＝500＋0.2 × 本月消費。本月消費 2,000 元，預測下月多少元？", options: ["900 元", "400 元", "2,500 元"], answer: 0, explanations: ["正確！先算 0.2 × 2,000＝400，再加截距 500，得到 900 元。這是模型估計，不是保證。", "400 元只算了斜率乘輸入，還要加上截距 500 元。", "不能直接把本月消費加 500；要先乘斜率 0.2，再加截距。"] },
    { industry: "🏥 醫療情境", question: "模型預測住院 6 天，實際住院 8 天。殘差＝實際－預測，答案是多少？", options: ["−2 天，模型高估", "＋14 天，把兩者相加", "＋2 天，模型低估"], answer: 2, explanations: ["殘差要用實際減預測：8－6＝＋2。模型少估了 2 天，是低估。", "殘差看的是差距，不是總和。應算 8－6，不是 8＋6。", "正確！8－6＝＋2 天。實際比預測多，所以模型低估了住院天數。"] },
    { industry: "🏥 醫療情境", question: "模型預測某位病人住院 6 天，下列哪個解讀最適當？", options: ["病人一定住院 6 天，模型已經知道答案", "6 天是模型估計，實際住院天數仍可能不同", "只要模型用過資料學習，就不可能有殘差"], answer: 1, explanations: ["模型是在估計未來結果；「預測 6 天」不等於已確認實際住院 6 天。", "正確！就像水果估價，預測值和實際值可能不同。這個估計也不能直接當作出院決定。", "學過資料也可能猜錯。缺少的線索、資料波動等，都可能讓預測與實際有差距。"] }
  ];
  const complete = new Set();
  const updateQuiz = () => {
    $("#quiz-score").textContent = complete.size;
    $("#quiz-progress-bar").style.width = `${complete.size / quizzes.length * 100}%`;
    $(".quiz-progress").setAttribute("aria-valuenow", complete.size);
    $("#quiz-finish").hidden = complete.size !== quizzes.length;
  };
  const renderQuiz = () => {
    complete.clear();
    $("#quiz-list").innerHTML = quizzes.map((quiz, index) => `<article class="quiz-card" data-question="${index}" aria-labelledby="question-${index}"><div class="quiz-meta"><span class="quiz-industry">${quiz.industry}</span><span class="quiz-number">第 ${index + 1} 題</span></div><h3 id="question-${index}">${quiz.question}</h3><div class="quiz-options" role="group" aria-labelledby="question-${index}">${quiz.options.map((option, optionIndex) => `<button type="button" data-option="${optionIndex}">${String.fromCharCode(65 + optionIndex)}. ${option}</button>`).join("")}</div><p class="quiz-explanation" aria-live="polite">請選一個答案。</p></article>`).join("");
    updateQuiz();
  };
  $("#quiz-list").addEventListener("click", event => {
    const button = event.target.closest("[data-option]"); if (!button) return;
    const card = button.closest("[data-question]");
    const index = Number(card.dataset.question), choice = Number(button.dataset.option);
    if (complete.has(index)) return;
    $$("[data-option]", card).forEach(item => item.classList.remove("wrong-answer"));
    $(".quiz-explanation", card).textContent = quizzes[index].explanations[choice];
    if (choice === quizzes[index].answer) {
      complete.add(index); card.classList.add("correct"); button.classList.add("correct-answer");
      $$("[data-option]", card).forEach(item => { item.disabled = true; }); updateQuiz();
    } else button.classList.add("wrong-answer");
  });
  $("#reset-quiz").addEventListener("click", () => { renderQuiz(); $("#quiz").scrollIntoView({ block: "start", behavior: "smooth" }); });

  const updateReading = () => {
    const available = document.documentElement.scrollHeight - innerHeight;
    const progress = available > 0 ? Math.min(100, Math.max(0, scrollY / available * 100)) : 0;
    $(".reading-progress>span").style.width = `${progress}%`;
    $(".reading-progress").setAttribute("aria-valuenow", Math.round(progress));
    const sections = $$("main>section");
    const active = [...sections].reverse().find(section => section.getBoundingClientRect().top < 180) || sections[0];
    $$(".sidebar nav a").forEach(link => { const current = link.hash === `#${active.id}`; link.classList.toggle("active", current); if (current) link.setAttribute("aria-current", "location"); else link.removeAttribute("aria-current"); });
  };
  let readingTick = false;
  addEventListener("scroll", () => { if (!readingTick) { readingTick = true; requestAnimationFrame(() => { updateReading(); readingTick = false; }); } }, { passive: true });
  addEventListener("resize", () => { updateReading(); drawChart("training"); drawChart("prediction"); });
  addEventListener("load", updateReading);
  resetLab("apple"); renderResidual("under"); renderQuiz(); updateReading();
})();
