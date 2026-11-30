(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  // ── 閱讀進度與章節側欄 ───────────────────────────────────
  const readingProgress = $(".reading-progress");
  const sidebarLinks = $$(".sidebar nav a");
  let readingUpdateQueued = false;

  const updateReadingState = () => {
    if (readingProgress) {
      const availableHeight = document.documentElement.scrollHeight - window.innerHeight;
      const percentage = availableHeight > 0
        ? Math.min(100, Math.max(0, window.scrollY / availableHeight * 100))
        : 0;
      readingProgress.firstElementChild.style.width = `${percentage}%`;
      readingProgress.setAttribute("aria-valuenow", String(Math.round(percentage)));
    }

    if (sidebarLinks.length) {
      let currentLink = sidebarLinks[0];
      sidebarLinks.forEach((link) => {
        const target = $(link.hash);
        if (target && target.getBoundingClientRect().top < 180) currentLink = link;
      });
      sidebarLinks.forEach((link) => {
        const isCurrent = link === currentLink;
        link.classList.toggle("active", isCurrent);
        if (isCurrent) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    }

    readingUpdateQueued = false;
  };

  window.addEventListener("scroll", () => {
    if (readingUpdateQueued) return;
    readingUpdateQueued = true;
    window.requestAnimationFrame(updateReadingState);
  }, { passive: true });
  window.addEventListener("resize", updateReadingState);
  updateReadingState();

  // ── 水果資料整理：三步驟 ──────────────────────────────────
  const issueNames = {
    missing: "找到缺漏：F02 少了長寬比。",
    duplicate: "找到重複：兩筆 F04 的內容完全相同。",
    outlier: "找到異常：31 明顯偏離香蕉常見的 2.8～3.6。",
    label: "找到寫法不一致：紅色、紅、red 其實是同一類。",
    unit: "找到單位不一致：0.12 kg 應先換成 120 g 再比較。"
  };
  const foundIssues = new Set();
  const solvedDecisions = new Set();

  const updateIssueProgress = () => {
    $("#issue-count").textContent = foundIssues.size;
    $("#to-step-2").disabled = foundIssues.size !== 5;
    if (foundIssues.size === 5) {
      const feedback = $("#inspect-feedback");
      feedback.className = "lab-feedback good";
      feedback.textContent = "五種問題都找到了！下一步不是急著刪除，而是先判斷每種問題怎麼處理。";
    }
  };

  $$(".inspect-button").forEach((button) => {
    button.addEventListener("click", () => {
      const issue = button.dataset.issue;
      const feedback = $("#inspect-feedback");
      if (issue.startsWith("none")) {
        button.classList.remove("wrong");
        void button.offsetWidth;
        button.classList.add("wrong");
        feedback.className = "lab-feedback bad";
        feedback.textContent = "這筆看起來合理。不同水果、不同數值不代表資料有問題。";
        return;
      }

      if (!foundIssues.has(issue)) {
        foundIssues.add(issue);
        button.classList.add("found");
        button.textContent = "已找到 ✓";
        button.closest("tr").classList.add("found");
      }
      feedback.className = "lab-feedback good";
      feedback.textContent = issueNames[issue];
      updateIssueProgress();
    });
  });

  const decisions = {
    missing: {
      correct: "investigate",
      success: "正確。缺漏的原因可能不同，要先回查來源，再決定補值、保留缺漏標記或排除。",
      wrong: {
        zero: "填 0 會把「不知道」誤寫成真正的數值 0，可能製造錯誤規律。",
        delete: "全部刪除可能失去大量資料，也可能讓特定族群被排除。"
      }
    },
    duplicate: {
      correct: "verify",
      success: "正確。先確認兩筆真的是重複匯入，再只留一筆。",
      wrong: {
        keep: "若確定是重複登記，全部保留會讓這筆資料被算兩次。",
        both: "重複不等於兩筆都錯；通常驗證後保留一筆即可。"
      }
    },
    outlier: {
      correct: "check",
      success: "正確。異常值可能是輸入錯誤，也可能是真實少數案例；先查來源再決定。",
      wrong: {
        force: "直接改平均值會掩蓋問題，也可能把真實的特殊案例改壞。",
        trust: "31 與常見範圍差太多，至少要先確認是否把 3.1 少打了小數點。"
      }
    },
    label: {
      correct: "standardize",
      success: "正確。把紅色、紅、red 統一成「紅色」，才能避免被當成三種類別。",
      wrong: {
        three: "同義詞若被當成三類，電腦會誤以為它們代表不同顏色。",
        remove: "顏色可能是有用線索，不必因為寫法混亂就整欄刪掉。"
      }
    },
    unit: {
      correct: "grams",
      success: "正確。統一換成公克後，0.12 kg 會變成 120 g，數字才可以直接比較。",
      wrong: {
        numbers: "拿掉單位後，120 和 0.12 看起來差一千倍，意思會被誤解。",
        ignore: "電腦不會自動知道 kg 與 g 的換算關係，必須先統一。"
      }
    }
  };

  $$(".decision-card").forEach((card) => {
    const type = card.dataset.decision;
    $$("[data-choice]", card).forEach((button) => {
      button.addEventListener("click", () => {
        if (solvedDecisions.has(type)) return;
        const choice = button.dataset.choice;
        const feedback = $(".decision-feedback", card);
        $$("[data-choice]", card).forEach((item) => item.classList.remove("incorrect"));
        if (choice === decisions[type].correct) {
          solvedDecisions.add(type);
          button.classList.add("correct");
          card.classList.add("solved");
          feedback.textContent = decisions[type].success;
          $$("[data-choice]", card).forEach((item) => { item.disabled = true; });
          $("#handling-count").textContent = solvedDecisions.size;
          $("#to-step-3").disabled = solvedDecisions.size !== 5;
        } else {
          button.classList.add("incorrect");
          feedback.textContent = decisions[type].wrong[choice];
        }
      });
    });
  });

  const showLabStep = (step) => {
    $$(".lab-step").forEach((panel, index) => {
      const active = index === step - 1;
      panel.hidden = !active;
      panel.classList.toggle("active", active);
    });
    $$("[data-step-indicator]").forEach((indicator) => {
      const value = Number(indicator.dataset.stepIndicator);
      indicator.classList.toggle("active", value === step);
      indicator.classList.toggle("done", value < step);
    });
    $("#fruit-lab").scrollIntoView({ behavior: "smooth", block: "start" });
  };

  $("#to-step-2").addEventListener("click", () => showLabStep(2));
  $("#back-step-1").addEventListener("click", () => showLabStep(1));
  $("#to-step-3").addEventListener("click", () => showLabStep(3));

  $("#clean-data").addEventListener("click", () => {
    const result = $("#clean-result");
    result.classList.remove("locked");
    result.innerHTML = `
      <span class="dataset-label">整理後</span>
      <h4>線索一致、意思清楚</h4>
      <ul>
        <li><span>查來源</span> 缺漏有處理紀錄</li>
        <li><span>×1</span> 確認後只留一筆</li>
        <li><span>3.1</span> 回查並修正小數點</li>
        <li><span>紅色</span> 顏色名稱統一</li>
        <li><span>g</span> 重量全換成公克</li>
      </ul>`;
    $("#robot-message").innerHTML = `<span class="mini-robot" aria-hidden="true">🤖</span><p>太好了！我現在知道每個數字和文字代表什麼，可以安心開始學習。</p>`;
    $("#clean-data").textContent = "整理完成 ✓";
    $("#clean-data").disabled = true;
  });

  $("#reset-lab").addEventListener("click", () => {
    foundIssues.clear();
    solvedDecisions.clear();
    $$(".inspect-button").forEach((button) => {
      button.classList.remove("found", "wrong");
      button.textContent = "檢查";
      button.closest("tr").classList.remove("found");
    });
    $$(".decision-card").forEach((card) => {
      card.classList.remove("solved");
      $(".decision-feedback", card).textContent = "";
      $$("[data-choice]", card).forEach((button) => {
        button.disabled = false;
        button.classList.remove("correct", "incorrect");
      });
    });
    $("#issue-count").textContent = "0";
    $("#handling-count").textContent = "0";
    $("#to-step-2").disabled = true;
    $("#to-step-3").disabled = true;
    const feedback = $("#inspect-feedback");
    feedback.className = "lab-feedback neutral";
    feedback.textContent = "提示：先看空白、完全相同、明顯超出範圍、寫法不一致與單位不一致。";
    const result = $("#clean-result");
    result.classList.add("locked");
    result.innerHTML = `<span class="dataset-label">整理後</span><h4>等待套用處理方式</h4><ul><li><span>—</span> 尚未整理</li><li><span>—</span> 尚未整理</li><li><span>—</span> 尚未整理</li><li><span>—</span> 尚未整理</li><li><span>—</span> 尚未整理</li></ul>`;
    $("#robot-message").innerHTML = `<span class="mini-robot" aria-hidden="true">🤖</span><p>我還在等你把資料整理好。</p>`;
    $("#clean-data").textContent = "把這批資料整理好";
    $("#clean-data").disabled = false;
    showLabStep(1);
  });

  // ── 編碼與縮放 ────────────────────────────────────────────
  const renderEncoding = (view = "words") => {
    const demo = $("#encoding-demo");
    if (view === "words") {
      demo.innerHTML = `
        <div class="encoding-row"><strong>🍎 蘋果</strong><div class="binary-pills"><span class="on">顏色：紅色</span></div></div>
        <div class="encoding-row"><strong>🍌 香蕉</strong><div class="binary-pills"><span class="on">顏色：黃色</span></div></div>`;
    } else {
      demo.innerHTML = `
        <div class="encoding-row"><strong>🍎 蘋果</strong><div class="binary-pills"><span class="on">紅色＝1</span><span>黃色＝0</span></div></div>
        <div class="encoding-row"><strong>🍌 香蕉</strong><div class="binary-pills"><span>紅色＝0</span><span class="on">黃色＝1</span></div></div>`;
    }
  };

  const renderScale = (view = "raw") => {
    const demo = $("#scale-demo");
    const scaled = view === "scaled";
    demo.innerHTML = `
      <div class="scale-row"><span>長寬比</span><div class="scale-track"><div class="scale-fill" style="width:${scaled ? 72 : 2}%"></div></div><strong>${scaled ? "0.72" : "3.2"}</strong></div>
      <div class="scale-row"><span>重量</span><div class="scale-track"><div class="scale-fill" style="width:${scaled ? 66 : 88}%"></div></div><strong>${scaled ? "0.66" : "132 g"}</strong></div>
      <p>${scaled ? "縮放後兩個線索都落在 0～1 附近，數字大小不會單純因為單位而差很多。" : "原始數字中，重量看起來比長寬比大很多，但數字大不一定代表比較重要。"}</p>`;
  };

  $$("[data-encoding-view]").forEach((button) => button.addEventListener("click", () => {
    $$("[data-encoding-view]").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    renderEncoding(button.dataset.encodingView);
  }));
  $$("[data-scale-view]").forEach((button) => button.addEventListener("click", () => {
    $$("[data-scale-view]").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    renderScale(button.dataset.scaleView);
  }));
  renderEncoding();
  renderScale();

  // ── 資料切分 ──────────────────────────────────────────────
  const fruits = Array.from({ length: 20 }, (_, index) => index % 2 === 0 ? "🍎" : "🍌");
  const renderFruitPool = () => {
    $("#fruit-pool").innerHTML = fruits.map((fruit, index) => `<span class="fruit-token" title="水果資料 ${index + 1}">${fruit}</span>`).join("");
  };
  const resetBaskets = () => {
    $$(".basket").forEach((basket) => {
      $("strong", basket).textContent = "0";
      $(".basket-fruits", basket).innerHTML = "";
    });
  };
  $("#split-data").addEventListener("click", () => {
    const groups = [
      { selector: ".basket.train", items: fruits.slice(0, 14) },
      { selector: ".basket.validate", items: fruits.slice(14, 17) },
      { selector: ".basket.test", items: fruits.slice(17, 20) }
    ];
    $$(".fruit-token").forEach((token, index) => setTimeout(() => token.classList.add("moved"), index * 18));
    groups.forEach(({ selector, items }) => {
      const basket = $(selector);
      $("strong", basket).textContent = items.length;
      $(".basket-fruits", basket).innerHTML = items.map((fruit) => `<span>${fruit}</span>`).join("");
    });
    $("#split-data").textContent = "已分成 14 / 3 / 3 ✓";
    $("#split-data").disabled = true;
  });
  $("#reset-split").addEventListener("click", () => {
    renderFruitPool();
    resetBaskets();
    $("#split-data").textContent = "把 20 筆水果分成三籃";
    $("#split-data").disabled = false;
  });
  renderFruitPool();

  // ── 資料洩漏 ──────────────────────────────────────────────
  const clueButtons = $$("#leak-grid button");
  const selectedClues = new Set();
  const checkClues = $("#check-clues");
  const resetClues = $("#reset-clues");
  const clueFeedback = $("#leak-feedback");

  const updateClueCount = () => {
    checkClues.textContent = `確認我的選擇（${selectedClues.size}／3）`;
    checkClues.disabled = selectedClues.size !== 3;
  };

  const resetClueActivity = () => {
    selectedClues.clear();
    clueButtons.forEach((button) => {
      button.disabled = false;
      button.classList.remove("selected", "safe", "leak");
      button.setAttribute("aria-pressed", "false");
      $("small", button).textContent = "點一下選擇";
    });
    clueFeedback.className = "lab-feedback neutral";
    clueFeedback.textContent = "先選 3 張卡片。判斷時想一想：小機器人預測新水果的那一刻，這項資料已經存在嗎？";
    resetClues.hidden = true;
    updateClueCount();
  };

  clueButtons.forEach((button, index) => {
    button.addEventListener("click", () => {
      if (selectedClues.has(index)) {
        selectedClues.delete(index);
        button.classList.remove("selected");
        button.setAttribute("aria-pressed", "false");
      } else {
        if (selectedClues.size === 3) {
          clueFeedback.className = "lab-feedback neutral";
          clueFeedback.textContent = "一次只能選 3 張；先取消一張，再換成其他線索。";
          return;
        }
        selectedClues.add(index);
        button.classList.add("selected");
        button.setAttribute("aria-pressed", "true");
      }
      clueFeedback.className = "lab-feedback neutral";
      clueFeedback.textContent = selectedClues.size === 3 ? "已選好 3 張，按下「確認我的選擇」來揭曉。" : `還要再選 ${3 - selectedClues.size} 張線索。`;
      updateClueCount();
    });
  });

  checkClues.addEventListener("click", () => {
    const selectedButtons = clueButtons.filter((_, index) => selectedClues.has(index));
    const correct = selectedButtons.every((button) => button.dataset.leak === "safe");

    if (!correct) {
      const labelCard = clueButtons.find((button) => button.dataset.leak === "leak");
      labelCard.classList.remove("selected");
      labelCard.classList.add("leak");
      $("small", labelCard).textContent = "這是要預測的答案";
      clueFeedback.className = "lab-feedback bad";
      clueFeedback.textContent = "再想一次：水果名稱標籤是訓練時使用的正確答案；辨認新水果時，不能把它當成輸入線索。請取消標籤，改選另一張卡。";
      resetClues.hidden = false;
      return;
    }

    clueButtons.forEach((button) => {
      const safe = button.dataset.leak === "safe";
      button.classList.remove("selected");
      button.classList.add(safe ? "safe" : "leak");
      button.disabled = true;
      $("small", button).textContent = safe ? "判斷前可以取得" : "正確答案標籤，不是輸入線索";
    });
    checkClues.disabled = true;
    checkClues.textContent = "答對了 ✓";
    resetClues.hidden = false;
    clueFeedback.className = "lab-feedback good";
    clueFeedback.textContent = "答對了！長寬比、重量與顏色是「特徵」；水果名稱標籤是訓練時的正確答案，預測新水果時不能把答案當成輸入，否則就是資料洩漏。";
  });

  resetClues.addEventListener("click", resetClueActivity);
  resetClueActivity();

  // ── 產業案例切換 ──────────────────────────────────────────
  $$(".industry-tabs button").forEach((tab) => {
    tab.addEventListener("click", () => {
      $$(".industry-tabs button").forEach((item) => {
        const selected = item === tab;
        item.classList.toggle("active", selected);
        item.setAttribute("aria-selected", String(selected));
      });
      $$(".industry-panel").forEach((panel) => {
        const selected = panel.id === tab.getAttribute("aria-controls");
        panel.hidden = !selected;
        panel.classList.toggle("active", selected);
      });
    });
  });

  // ── 章末測驗：金融 2 題、醫療 2 題 ────────────────────────
  const quizData = [
    {
      industry: "🏦 金融情境",
      question: "申請人的月收入欄位空白，最合理的第一步是？",
      options: ["直接填 0 元", "先確認未填原因與資料來源", "把所有收入空白的人刪掉"],
      answer: 1,
      correct: "正確。空白可能代表未填、沒有固定收入或系統遺漏，先找原因才能選擇合理處理。",
      wrong: ["0 元是具體數值，不能拿來代表「不知道」。", "全部刪除可能讓資料產生偏差，也會損失資訊。"]
    },
    {
      industry: "🏦 金融情境",
      question: "要在核貸當下預測未來違約，哪個欄位最可能造成資料洩漏？",
      options: ["申請時的收入", "申請時的負債比", "違約後的催收次數"],
      answer: 2,
      correct: "正確。催收次數發生在違約之後，核貸時不可能知道，使用它等於偷看未來。",
      wrong: ["申請時已存在的收入可以作為線索。", "申請時已存在的負債比可以作為線索。"]
    },
    {
      industry: "🏥 醫療情境",
      question: "同一位病人在不同日期各有一筆就診紀錄，應該怎麼判斷？",
      options: ["看到同一病人就一律刪除重複", "先確認每一列是否代表一次就診", "只保留日期較早的一筆"],
      answer: 1,
      correct: "正確。若每列代表一次就診，不同日期就是不同事件，不能只看病人相同就刪除。",
      wrong: ["同一個人可以有多次合理就診，病人相同不代表紀錄重複。", "沒有釐清任務前，任意保留早期紀錄可能丟掉重要病程。"]
    },
    {
      industry: "🏥 醫療情境",
      question: "比較病人的年齡、血壓與檢驗數值時，為什麼有時需要特徵縮放？",
      options: ["讓所有病人的數值變一樣", "避免數字尺度大的欄位只因單位而主導距離", "縮放後就不需要處理缺漏"],
      answer: 1,
      correct: "正確。縮放能讓不同單位的數字處在可比較尺度，尤其適合依賴距離或梯度的方法。",
      wrong: ["縮放會改變尺度，不會把每個人的差異消除。", "縮放不能補上缺漏；缺漏仍要另外處理。"]
    }
  ];
  const completedQuestions = new Set();

  const renderQuiz = () => {
    $("#quiz-list").innerHTML = quizData.map((item, questionIndex) => `
      <article class="quiz-card" data-question="${questionIndex}">
        <div class="quiz-meta"><span class="quiz-industry">${item.industry}</span><span class="quiz-number">第 ${questionIndex + 1} 題</span></div>
        <h3>${item.question}</h3>
        <div class="quiz-options">${item.options.map((option, optionIndex) => `<button type="button" data-option="${optionIndex}">${String.fromCharCode(65 + optionIndex)}. ${option}</button>`).join("")}</div>
        <p class="quiz-explanation" aria-live="polite">請選一個答案。</p>
      </article>`).join("");
    completedQuestions.clear();
    updateQuizProgress();
    bindQuiz();
  };

  const updateQuizProgress = () => {
    const count = completedQuestions.size;
    $("#quiz-score").textContent = count;
    $("#quiz-progress-bar").style.width = `${count / quizData.length * 100}%`;
    $("#quiz-finish").hidden = count !== quizData.length;
  };

  const bindQuiz = () => {
    $$(".quiz-card").forEach((card) => {
      const questionIndex = Number(card.dataset.question);
      const item = quizData[questionIndex];
      $$("[data-option]", card).forEach((button) => {
        button.addEventListener("click", () => {
          if (completedQuestions.has(questionIndex)) return;
          const optionIndex = Number(button.dataset.option);
          $$("[data-option]", card).forEach((option) => option.classList.remove("wrong-answer"));
          const explanation = $(".quiz-explanation", card);
          if (optionIndex === item.answer) {
            completedQuestions.add(questionIndex);
            button.classList.add("correct-answer");
            card.classList.add("correct");
            explanation.textContent = item.correct;
            $$("[data-option]", card).forEach((option) => { option.disabled = true; });
            updateQuizProgress();
          } else {
            button.classList.add("wrong-answer");
            const wrongIndex = optionIndex < item.answer ? optionIndex : optionIndex - 1;
            explanation.textContent = item.wrong[wrongIndex];
          }
        });
      });
    });
  };

  $("#reset-quiz").addEventListener("click", () => {
    renderQuiz();
    $("#quiz").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  renderQuiz();
})();
