'use strict';
const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));

// A single page, with reading position reflected in the course outline.
const progress = $('.reading-progress');
let queued = false;
function updateReading(){
  const available = document.documentElement.scrollHeight - innerHeight;
  const percentage = available > 0 ? Math.min(100,Math.max(0,scrollY / available * 100)) : 0;
  progress.firstElementChild.style.width = percentage + '%';
  progress.setAttribute('aria-valuenow',String(Math.round(percentage)));
  const links = $$('.sidebar nav a');
  let current = links[0];
  for(const link of links){if($(link.hash).getBoundingClientRect().top < 180) current = link;}
  links.forEach(link => {link.classList.toggle('active', link === current);if(link === current) link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');});
  queued = false;
}
addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(updateReading);}}, {passive:true});
addEventListener('resize',updateReading);

const families = {
 ai:{tag:'最大的範圍',title:'讓電腦執行需要智慧的任務',description:'辨認影像、理解語言、安排路線，都可以是 AI 的任務。達成任務的方法，可能是人寫好的規則，也可能是從資料中學習。',example:'想像一把大傘：機器學習和深度學習，都在 AI 這把傘裡。'},
 ml:{tag:'AI 裡的一部分',title:'不逐條寫答案，而是從資料學規律',description:'例如給模型許多有名稱的水果範例，讓它從資料學出判斷方式。機器學習還包括沒有標籤時找群組，以及透過行動回饋學習等不同設定。',example:'學習方法由人設計，資料由人準備；學出的規律是否有用，還要拿沒看過的資料來檢查。'},
 dl:{tag:'機器學習裡的一類',title:'用多層神經網路學習表示與規律',description:'從影像、文字或聲音中找線索時，可以用多層神經網路，一層層轉換資料，學出有助於任務的表示方式。這類方法稱為深度學習。',example:'「深度」指的是網路具有多層結構，不表示它一定比其他模型適合每個問題。'}
};
$$('[data-family]').forEach(button => button.addEventListener('click',()=>{
 const family = families[button.dataset.family];
 $$('[data-family]').forEach(item=>{item.classList.toggle('selected',item===button);item.setAttribute('aria-pressed',String(item===button));});
 $('#family-tag').textContent=family.tag;$('#family-title').textContent=family.title;$('#family-description').textContent=family.description;$('#family-example').textContent=family.example;
}));

const cases = {
 finance:{title:'這位申請人，未來會不會違約？',features:'收入、負債比、過去還款紀錄。',label:'歷史客戶後來「違約」或「未違約」。',model:'從歷史線索與違約結果之間，學出的關聯。',bottom:'換成新申請人時，模型先看到特徵，輸出違約預測；真正是否違約，要之後才知道。',emoji:'▥'},
 medical:{title:'這位病患，目前是否罹患某種疾病？',features:'年齡、症狀、作出預測前已取得的檢驗數值。',label:'歷史病例經確認的「罹病」或「未罹病」結果。',model:'從過去病患的線索與確診結果之間，學出的關聯。',bottom:'模型可以輸出疾病風險或分類預測。預測與真正的確診結果不同，實際醫療判斷還需要專業評估。',emoji:'✚'}
};
function selectCase(button){
 const data=cases[button.dataset.case];
 $$('[data-case]').forEach(tab=>{tab.setAttribute('aria-selected',String(tab===button));tab.tabIndex=tab===button?0:-1;});
 $('#case-panel').setAttribute('aria-labelledby',button.id);
 for(const field of ['title','features','label','model','bottom','emoji']) $('#case-'+field).textContent=data[field];
}
$$('[data-case]').forEach((button,index)=>{
 button.addEventListener('click',()=>selectCase(button));
 button.addEventListener('keydown',event=>{const tabs=$$('[data-case]');let next;if(event.key==='ArrowRight'||event.key==='ArrowLeft') next=tabs[(index+1)%tabs.length];if(event.key==='Home') next=tabs[0];if(event.key==='End') next=tabs.at(-1);if(next){event.preventDefault();selectCase(next);next.focus();}});
});

