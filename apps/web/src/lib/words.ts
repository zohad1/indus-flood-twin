import type { Language, Name } from '@indus-flood-twin/flow';

/** Every text of the site. The type does not allow one language without the other. */
export const words = {
  name: { en: 'Indus Flood Twin', ur: 'سندھ طاس کا سیلابی ماڈل' },
  other: { en: 'English', ur: 'اردو' },
  title: { en: 'Raise the river', ur: 'دریا کو چڑھائیں' },
  intro: {
    en: 'Ten districts of Pakistan, as models that you can flood. The land is real, and the water is simulated on your device. Pick one.',
    ur: 'پاکستان کے دس اضلاع کے ماڈل، جن میں آپ سیلاب لا سکتے ہیں۔ زمین اصلی ہے، اور پانی کا حساب آپ کے اپنے آلے پر ہوتا ہے۔ ایک ضلع چنیں۔',
  },
  districts: { en: 'Districts', ur: 'اضلاع' },
  notWarning: {
    en: 'This is a model for learning, not a warning. For real warnings:',
    ur: 'یہ سیکھنے کے لیے ایک ماڈل ہے، سیلاب کی وارننگ نہیں۔ اصل وارننگ یہاں دیکھیں:',
  },
  forecasting: { en: 'Flood Forecasting Division', ur: 'فلڈ فورکاسٹنگ ڈویژن' },
  back: { en: 'All rivers', ur: 'تمام دریا' },
  loading: { en: 'Shaping the land…', ur: 'زمین تیار ہو رہی ہے…' },
  failed: { en: 'The model could not be loaded.', ur: 'ماڈل لوڈ نہیں ہو سکا۔' },
  retry: { en: 'Try again', ur: 'دوبارہ کوشش کریں' },
  rise: { en: 'River above normal, in metres', ur: 'معمول سے اوپر دریا کی سطح، میٹر میں' },
  pull: {
    en: 'Raise the river on the gauge, and the water starts to move.',
    ur: 'پیمانے پر دریا کی سطح بڑھائیں، پانی چلنا شروع ہو جائے گا۔',
  },
  time: { en: 'Time', ur: 'وقت' },
  play: { en: 'Play again', ur: 'دوبارہ چلائیں' },
  pause: { en: 'Pause', ur: 'روکیں' },
  look: { en: 'Look', ur: 'دیکھیں' },
  build: { en: 'Build an embankment', ur: 'بند بنائیں' },
  drawHint: {
    en: 'Draw a line on the land. It becomes 4 metres high.',
    ur: 'زمین پر لکیر کھینچیں۔ وہ 4 میٹر اونچا بند بن جائے گی۔',
  },
  lookHint: {
    en: 'Click on the land to ask how deep the water is. Drag to turn the model.',
    ur: 'پانی کی گہرائی جاننے کے لیے زمین پر کلک کریں۔ ماڈل گھمانے کے لیے کھینچیں۔',
  },
  undo: { en: 'Remove the last one', ur: 'آخری بند ہٹائیں' },
  zoomIn: { en: 'Closer', ur: 'قریب' },
  zoomOut: { en: 'Further away', ur: 'دور' },
  towns: { en: 'Towns', ur: 'قصبے اور شہر' },
  ring: { en: 'Build a ring', ur: 'گرد بند بنائیں' },
  here: { en: 'Here', ur: 'یہاں' },
  dry: { en: 'dry', ur: 'خشک' },
  realFlood: { en: 'What satellites saw', ur: 'سیٹلائٹ نے کیا دیکھا' },
  showReal: { en: 'Show the real flood', ur: 'اصل سیلاب دکھائیں' },
  rain: {
    en: 'In 2022, heavy rain also fell on the land itself. A rising river explains only a part of that flood, so this check says little.',
    ur: '2022 میں زمین پر خود بھی شدید بارش ہوئی تھی۔ چڑھتا دریا اس سیلاب کے صرف ایک حصے کی وضاحت کرتا ہے، اس لیے یہ موازنہ زیادہ کچھ نہیں بتاتا۔',
  },
  limits: { en: 'What this model does not know', ur: 'یہ ماڈل کیا نہیں جانتا' },
  limitsText: {
    en: 'Real embankments and canals are too narrow for its cells of 360 m. It has no rain, no barrages and no drains. The river rises everywhere at once. Satellites measured the land from above, so roofs and trees can hide how low a place is: “dry” here does not mean safe. Numbers of people are estimates.',
    ur: 'اصل بند اور نہریں اس کے 360 میٹر کے خانوں سے بہت پتلی ہیں۔ اس میں بارش، بیراج اور نکاسی شامل نہیں۔ دریا ہر جگہ ایک ساتھ چڑھتا ہے۔ زمین کی پیمائش سیٹلائٹ سے ہوئی ہے، اس لیے چھتیں اور درخت نیچی جگہوں کو چھپا سکتے ہیں: یہاں ”خشک“ کا مطلب محفوظ نہیں ہے۔ لوگوں کی تعداد اندازہ ہے۔',
  },
  source: { en: 'Source code, data and method', ur: 'کوڈ، ڈیٹا اور طریقہ' },
  noModel: {
    en: 'This browser cannot draw the model. The list of towns still works.',
    ur: 'یہ براؤزر ماڈل نہیں دکھا سکتا۔ شہروں کی فہرست پھر بھی کام کرتی ہے۔',
  },
  view: { en: 'Model of the land and the water', ur: 'زمین اور پانی کا ماڈل' },
} satisfies Record<string, Name>;

