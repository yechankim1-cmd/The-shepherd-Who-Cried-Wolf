import { STORY } from './story.js';

const BGS = { hill: 'assets/bg-hill.webp', village: 'assets/bg-village.webp' };
const MOODS = {
  day: ['none', 'transparent'],
  dusk: ['saturate(0.9) brightness(0.85)', 'rgba(255,120,60,0.22)'],
  night: ['brightness(0.45) saturate(0.6) hue-rotate(10deg)', 'rgba(20,30,90,0.45)'],
  dawn: ['brightness(1.05) saturate(1.1)', 'rgba(255,190,120,0.25)'],
};
const AUDIO_MOODS = {
  day: { musicRate: 1, musicVolume: 0.36, wind: 0.025, windCutoff: 720, birds: 0.02 },
  dusk: { musicRate: 0.94, musicVolume: 0.31, wind: 0.042, windCutoff: 500, birds: 0.006 },
  night: { musicRate: 0.82, musicVolume: 0.23, wind: 0.075, windCutoff: 310, birds: 0 },
  dawn: { musicRate: 0.94, musicVolume: 0.38, wind: 0.026, windCutoff: 680, birds: 0.018 },
};
const CHAR_LAYOUT = {
  shepherd: { h: 460, x: 0 },
  villagers: { h: 480, x: 0 },
  'wolf-bloodied': { h: 300, x: 0 },
  'wolf-two-bloodied': { h: 280, x: 0 },
  'wolf-three-bloodied': { h: 290, x: 0 },
  sheep: { h: 200, x: 0 },
};
const CHAR_IMAGES = {
  shepherd: 'assets/shepherd.webp',
  villagers: 'assets/villagers.webp',
  'wolf-bloodied': 'assets/wolf-bloodied.webp',
  'wolf-two-bloodied': 'assets/wolf-two-bloodied.webp',
  'wolf-three-bloodied': 'assets/wolf-three-bloodied.webp',
  sheep: 'assets/sheep.webp',
};
const WOLF_PACK = ['wolf-bloodied', 'wolf-two-bloodied', 'wolf-three-bloodied'];

const container = document.getElementById('game-container');
container.innerHTML = `
<div id="stage">
  <div id="bg"></div>
  <div class="cloud" style="top:80px;animation-delay:-10s"></div>
  <div class="cloud" style="top:180px;animation-delay:-40s"></div>
  <div id="chars"></div>
  <div id="tint"></div>
  <div id="box" class="hidden"><div id="name"></div><div id="text"></div><div id="more">▼</div></div>
  <div id="choices" class="hidden"></div>
  <div id="hud"><select id="voice-selector" aria-label="Choose English narrator voice"></select><button id="voice-preview" type="button">Preview Voice</button><button id="narration-toggle">Narration: On</button><button id="background-toggle">Background: On</button><button id="restart">Restart</button></div>
  <div id="fade"></div>
</div>`;

const $ = (id) => document.getElementById(id);
const stage = $('stage');

function fit() {
  const s = Math.min(innerWidth / 1920, innerHeight / 1080);
  stage.style.transform = `scale(${s})`;
}
addEventListener('resize', fit);
fit();

// ---------- Audio ----------
const music = new Audio('assets/audio/pastoral-music.mp3');
music.loop = true;
music.volume = 0.45;
const alarm = new Audio('assets/audio/alarm.mp3');
const bleat = new Audio('assets/audio/bleat.mp3');
const wolfGrowl = new Audio('assets/audio/wolf-growl.mp3');
const wolfHowl = new Audio('assets/audio/wolf-howl.mp3');
const villageRush = new Audio('assets/audio/village-rush.mp3');
wolfGrowl.volume = Math.max(0, Math.min(1, 0.42));
wolfHowl.volume = Math.max(0, Math.min(1, 0.5));
villageRush.volume = Math.max(0, Math.min(1, 0.5));
let narrationEnabled = true;
let backgroundEnabled = true;
let audioCtx = null;
let windGain = null;
let windFilter = null;
let birdOscillator = null;
let birdGain = null;
let birdChirpTimer = null;
let currentAudioMood = 'day';
let currentAudioLocation = 'hill';
let birdChirpLevel = 0.012;
const speech = 'speechSynthesis' in window ? window.speechSynthesis : null;
const voiceSelector = $('voice-selector');
const voicePreviewButton = $('voice-preview');
let narrationVoice = null;
let shepherdVoice = null;
let villagerVoice = null;
let skepticalVoice = null;
let selectedNarratorVoiceKey = 'auto';
let voiceListSignature = null;
let voiceByKey = new Map();
let narrationRequest = 0;