const fruitData = {apple:[1.0,1.1,1.2],banana:[2.8,3.2,3.6]};
let learnedModel = null;
const average = values => values.reduce((sum,value)=>sum+value,0)/values.length;
function syncFruit(){
 const ratio=Number($('#fruit-ratio').value);
 $('#ratio-value').value=ratio.toFixed(1);
 $('#unknown-fruit').setAttribute('rx',String(25*ratio));
 if(learnedModel){$('#prediction-result').textContent='新水果準備好了！按下「請模型判斷」，看看模型會猜蘋果還是香蕉。';$('#prediction-result').classList.remove('predicted');}
}
$('#fruit-ratio').addEventListener('input',syncFruit);
$('#train-model').addEventListener('click',()=>{
 learnedModel={apple:average(fruitData.apple),banana:average(fruitData.banana)};
 $('#training-status').textContent='訓練完成！模型從這 6 個範例中，學到蘋果的平均長寬比是 1.1，香蕉的平均長寬比是 3.2。接下來，到第 2 步設定一個新水果的長寬比，再按「請模型判斷」，看看模型會猜它是蘋果還是香蕉！';
 $('#training-status').classList.add('trained');
 $('#train-model').textContent='已完成訓練 ✓';$('#train-model').disabled=true;
 $('#predict-fruit').disabled=false;
 $('#prediction-result').textContent='新水果準備好了！按下「請模型判斷」，看看模型會猜蘋果還是香蕉。';
});
$('#predict-fruit').addEventListener('click',()=>{
 if(!learnedModel)return;
 const ratio=Number($('#fruit-ratio').value),appleDistance=Math.abs(ratio-learnedModel.apple),bananaDistance=Math.abs(ratio-learnedModel.banana);
 let result;
 if(Math.abs(appleDistance-bananaDistance)<1e-8) result='兩邊距離相同，這個簡化模型無法區分。';
 else {const isApple=appleDistance<bananaDistance;const fruit=isApple?'蘋果':'香蕉';const mean=isApple?learnedModel.apple:learnedModel.banana;result=`模型猜：這是${fruit}！${isApple?'🍎':'🍌'}\n\n因為新水果的長寬比是 ${ratio.toFixed(1)}，比較接近${fruit}的平均長寬比 ${mean.toFixed(1)}，所以模型把它判斷為${fruit}。\n\n試著拖動滑桿，改變水果的形狀，再請模型猜一次！`;}
 $('#prediction-result').textContent=result;$('#prediction-result').classList.add('predicted');
});
$('#reset-lab').addEventListener('click',()=>{
 learnedModel=null;$('#fruit-ratio').value='1.5';syncFruit();
 $('#train-model').textContent='讓模型從這 6 個範例開始學習';$('#train-model').disabled=false;$('#predict-fruit').disabled=true;
 $('#training-status').textContent='範例準備好了！按下上方按鈕，讓模型開始學習。';$('#training-status').classList.remove('trained');
 $('#prediction-result').textContent='請先完成第 1 步的訓練，模型才能開始猜水果。';$('#prediction-result').classList.remove('predicted');
});

