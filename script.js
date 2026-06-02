const STORAGE_KEY = 'wordFlashcardsDeck';
const defaultData = [
  {
    word: 'inspire',
    translation: '激勵、啟發',
    type: 'verb',
    example: 'Good teachers inspire students to explore new ideas.',
    root: 'in- (into) +spire (breathe) => inspire',
  },
  {
    word: 'curious',
    translation: '好奇的',
    type: 'adjective',
    example: 'She felt curious about the new museum exhibit.',
    root: 'curi- (care) + -ous => curious',
  },
];

const state = {
  deck: [],
  index: 0,
};

const elements = {
  navStudy: document.getElementById('nav-study'),
  navManage: document.getElementById('nav-manage'),
  studyPage: document.getElementById('study-page'),
  managePage: document.getElementById('manage-page'),
  card: document.getElementById('word-card'),
  wordText: document.getElementById('word-text'),
  translationText: document.getElementById('word-translation'),
  typeText: document.getElementById('word-type'),
  exampleText: document.getElementById('word-example'),
  rootText: document.getElementById('word-root'),
  prevBtn: document.getElementById('prev-btn'),
  nextBtn: document.getElementById('next-btn'),
  wordForm: document.getElementById('word-form'),
  inputWord: document.getElementById('input-word'),
  inputTranslation: document.getElementById('input-translation'),
  inputType: document.getElementById('input-type'),
  inputExample: document.getElementById('input-example'),
  inputRoot: document.getElementById('input-root'),
  autoFillBtn: document.getElementById('auto-fill-btn'),
  statusText: document.getElementById('auto-fill-status'),
  wordList: document.getElementById('word-list'),
};

function loadDeck() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      state.deck = JSON.parse(saved);
    } catch (error) {
      state.deck = defaultData;
    }
  } else {
    state.deck = defaultData;
  }
}

function saveDeck() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.deck));
}

function renderStudyCard() {
  if (!state.deck.length) {
    elements.wordText.textContent = '沒有單字';
    elements.translationText.textContent = '-';
    elements.typeText.textContent = '-';
    elements.exampleText.textContent = '-';
    elements.rootText.textContent = '-';
    return;
  }

  const current = state.deck[state.index];
  elements.wordText.textContent = current.word;
  elements.translationText.textContent = current.translation || '無';
  elements.typeText.textContent = current.type || '無';
  elements.exampleText.textContent = current.example || '無';
  elements.rootText.textContent = current.root || '無';
}

function renderWordList() {
  elements.wordList.innerHTML = '';
  if (!state.deck.length) {
    elements.wordList.innerHTML = '<p>尚未新增任何單字。</p>';
    return;
  }

  state.deck.forEach((item, index) => {
    const row = document.createElement('div');
    row.className = 'word-item';

    const details = document.createElement('div');
    details.className = 'word-details';
    details.innerHTML = `
      <p><strong>${item.word}</strong> · <span>${item.translation || '無翻譯'}</span></p>
      <p>詞性：<span>${item.type || '無'}</span></p>
      <p>例句：<span>${item.example || '無'}</span></p>
      <p>字根：<span>${item.root || '無'}</span></p>
    `;

    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'remove-btn';
    removeButton.textContent = '刪除';
    removeButton.addEventListener('click', () => removeWord(index));

    row.append(details, removeButton);
    elements.wordList.appendChild(row);
  });
}

function updateStudyIndex(direction) {
  if (!state.deck.length) return;
  state.index = (state.index + direction + state.deck.length) % state.deck.length;
  elements.card.classList.remove('is-flipped');
  renderStudyCard();
}

function switchPage(page) {
  const studyActive = page === 'study';
  elements.studyPage.classList.toggle('active-page', studyActive);
  elements.managePage.classList.toggle('active-page', !studyActive);
  elements.navStudy.classList.toggle('active', studyActive);
  elements.navManage.classList.toggle('active', !studyActive);
}