function keyForVoice(voice) {
  return voice.voiceURI || `${voice.name}|${voice.lang}`;
}

function updateVoiceSelector(voices) {
  if (!voiceSelector) {
    return;
  }
  const signature = voices.map(keyForVoice).join('||');
  if (signature !== voiceListSignature) {
    voiceListSignature = signature;
    voiceByKey = new Map();
    voiceSelector.replaceChildren();
    const automatic = document.createElement('option');
    automatic.value = 'auto';
    automatic.textContent = 'Auto — best natural voice';
    voiceSelector.appendChild(automatic);
    voices.forEach((voice) => {
      const key = keyForVoice(voice);
      voiceByKey.set(key, voice);
      const option = document.createElement('option');
      option.value = key;
      const quality = /natural|neural|enhanced|premium|wavenet|studio/i.test(`${voice.name} ${voice.voiceURI}`)
        ? ' · natural/high quality'
        : '';
      option.textContent = `${voice.name} (${voice.lang || 'English'})${quality}`;
      voiceSelector.appendChild(option);
    });
  }
  if (selectedNarratorVoiceKey !== 'auto' && !voiceByKey.has(selectedNarratorVoiceKey)) {
    selectedNarratorVoiceKey = 'auto';
  }
  voiceSelector.value = selectedNarratorVoiceKey;
  voiceSelector.disabled = voices.length === 0;
  if (voicePreviewButton) {
    voicePreviewButton.disabled = !speech || voices.length === 0;
  }
}

function voiceQualityScore(voice, rolePattern) {
  const label = `${voice.name} ${voice.voiceURI}`;
  let score = 0;
  if (/natural|neural|enhanced|premium|wavenet|studio|expressive/i.test(label)) score += 30;
  if (voice.localService === false) score += 8;
  if (/microsoft|google|apple|siri/i.test(label)) score += 4;
  if (voice.default) score -= 3;
  if (rolePattern.test(label)) score += 12;
  return score;
}

function chooseNarrationVoice() {
  if (!speech) {
    return;
  }
  try {
    const installed = speech.getVoices();
    const english = installed.filter((voice) => voice.lang?.replace('_', '-').toLowerCase().startsWith('en'));
    const voices = english.length ? english : installed;
    updateVoiceSelector(voices);

    const selectedVoice = selectedNarratorVoiceKey === 'auto'
      ? null
      : voiceByKey.get(selectedNarratorVoiceKey) || null;
    const bestVoice = (rolePattern, excluded = []) => voices
      .filter((voice) => !excluded.includes(voice))
      .sort((a, b) => voiceQualityScore(b, rolePattern) - voiceQualityScore(a, rolePattern))[0] || null;
    const matureStoryteller = /david|mark|george|daniel|james|guy|fred|aaron|tom|male|man|mature|storyteller/i;
    const youthfulVoice = /alex|young|youth|male|man|daniel|aaron/i;
    const adultVillager = /samantha|aria|jenny|serena|ava|allison|joanna|olivia|susan|moira|tessa|karen|female|woman/i;
    const seriousVoice = /david|mark|george|daniel|james|guy|fred|male|man|mature/i;

    narrationVoice = selectedVoice || bestVoice(matureStoryteller) || bestVoice(/.*/i);
    shepherdVoice = bestVoice(youthfulVoice, [narrationVoice])
      || bestVoice(/.*/, [narrationVoice])
      || narrationVoice;
    villagerVoice = bestVoice(adultVillager, [narrationVoice, shepherdVoice])
      || bestVoice(/.*/, [narrationVoice, shepherdVoice])
      || narrationVoice;
    skepticalVoice = bestVoice(seriousVoice, [narrationVoice, shepherdVoice, villagerVoice])
      || bestVoice(/.*/, [narrationVoice, shepherdVoice, villagerVoice])
      || shepherdVoice
      || narrationVoice;
  } catch {
    narrationVoice = null;
    shepherdVoice = null;
    villagerVoice = null;
    skepticalVoice = null;
  }
}