const scenarioFeedback={
 supervised:'再看一次：這裡沒有「正確顧客類型」標籤。要先探索相似群組，會想到非監督式學習。',
 unsupervised:'答對了！沒有預先標好的顧客類型，只想從行為中找群組，這是非監督式學習的典型情境。',
 reinforcement:'再看一次：這裡沒有代理人的行動與獎勵回饋。依既有資料找相似群組，會想到非監督式學習。'
};
$$('[data-scenario]').forEach(button=>{button.setAttribute('aria-pressed','false');button.addEventListener('click',()=>{
 $$('[data-scenario]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
 $('#scenario-feedback').textContent=scenarioFeedback[button.dataset.scenario];
});});

const questions=[
 {domain:'金融情境',concept:'辨認學習方式',question:'銀行把過去客戶的資料和「後來有沒有違約」一起交給模型，想預測新申請人的風險。它正在怎麼學？',options:['監督式學習','非監督式學習','強化學習','沒有使用資料'],answer:0,explanation:'線索就在「後來有沒有違約」：歷史資料有已知結果，模型從特徵與標籤的配對中學習，這是監督式學習。',others:'非監督式不以目標標籤作為學習答案；強化學習需要行動與獎勵回饋；題目已明確使用歷史資料。'},
 {domain:'醫療情境',concept:'分清線索與答案',question:'我們要預測病患「是否罹病」。在這個任務裡，哪一項是用來學習的答案，也就是標籤？',options:['病患年齡','血壓數值','經確認的是否罹病結果','過去的檢驗次數'],answer:2,explanation:'先問「這次到底要預測什麼？」目標是是否罹病，所以歷史病例經確認的罹病結果，就是標籤。',others:'年齡、血壓和過去的檢驗次數，在作出預測前若已取得，可以作為輸入特徵；它們不是這個任務要預測的答案。'},
 {domain:'金融情境',concept:'找群組與找答案',question:'沒有現成的顧客類型答案，銀行只想依交易習慣，把相似的顧客放在一起。哪種學習最符合這個設定？',options:['監督式學習','非監督式學習','強化學習','只要用深度學習就一定最適合'],answer:1,explanation:'「沒有類型答案」加上「找相似群組」，指向非監督式學習。之後人可以再解讀各群的特色。',others:'沒有目標標籤，不能直接當成一般監督式分類；沒有行動與獎勵，不是強化學習；深度學習也不保證適合每個問題。'},
 {domain:'醫療情境',concept:'釐清 AI 家族',question:'研究團隊用多層神經網路，從醫療影像中學習辨認病灶。關於這類深度學習方法，哪一句正確？',options:['深度學習是機器學習的一類','機器學習不屬於 AI','深度學習包含了所有 AI','只要人寫了規則，就叫深度學習'],answer:0,explanation:'包含關係是：深度學習屬於機器學習，機器學習屬於 AI。多層神經網路是深度學習的核心特徵。',others:'B、C 把包含關係弄反了；D 的人工規則與深度學習不是同一件事。'}
];
let answers = new Map();
function updateQuizSummary(){
 $('#quiz-score').textContent=`${answers.size} / ${questions.length}`;
 const end=$('#quiz-end');end.hidden=answers.size!==questions.length;
 if(!end.hidden){const correct=Array.from(answers).filter(([index,answer])=>questions[index].answer===answer).length;end.textContent=`完成了！你答對 ${correct} / ${questions.length} 題。${correct===4?'你已經掌握本章的核心線索。':'回頭看看解析，把這次的錯誤變成下一次的判斷線索。'}`;}
 updateReading();
}
function renderQuiz(){
 const container=$('#quiz-container');container.replaceChildren();
 questions.forEach((question,index)=>{
  const card=document.createElement('article');card.className='quiz-card';card.setAttribute('aria-labelledby',`question-${index}`);
  const meta=document.createElement('div');meta.className='question-meta';meta.innerHTML=`<span>Q${index+1}</span><span>${question.domain}</span><span>· ${question.concept}</span>`;
  const title=document.createElement('h3');title.id=`question-${index}`;title.textContent=question.question;
  const group=document.createElement('div');group.className='quiz-options';group.setAttribute('role','group');group.setAttribute('aria-labelledby',title.id);
  const feedback=document.createElement('div');feedback.className='quiz-feedback';feedback.id=`feedback-${index}`;feedback.hidden=true;feedback.setAttribute('role','status');
  question.options.forEach((option,optionIndex)=>{
   const button=document.createElement('button');button.type='button';button.innerHTML=`<span class="option-letter">${String.fromCharCode(65+optionIndex)}</span><span>${option}</span>`;
   button.addEventListener('click',()=>{
    if(answers.has(index))return;answers.set(index,optionIndex);
    const correct=optionIndex===question.answer;
    Array.from(group.children).forEach((item,i)=>{item.disabled=true;if(i===question.answer){item.classList.add('correct');item.setAttribute('aria-label',`${String.fromCharCode(65+i)} ${question.options[i]}，正確答案`);}if(i===optionIndex&&!correct){item.classList.add('incorrect');item.setAttribute('aria-label',`${String.fromCharCode(65+i)} ${question.options[i]}，你選擇的答案，不正確`);}});
    feedback.hidden=false;feedback.classList.toggle('wrong',!correct);
    const strong=document.createElement('strong');strong.textContent=correct?'答對了！看看你的判斷線索。':`再想一想：正確答案是 ${String.fromCharCode(65+question.answer)}。`;
    const body=document.createElement('span');body.textContent=question.explanation;
    const others=document.createElement('span');others.className='why-other';others.textContent='其他選項為什麼不適合？'+question.others;
    feedback.replaceChildren(strong,body,others);updateQuizSummary();
   });group.append(button);
  });card.append(meta,title,group,feedback);container.append(card);
 });updateQuizSummary();
}
$('#reset-quiz').addEventListener('click',()=>{answers.clear();renderQuiz();$('#quiz-container button').focus({preventScroll:true});});
renderQuiz();syncFruit();updateReading();
