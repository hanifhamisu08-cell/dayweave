// Chooses the picture for an activity: first from words in its name, then from its label.
const WORDS = [
  ['stretch', /\b(stretch\w*|yoga|meditat\w*|breathing)\b/i],
  ['exercise', /\b(gym|work ?outs?|working out|exercis\w*|training|run|running|jog\w*|swim\w*|football|basketball|fitness|sports?|cycling)\b/i],
  ['food', /\b(breakfast|lunch|dinner|supper|brunch|eat\w*|meals?|cook\w*|food|snacks?)\b/i],
  ['water', /\b(water|hydrat\w*)\b(?! (the|my|plants|garden|flowers))/i],
  ['call', /\b(call|phone|ring|facetime)\b/i],
  ['cleaning', /\b(clean\w*|laundry|wash\w*|tidy\w*|sweep\w*|mop\w*|dishes|chores?|iron\w*)\b/i],
  ['reading', /\b(read|reading|novel)\b/i],
  ['study', /\b(study\w*|revis\w*|review|assignments?|homework|exams?|tests?|quiz\w*|notes|coursework|learn\w*|research)\b/i],
  ['class', /\b(class|classes|lectures?|seminars?|tutorials?|labs?|school)\b/i],
  ['work', /\b(work|office|meetings?|emails?|shift|project|presentation|report|coding|code)\b/i],
  ['free', /\b(relax\w*|rest|break|music|movies?|games?|gaming|free time|walk|friends)\b/i],
];
const FROM_LABEL = { study: 'study', work: 'work', class: 'class', exercise: 'exercise', free: 'free' };
export const KINDS = [...WORDS.map(w => w[0]), 'general', 'done'];
export const pictureFor = ({ title = '', label = '' }) => WORDS.find(([, re]) => re.test(title))?.[0] ?? FROM_LABEL[label] ?? 'general';

// Photos that are in images/. A kind without one shows its own colour and a large icon instead.
const PHOTOS = ['stretch', 'water', 'food', 'exercise', 'class', 'study', 'reading', 'work', 'call', 'cleaning', 'free', 'general', 'done'];
export const photo = kind => (PHOTOS.includes(kind) ? `images/${kind}.webp` : '');

const ICONS = {
  stretch: '<circle cx="12" cy="4.500" r="1.800"/><path d="M12 8v6M4 6.500L12 9l8-2.500M12 14l-4.500 6.500M12 14l4.500 6.500"/>',
  exercise: '<path d="M3 10v4M6 7.500v9M18 7.500v9M21 10v4M6 12h12"/>',
  food: '<circle cx="12" cy="12" r="5"/><path d="M3 5v4a1.500 1.500 0 0 0 3 0V5M4.500 10.500V20M20.500 20V5c-1.500 1-2 3.500-2 6.500h2"/>',
  water: '<path d="M6 4h12l-1.400 14.500a2 2 0 0 1-2 1.500H9.400a2 2 0 0 1-2-1.500zM6.700 11c1.800-1.200 3.500-1.200 5.300 0s3.500 1.200 5.300 0"/>',
  call: '<path d="M5 3.500h3.500l2 4.500L8 9.800a11 11 0 0 0 6.200 6.200l1.800-2.500 4.500 2V19a1.700 1.700 0 0 1-1.700 1.700A15.500 15.500 0 0 1 3.300 5.200 1.700 1.700 0 0 1 5 3.500z"/>',
  cleaning: '<path d="M10 3l1.600 4.900L16.500 9.500l-4.900 1.600L10 16l-1.600-4.900L3.500 9.500l4.900-1.600zM18 14l.900 2.600 2.600.900-2.600.900L18 21l-.900-2.600-2.600-.900 2.600-.900z"/>',
  reading: '<path d="M12 6.500C10 5 7 4.500 3.500 5v13c3.500-.500 6.500 0 8.500 1.500 2-1.500 5-2 8.500-1.500V5C17 4.500 14 5 12 6.500zM12 6.500v13"/>',
  study: '<path d="M4.500 19.500l1-4.500L16 4.500a2 2 0 0 1 2.800 0l.700.700a2 2 0 0 1 0 2.800L9 18.500zM14 6.500l3.500 3.500M13 20h7"/>',
  class: '<path d="M12 5L2.500 9.500 12 14l9.500-4.500zM6.500 11.500V16c1.500 1.500 3.300 2.200 5.500 2.200s4-.700 5.500-2.200v-4.500M21.500 9.500V15"/>',
  work: '<rect x="4.500" y="5" width="15" height="10.500" rx="1.500"/><path d="M2.500 19h19"/>',
  free: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4.500" height="6.500" rx="1.800"/><rect x="16.500" y="14" width="4.500" height="6.500" rx="1.800"/>',
  general: '<path d="M5 6.500h2M5 12h2M5 17.500h2M10.500 6.500H19M10.500 12H19M10.500 17.500H16"/>',
  done: '<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10zM17 4v4M15 6h4"/>',
};
export const drawing = kind => `<svg class="art" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[kind]}</svg>`;