if (speech) {
  chooseNarrationVoice();
  speech.onvoiceschanged = chooseNarrationVoice;
} else {
  updateVoiceSelector([]);
}

function stopNarration() {
  narrationRequest++;
  if (speech) {
    try {
      speech.cancel();
    } catch {
      // Some browser speech engines reject cancel before their first utterance.
    }
  }
}

function enableSpeechAudio() {
  if (!speech || !narrationEnabled || typeof SpeechSynthesisUtterance === 'undefined') {
    return;
  }
  chooseNarrationVoice();
  const unlocker = new SpeechSynthesisUtterance('Ready.');
  unlocker.lang = narrationVoice?.lang || 'en-US';
  if (narrationVoice) unlocker.voice = narrationVoice;
  unlocker.volume = 0;
  unlocker.rate = 10;
  unlocker.onerror = () => {};
  try {
    speech.resume();
    speech.speak(unlocker);
  } catch {
    // The first story line will still use the browser's available voice.
  }
}

function cleanSpeechText(text) {
  return text
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s*\[[^\]]*\]/g, '')
    .replace(/·/g, ', ')
    .replace(/\bWOLF\b/g, 'wolf')
    .replace(/\s+/g, ' ')
    .trim();
}

function voiceProfileFor(speaker, mood = 'day', text = '') {
  const name = (speaker || 'Narrator').toLowerCase();
  let profile;
  if (name.includes('skeptical')) {
    profile = { voice: skepticalVoice || shepherdVoice || narrationVoice, rate: 0.92, pitch: 0.91 };
  } else if (name.includes('shepherd')) {
    profile = { voice: shepherdVoice || narrationVoice, rate: 1.01, pitch: 1.09 };
  } else if (name.includes('villager')) {
    profile = { voice: villagerVoice || narrationVoice, rate: 0.98, pitch: 1.03 };
  } else {
    profile = { voice: narrationVoice, rate: 0.91, pitch: 0.96 };
  }

  const moodShift = {
    day: [0, 0],
    dusk: [-0.025, -0.015],
    night: [-0.045, -0.035],
    dawn: [0.01, 0.025],
  }[mood] || [0, 0];
  let rate = profile.rate + moodShift[0];
  let pitch = profile.pitch + moodShift[1];
  if (/\b(?:wolf!|help!|please|real this time|cries out)/i.test(text)) {
    rate += 0.06;
    pitch += 0.08;
  }
  if (/\?$/.test(text.trim())) pitch += 0.035;
  if (/\(yawning\)/i.test(text)) {
    rate -= 0.12;
    pitch -= 0.025;
  }
  return {
    voice: profile.voice,
    rate: Math.max(0.78, Math.min(1.14, rate)),
    pitch: Math.max(0.72, Math.min(1.32, pitch)),
  };
}

function speakDialogue(speaker, text, sceneTitle = '', mood = 'day') {
  if (!speech || !narrationEnabled || !text || typeof SpeechSynthesisUtterance === 'undefined') {
    return;
  }
  stopNarration();
  chooseNarrationVoice();
  const request = narrationRequest;
  const sequence = [];
  const addUtterance = (value, profile) => {
    const speakable = cleanSpeechText(value);
    if (speakable) sequence.push({ text: speakable, profile });
  };
  if (sceneTitle) {
    addUtterance(sceneTitle, voiceProfileFor('Narrator', mood, sceneTitle));
  }
  addUtterance(text, voiceProfileFor(speaker, mood, text));

  let index = 0;
  const playNext = (useDefaultVoice = false) => {
    if (request !== narrationRequest || index >= sequence.length) {
      return;
    }
    const item = sequence[index];
    const utterance = new SpeechSynthesisUtterance(item.text);
    const voice = useDefaultVoice ? null : item.profile.voice;
    utterance.lang = voice?.lang || 'en-US';
    if (voice) utterance.voice = voice;
    utterance.rate = item.profile.rate;
    utterance.pitch = item.profile.pitch;
    utterance.volume = 1;

    let settled = false;
    const advance = () => {
      if (settled || request !== narrationRequest) return;
      settled = true;
      index++;
      playNext();
    };
    utterance.onend = advance;
    utterance.onerror = (event) => {
      if (request !== narrationRequest || event.error === 'canceled' || event.error === 'interrupted') return;
      if (!useDefaultVoice && voice) {
        settled = true;
        playNext(true);
      } else {
        advance();
      }
    };

    try {
      speech.resume();
      speech.speak(utterance);
    } catch {
      if (!useDefaultVoice && voice) {
        settled = true;
        playNext(true);
      } else {
        advance();
      }
    }
  };
  playNext();
}