function removeWord(index) {
  state.deck.splice(index, 1);
  if (state.index >= state.deck.length) {
    state.index = Math.max(0, state.deck.length - 1);
  }
  saveDeck();
  renderWordList();
  renderStudyCard();
}

function normalizeWord(word) {
  return word.trim().toLowerCase();
}

function guessRoot(word) {
  const knownPrefixes = ['un', 're', 'in', 'im', 'dis', 'pre', 'sub', 'inter', 'trans', 'mis', 'over', 'under'];
  const knownSuffixes = ['ing', 'ed', 'ion', 'ity', 'ment', 'ous', 'able', 'ible', 'ise', 'ize', 'er', 'est'];
  const lower = normalizeWord(word);

  for (const prefix of knownPrefixes) {
    if (lower.startsWith(prefix) && lower.length > prefix.length + 2) {
      return `${prefix}- + ${lower.slice(prefix.length)} (可能為前綴拆解)`;
    }
  }

  for (const suffix of knownSuffixes) {
    if (lower.endsWith(suffix) && lower.length > suffix.length + 2) {
      return `${lower.slice(0, -suffix.length)} + -${suffix} (可能為字尾拆解)`;
    }
  }

  return '無法自動判定，請手動補充。';
}

async function autoFill() {
  const word = normalizeWord(elements.inputWord.value);
  if (!word) {
    setStatus('請先輸入英文單字。', true);
    return;
  }

  setStatus('自動填入中，請稍候...', false);

  const dictionaryUrl = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`;
  const memoryUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(word)}&langpair=en|zh-TW`;

  try {
    const [dictionaryResponse, translationResponse] = await Promise.all([
      fetch(dictionaryUrl),
      fetch(memoryUrl),
    ]);

    if (!dictionaryResponse.ok) {
      throw new Error('找不到詞典資料，請手動輸入。');
    }

    const dictionaryData = await dictionaryResponse.json();
    const translationData = await translationResponse.json();

    const entry = Array.isArray(dictionaryData) ? dictionaryData[0] : dictionaryData;
    const meaning = entry.meanings?.[0];
    const definition = meaning?.definitions?.find((item) => item.definition) || meaning?.definitions?.[0] || {};
    const exampleText = definition.example || meaning?.definitions?.find((item) => item.example)?.example || '';

    elements.inputTranslation.value = translationData.responseData?.translatedText || '';
    elements.inputType.value = meaning?.partOfSpeech || '';
    elements.inputExample.value = exampleText || '';
    elements.inputRoot.value = guessRoot(word);

    setStatus('自動填入完成，請確認內容後再新增。', false);
  } catch (error) {
    setStatus(error.message || '自動填入失敗，請手動補充。', true);
  }
}

function setStatus(message, isError) {
  elements.statusText.textContent = message;
  elements.statusText.style.color = isError ? 'var(--danger)' : 'var(--muted)';
}

function addWord(event) {
  event.preventDefault();
  const word = normalizeWord(elements.inputWord.value);
  if (!word) return;

  const newEntry = {
    word,
    translation: elements.inputTranslation.value.trim(),
    type: elements.inputType.value.trim(),
    example: elements.inputExample.value.trim(),
    root: elements.inputRoot.value.trim(),
  };

  state.deck.push(newEntry);
  saveDeck();
  renderWordList();
  renderStudyCard();
  elements.wordForm.reset();
  setStatus('已成功新增單字。', false);
}

function bindEvents() {
  elements.navStudy.addEventListener('click', () => switchPage('study'));
  elements.navManage.addEventListener('click', () => switchPage('manage'));
  elements.card.addEventListener('click', () => elements.card.classList.toggle('is-flipped'));
  elements.prevBtn.addEventListener('click', () => updateStudyIndex(-1));
  elements.nextBtn.addEventListener('click', () => updateStudyIndex(1));
  elements.autoFillBtn.addEventListener('click', autoFill);
  elements.wordForm.addEventListener('submit', addWord);
}

function init() {
  loadDeck();
  bindEvents();
  renderWordList();
  renderStudyCard();
}

init();