const whole = new Intl.NumberFormat('en');
/** Estimates are shown with two digits, so that they do not look more exact than they are. */
const about = new Intl.NumberFormat('en', { maximumSignificantDigits: 2 });

type Say = Record<Language, string>;

export const onRiver = (river: Name): Say => ({
  en: `on the ${river.en}`,
  ur: `${river.ur} کے کنارے`,
});

export const riverIs = (rise: number): Say => ({
  en: `The river stands ${rise} m above normal.`,
  ur: `دریا معمول سے ${rise} میٹر اوپر ہے۔`,
});

export const underWater = (hours: number, area: number, people: number): Say => ({
  en: `After ${hours} ${hours === 1 ? 'hour' : 'hours'}, about ${whole.format(Math.round(area))} km² are under water. About ${about.format(people)} people live there.`,
  ur: `${hours} گھنٹے بعد تقریباً ${whole.format(Math.round(area))} مربع کلومیٹر زیرِ آب ہے۔ وہاں تقریباً ${about.format(people)} لوگ رہتے ہیں۔`,
});

export const hoursText = (hours: number): Say => ({
  en: `${hours} h`,
  ur: `${hours} گھنٹے`,
});

export const wallEffect = (saved: number, harmed: number): Say => ({
  en: `Your embankment keeps about ${about.format(saved)} people dry. It puts about ${about.format(harmed)} others in water.`,
  ur: `آپ کا بند تقریباً ${about.format(saved)} لوگوں کو خشک رکھتا ہے، اور تقریباً ${about.format(harmed)} دوسرے لوگوں کو پانی میں ڈالتا ہے۔`,
});

const bodies: [number, Say][] = [
  [0.3, { en: 'up to the ankles', ur: 'ٹخنوں تک' }],
  [0.6, { en: 'up to the knees', ur: 'گھٹنوں تک' }],
  [1.1, { en: 'up to the hips', ur: 'کمر تک' }],
  [1.5, { en: 'up to the chest', ur: 'سینے تک' }],
  [Number.POSITIVE_INFINITY, { en: 'over the head', ur: 'سر سے اوپر' }],
];

export function depthText(metres: number, arrival: number): Say {
  const [, body] = bodies.find(([most]) => metres < most) ?? [0, words.dry];
  const depth = metres.toFixed(1);
  const hour = Math.max(1, Math.round(arrival));
  if (Number.isNaN(arrival)) return { en: `${depth} m`, ur: `${depth} میٹر` };
  return {
    en: `${depth} m, ${body.en}. The water came after ${hour} h.`,
    ur: `${depth} میٹر، ${body.ur}۔ پانی ${hour} گھنٹے بعد آیا۔`,
  };
}

const tenths = (share: number) => Math.round(share * 10);

export const checkText = (year: number, rise: number, found: number, right: number): Say => ({
  en: `The model comes closest to the flood of ${year} with the river ${rise} m higher. It then finds ${tenths(found)} of 10 places that were really flooded, and ${tenths(right)} of 10 places that it floods were really wet.`,
  ur: `${year} کے سیلاب کے سب سے قریب ماڈل تب آتا ہے جب دریا ${rise} میٹر اوپر ہو۔ تب یہ 10 میں سے ${tenths(found)} ایسی جگہیں ڈھونڈ لیتا ہے جو واقعی ڈوبی تھیں، اور جو جگہیں یہ ڈبوتا ہے ان میں سے 10 میں سے ${tenths(right)} واقعی ڈوبی تھیں۔`,
});

export const setTo = (rise: number): Say => ({
  en: `Set the river to ${rise} m`,
  ur: `دریا کو ${rise} میٹر پر لائیں`,
});