function previewSelectedVoice() {
  if (!speech || !narrationEnabled || typeof SpeechSynthesisUtterance === 'undefined') {
    return;
  }
  chooseNarrationVoice();
  stopNarration();
  const profile = voiceProfileFor('Narrator', 'day');
  const preview = new SpeechSynthesisUtterance('Once upon a time, beneath a wide and quiet sky, a small village waited for its story to begin.');
  preview.lang = profile.voice?.lang || 'en-US';
  if (profile.voice) preview.voice = profile.voice;
  preview.rate = profile.rate;
  preview.pitch = profile.pitch;
  preview.volume = 1;
  preview.onerror = () => {};
  try {
    speech.resume();
    speech.speak(preview);
  } catch {
    // Voice previews are optional when a browser blocks speech playback.
  }
}

function startAmbience() {
  if (audioCtx) {
    return;
  }
  audioCtx = new AudioContext();
  const buf = audioCtx.createBuffer(1, audioCtx.sampleRate * 2, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  const src = audioCtx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  windFilter = audioCtx.createBiquadFilter();
  windFilter.type = 'lowpass';
  windFilter.frequency.value = 500;
  windGain = audioCtx.createGain();
  windGain.gain.value = 0;
  src.connect(windFilter).connect(windGain).connect(audioCtx.destination);
  src.start();

  birdOscillator = audioCtx.createOscillator();
  birdOscillator.type = 'sine';
  birdOscillator.frequency.value = 1700;
  birdGain = audioCtx.createGain();
  birdGain.gain.value = 0;
  birdOscillator.connect(birdGain).connect(audioCtx.destination);
  birdOscillator.start();
  audioCtx.resume().catch(() => {});
  applyAudioMood();
  scheduleBirdChirp();
}

function scheduleBirdChirp() {
  if (!audioCtx || !birdOscillator || !birdGain) {
    return;
  }
  if (backgroundEnabled && birdChirpLevel > 0) {
    const now = audioCtx.currentTime;
    birdGain.gain.cancelScheduledValues(now);
    birdGain.gain.setValueAtTime(0, now);
    birdOscillator.frequency.cancelScheduledValues(now);
    birdOscillator.frequency.setValueAtTime(1450 + Math.random() * 250, now);
    birdOscillator.frequency.exponentialRampToValueAtTime(2050 + Math.random() * 350, now + 0.11);
    birdGain.gain.linearRampToValueAtTime(birdChirpLevel, now + 0.03);
    birdGain.gain.setValueAtTime(birdChirpLevel, now + 0.1);
    birdGain.gain.linearRampToValueAtTime(0, now + 0.25);
  }
  const delay = currentAudioMood === 'dusk' ? 8500 : 6000;
  birdChirpTimer = setTimeout(scheduleBirdChirp, delay + Math.random() * 5000);
}

function applyAudioMood() {
  const mood = AUDIO_MOODS[currentAudioMood] || AUDIO_MOODS.day;
  const villageFactor = currentAudioLocation === 'village' ? 0.72 : 1;
  music.playbackRate = mood.musicRate;
  music.volume = Math.max(0, Math.min(1, mood.musicVolume));
  birdChirpLevel = mood.birds * (currentAudioLocation === 'village' ? 0.65 : 1);
  if (audioCtx && windFilter && windGain) {
    const now = audioCtx.currentTime;
    windFilter.frequency.setTargetAtTime(mood.windCutoff, now, 0.8);
    windGain.gain.setTargetAtTime(backgroundEnabled ? mood.wind * villageFactor : 0, now, 0.8);
    if (!backgroundEnabled && birdGain) {
      birdGain.gain.cancelScheduledValues(now);
      birdGain.gain.setValueAtTime(0, now);
    }
  }
}

function playSfx(a) {
  if (!backgroundEnabled) {
    return;
  }
  a.currentTime = 0;
  a.play().catch(() => {});
}

function setMood(mood, location = 'hill') {
  currentAudioMood = mood;
  currentAudioLocation = location;
  applyAudioMood();
}

function updateAudioControls() {
  $('narration-toggle').textContent = `Narration: ${narrationEnabled ? 'On' : 'Off'}`;
  $('background-toggle').textContent = `Background: ${backgroundEnabled ? 'On' : 'Off'}`;
  document.querySelectorAll('.bg-snd').forEach((button) => {
    button.textContent = `Background: ${backgroundEnabled ? 'On' : 'Off'}`;
  });
}

function toggleNarration(e) {
  e?.stopPropagation();
  narrationEnabled = !narrationEnabled;
  if (!narrationEnabled) {
    stopNarration();
  }
  updateAudioControls();
}

function toggleBackground(e) {
  e?.stopPropagation();
  backgroundEnabled = !backgroundEnabled;
  music.muted = !backgroundEnabled;
  applyAudioMood();
  if (backgroundEnabled && music.paused) {
    music.play().catch(() => {});
  }
  updateAudioControls();
}

$('narration-toggle').onclick = toggleNarration;
$('background-toggle').onclick = toggleBackground;
$('voice-selector').addEventListener('change', (e) => {
  selectedNarratorVoiceKey = e.currentTarget.value;
  chooseNarrationVoice();
  previewSelectedVoice();
});
$('voice-preview').onclick = (e) => {
  e.stopPropagation();
  previewSelectedVoice();
};
updateAudioControls();
$('restart').onclick = (e) => {
  e.stopPropagation();
  goto('title');
};

document.addEventListener('pointerdown', () => {
  startAmbience();
  if (backgroundEnabled && music.paused) {
    music.play().catch(() => {});
  }
}, { once: false });

// ---------- Scene rendering ----------
let node = null;
let lineIndex = 0;
let typing = false;
let full = '';
let typeTimer = null;

function setScene(bg, mood, chars) {
  $('bg').style.backgroundImage = `url(${BGS[bg]})`;
  $('bg').style.filter = MOODS[mood][0];
  $('tint').style.background = MOODS[mood][1];
  setMood(mood, bg);
  const wrap = $('chars');
  wrap.innerHTML = '';
  const sceneChars = chars
    .flatMap((key) => key === 'wolf' ? WOLF_PACK : [key])
    .filter((key) => CHAR_IMAGES[key] && CHAR_LAYOUT[key]);
  const n = sceneChars.length;
  sceneChars.forEach((key, i) => {
    const layout = CHAR_LAYOUT[key];
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = CHAR_IMAGES[key];
    img.style.height = layout.h + 'px';
    const x = 1920 * ((i + 1) / (n + 1)) - layout.h * 0.45;
    img.style.left = x + 'px';
    const wolfIndex = WOLF_PACK.indexOf(key);
    if (wolfIndex !== -1) {
      img.style.bottom = [300, 265, 325][wolfIndex] + 'px';
    }
    img.className = key === 'sheep' ? 'sheep' : 'bob';
    img.style.animationDelay = `${-i * 0.7}s`;
    wrap.appendChild(img);
    if (key === 'sheep') {
      for (let k = 0; k < 3; k++) {
        const extra = img.cloneNode();
        extra.style.height = '150px';
        extra.style.left = x - 260 + k * 170 + 'px';
        extra.style.bottom = 230 + (k % 2) * 40 + 'px';
        extra.style.animationDelay = `${-k * 2}s`;
        wrap.appendChild(extra);
      }
    }
  });
}

function fadeTo(fn) {
  $('fade').style.opacity = 1;
  setTimeout(() => {
    fn();
    $('fade').style.opacity = 0;
  }, 600);
}

function showChoices(html, buttons) {
  const c = $('choices');
  c.innerHTML = html;
  buttons.forEach(([label, fn, cls]) => {
    const b = document.createElement('button');
    b.textContent = label;
    if (cls) {
      b.className = cls;
    }
    b.onclick = (e) => {
      e.stopPropagation();
      fn();
    };
    c.appendChild(b);
  });
  c.classList.remove('hidden');
}

function hideUi() {
  $('choices').classList.add('hidden');
  $('box').classList.add('hidden');
}

function goto(id, startLine = 0) {
  stopNarration();
  fadeTo(() => {
    hideUi();
    if (id === 'title') {
      return showTitle();
    }
    if (id === 'credits') {
      return showCredits();
    }
    node = STORY[id];
    setScene(node.bg, node.mood, node.chars);
    if (!node.ending && node.chars.includes('wolf')) {
      playSfx(wolfHowl);
    }
    if (node.ending) {
      return showEnding();
    }
    lineIndex = startLine;
    if (node.title && startLine === 0) {
      showChoices(`<h2>${node.title}</h2>`, []);
      setTimeout(() => {
        $('choices').classList.add('hidden');
        showLine();
      }, 1800);
    } else {
      showLine();
    }
  });
}

function playLineCues(name, text) {
  if (node.alarm && /Wolf!/i.test(text) && name) {
    playSfx(alarm);
  }
  if (/\b(?:wolf|wolves)\b/i.test(text) && /\battacks?\b/i.test(text) && !(lineIndex === 0 && node.chars.includes('wolf'))) {
    playSfx(wolfGrowl);
  }
  if (node.bleat && lineIndex === 0) {
    playSfx(bleat);
  }
  if (/\b(?:villagers|neighbors)\b/i.test(text) && /\b(?:rush|burst|race|arrive|respond immediately)\b/i.test(text)) {
    playSfx(villageRush);
  } else if (/\brun their routes\b/i.test(text)) {
    playSfx(villageRush);
  }
}

function showLine() {
  if (lineIndex >= node.lines.length) {
    return endOfLines();
  }
  const [name, text] = node.lines[lineIndex];
  $('box').classList.remove('hidden');
  $('name').textContent = name;
  $('more').style.visibility = 'hidden';
  playLineCues(name, text);
  speakDialogue(name, text, node.title && lineIndex === 0 ? node.title : '', node.mood);
  full = text;
  let i = 0;
  typing = true;
  clearInterval(typeTimer);
  $('text').textContent = '';
  typeTimer = setInterval(() => {
    i++;
    $('text').textContent = full.slice(0, i);
    if (i >= full.length) {
      finishTyping();
    }
  }, 28);
}

function finishTyping() {
  clearInterval(typeTimer);
  typing = false;
  $('text').textContent = full;
  $('more').style.visibility = 'visible';
}

$('box').addEventListener('click', () => {
  if (typing) {
    finishTyping();
    return;
  }
  lineIndex++;
  showLine();
});

function endOfLines() {
  if (node.choices) {
    $('box').classList.add('hidden');
    showChoices(`<h2>${node.question}</h2>`, node.choices.map(([label, to]) => [label, () => goto(to)]));
    speakDialogue('Narrator', node.question, '', node.mood);
  } else {
    goto(node.next);
  }
}

function showEnding() {
  if (node.mood === 'night') {
    playSfx(bleat);
  }
  const btns = node.buttons.map(([label, to, line]) => [label, () => goto(to, line || 0)]);
  showChoices(`<h2>${node.ending}</h2><p class="sub">${node.text}</p>`, btns);
  speakDialogue('Narrator', `${node.ending}. ${node.text}`, '', node.mood);
}

function showTitle() {
  setScene('hill', 'day', ['shepherd', 'sheep']);
  showChoices(
    `<h1 class="title">The Shepherd Who Cried Wolf, Retold</h1><p class="sub">"Should every lie be judged the same?"</p>`,
    [
      ['Start Story', () => {
        goto('s1');
        enableSpeechAudio();
      }],
      ['How to Play', showHelp],
      [backgroundEnabled ? 'Background: On' : 'Background: Off', toggleBackground, 'bg-snd'],
    ],
  );
}

function showHelp() {
  showChoices(
    `<h2>How to Play</h2><p class="sub">Click the story box to reveal and continue text. When a question appears, choose what happens next. Your choices decide the fate of the flock. There are five endings.</p>`,
    [['Back', showTitle]],
  );
}

function showCredits() {
  setScene('hill', 'dawn', ['sheep']);
  showChoices(
    `<h1 class="title">The End</h1><p class="sub">The Shepherd Who Cried Wolf, Retold<br>A fable about trust, consent, and shared responsibility.<br>Thank you for playing.</p>`,
    [['Return to Title', showTitle]],
  );
}

showTitle();
