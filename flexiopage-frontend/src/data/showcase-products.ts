import type { Lang } from '@/lib/i18n';

export type Localized = Record<Lang, string>;

export interface ShowcaseProduct {
  slug: string;
  name: string;
  category: Localized;
  /** One line under the price on cards. */
  card: Localized;
  tagline: Localized;
  description: Localized;
  price: number;
  compareAt: number;
  images: string[];
  highlights: Localized[];
  specs: { label: Localized; value: Localized }[];
  faq: { q: Localized; a: Localized }[];
  rating: number;
  reviewCount: number;
  glow: string;
}

const photo = (id: string, w = 1400) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;

export const SHOWCASE_PRODUCTS: ShowcaseProduct[] = [
  {
    slug: 'aura-anc',
    name: 'Aura ANC',
    category: { fr: 'Casque Bluetooth', en: 'Bluetooth headphones', ar: 'سماعة بلوتوث' },
    card: {
      fr: 'Réduction de bruit · 40 h',
      en: 'Noise cancelling · 40 h',
      ar: 'عزل الضوضاء · 40 ساعة',
    },
    tagline: {
      fr: 'Le silence autour de toi, quarante heures d’écoute.',
      en: 'Quiet around you, forty hours of listening.',
      ar: 'هدوء من حولك، وأربعون ساعة من الاستماع.',
    },
    description: {
      fr: 'Casque circum-aural pliable, coussinets mémoire et réduction de bruit pour le trajet, le bureau ou la maison. Il se recharge en une heure et demie et tient dans un sac sans se déformer.',
      en: 'Foldable over-ear headphones with memory cushions and noise cancelling for the commute, the desk or home. A full charge takes an hour and a half, and they pack flat in a bag.',
      ar: 'سماعة تغطي الأذن، قابلة للطي، بوسائد ذاكرة وعزل للضوضاء في الطريق أو المكتب أو البيت. تشحن في ساعة ونصف وتُطوى في الحقيبة.',
    },
    price: 45000,
    compareAt: 60000,
    images: [
      photo('1546435770-a3e426bf472b'),
      photo('1505740420928-5e560c06d30e', 900),
      photo('1484704849700-f032a568e944', 900),
      photo('1583394838336-acd977736f90', 900),
      photo('1618366712010-f4ae9c647dcb', 900),
    ],
    highlights: [
      { fr: 'Réduction de bruit active', en: 'Active noise cancelling', ar: 'عزل نشط للضوضاء' },
      { fr: '40 h d’autonomie', en: '40 h battery', ar: '40 ساعة من البطارية' },
      { fr: 'Pliable, étui inclus', en: 'Folds flat, case included', ar: 'قابلة للطي مع حافظة' },
    ],
    specs: [
      { label: { fr: 'Connexion', en: 'Connection', ar: 'الاتصال' }, value: { fr: 'Bluetooth 5.3', en: 'Bluetooth 5.3', ar: 'بلوتوث 5.3' } },
      { label: { fr: 'Autonomie', en: 'Battery', ar: 'البطارية' }, value: { fr: '40 heures', en: '40 hours', ar: '40 ساعة' } },
      { label: { fr: 'Charge', en: 'Charge', ar: 'الشحن' }, value: { fr: '1 h 30', en: '1 h 30', ar: 'ساعة ونصف' } },
      { label: { fr: 'Poids', en: 'Weight', ar: 'الوزن' }, value: { fr: '248 g', en: '248 g', ar: '248 غ' } },
    ],
    faq: [
      {
        q: { fr: 'La réduction de bruit marche pendant un appel ?', en: 'Does noise cancelling work on a call?', ar: 'هل يعمل عزل الضوضاء أثناء المكالمة؟' },
        a: { fr: 'Oui. Le mode transparence laisse passer les voix proches, et l’appel reste net.', en: 'Yes. Transparency mode lets nearby voices through, and the call stays clear.', ar: 'نعم. وضع الشفافية يمرّر الأصوات القريبة وتبقى المكالمة واضحة.' },
      },
      {
        q: { fr: 'Combien de temps pour une charge complète ?', en: 'How long is a full charge?', ar: 'كم تستغرق الشحنة الكاملة؟' },
        a: { fr: 'Une heure et demie. Dix minutes sur le câble donnent environ trois heures d’écoute.', en: 'An hour and a half. Ten minutes on the cable gives about three hours of listening.', ar: 'ساعة ونصف. عشر دقائق على الكابل تعطي نحو ثلاث ساعات استماع.' },
      },
    ],
    rating: 4.8,
    reviewCount: 126,
    glow: 'from-sky-400/30',
  },
  {
    slug: 'nova-buds',
    name: 'Nova Buds',
    category: { fr: 'Écouteurs sans fil', en: 'Wireless earbuds', ar: 'سماعات أذن لاسلكية' },
    card: {
      fr: 'Boîtier 32 h',
      en: '32 h case',
      ar: 'علبة 32 ساعة',
    },
    tagline: {
      fr: 'Deux écouteurs, un boîtier de poche, le son clair dehors.',
      en: 'Two earbuds, a pocket case, clear sound outside.',
      ar: 'سماعتان وعلبة جيب وصوت واضح في الخارج.',
    },
    description: {
      fr: 'Écouteurs true wireless avec embouts stables pour la marche et le sport. Le boîtier recharge trois fois les écouteurs et s’ouvre d’une main. L’appairage se fait dès l’ouverture, à côté du téléphone.',
      en: 'True wireless earbuds with stable tips for walking and sport. The case recharges them three times and opens with one hand. Pairing starts as soon as you open it next to your phone.',
      ar: 'سماعات لاسلكية حقيقية بأطراف ثابتة للمشي والرياضة. العلبة تعيد شحنها ثلاث مرات وتُفتح بيد واحدة. الاقتران يبدأ فور فتحها بجانب الهاتف.',
    },
    price: 18000,
    compareAt: 25000,
    images: [
      photo('1590658268037-6bf12165a8df'),
      photo('1606220945770-b5b6c2c55bf1', 900),
      photo('1572569511254-d8f925fe2cbb', 900),
      photo('1606220588913-b3aacb4d2f46', 900),
    ],
    highlights: [
      { fr: 'Résistants à la transpiration', en: 'Sweat resistant', ar: 'مقاومة للعرق' },
      { fr: 'Appairage à l’ouverture', en: 'Pairs when you open the case', ar: 'اقتران عند الفتح' },
      { fr: '32 h avec le boîtier', en: '32 h with the case', ar: '32 ساعة مع العلبة' },
    ],
    specs: [
      { label: { fr: 'Autonomie', en: 'Battery', ar: 'البطارية' }, value: { fr: '8 h + boîtier', en: '8 h + case', ar: '8 س + العلبة' } },
      { label: { fr: 'Total', en: 'Total', ar: 'المجموع' }, value: { fr: '32 heures', en: '32 hours', ar: '32 ساعة' } },
      { label: { fr: 'Résistance', en: 'Resistance', ar: 'المقاومة' }, value: { fr: 'IPX4', en: 'IPX4', ar: 'IPX4' } },
      { label: { fr: 'Connexion', en: 'Connection', ar: 'الاتصال' }, value: { fr: 'Bluetooth 5.3', en: 'Bluetooth 5.3', ar: 'بلوتوث 5.3' } },
    ],
    faq: [
      {
        q: { fr: 'Ils tiennent pendant le sport ?', en: 'Do they stay in during sport?', ar: 'هل تثبت أثناء الرياضة؟' },
        a: { fr: 'Oui. Les embouts restent en place à la course et supportent la transpiration.', en: 'Yes. The tips stay put while you run and handle sweat.', ar: 'نعم. الأطراف تبقى في مكانها أثناء الجري وتتحمّل العرق.' },
      },
      {
        q: { fr: 'Quelle autonomie avec le boîtier ?', en: 'What is the battery life with the case?', ar: 'ما عمر البطارية مع العلبة؟' },
        a: { fr: 'Huit heures dans les oreilles, trente-deux heures en comptant les recharges du boîtier.', en: 'Eight hours in the ears, thirty-two hours including case recharges.', ar: 'ثماني ساعات في الأذن، واثنتان وثلاثون ساعة مع شحن العلبة.' },
      },
    ],
    rating: 4.7,
    reviewCount: 89,
    glow: 'from-violet-400/30',
  },
  {
    slug: 'luma',
    name: 'Luma',
    category: { fr: 'Montre connectée', en: 'Smartwatch', ar: 'ساعة ذكية' },
    card: {
      fr: '7 jours au poignet',
      en: '7 days on the wrist',
      ar: '7 أيام على المعصم',
    },
    tagline: {
      fr: 'L’heure, le pouls et les notifications, une semaine sans charge.',
      en: 'Time, pulse and notifications, a week without charging.',
      ar: 'الوقت والنبض والإشعارات، أسبوع دون شحن.',
    },
    description: {
      fr: 'Montre légère pour le quotidien : podomètre, rythme cardiaque et alertes du téléphone sur le poignet. Le bracelet se change sans outil. Elle tient sept jours en usage normal, la pluie et le lavage des mains compris.',
      en: 'A light watch for every day: step count, heart rate and phone alerts on the wrist. The strap swaps without tools. It lasts seven days in normal use, including rain and hand washing.',
      ar: 'ساعة خفيفة لليوم: عدّاد خطوات ونبض وتنبيهات الهاتف على المعصم. السوار يُبدَّل دون أداة. تدوم سبعة أيام في الاستخدام العادي، مع المطر وغسل اليدين.',
    },
    price: 32000,
    compareAt: 42000,
    images: [
      photo('1546868871-7041f2a55e12'),
      photo('1579586337278-3befd40fd17a', 900),
      photo('1434493789847-2f02dc6ca35d', 900),
      photo('1544117519-31a4b719223d', 900),
    ],
    highlights: [
      { fr: 'Suivi du rythme cardiaque', en: 'Heart-rate tracking', ar: 'تتبّع نبض القلب' },
      { fr: 'Notifications du téléphone', en: 'Phone notifications', ar: 'إشعارات الهاتف' },
      { fr: '7 jours d’autonomie', en: '7-day battery', ar: '7 أيام من البطارية' },
    ],
    specs: [
      { label: { fr: 'Écran', en: 'Display', ar: 'الشاشة' }, value: { fr: '1,4″ toujours allumé', en: '1.4″ always on', ar: '1.4″ دائمة' } },
      { label: { fr: 'Autonomie', en: 'Battery', ar: 'البطارية' }, value: { fr: '7 jours', en: '7 days', ar: '7 أيام' } },
      { label: { fr: 'Eau', en: 'Water', ar: 'الماء' }, value: { fr: 'Pluie et lavage', en: 'Rain and washing', ar: 'مطر وغسل' } },
      { label: { fr: 'Capteurs', en: 'Sensors', ar: 'المستشعرات' }, value: { fr: 'Pouls, pas, sommeil', en: 'Pulse, steps, sleep', ar: 'نبض، خطوات، نوم' } },
    ],
    faq: [
      {
        q: { fr: 'Elle est étanche ?', en: 'Is it waterproof?', ar: 'هل هي مقاومة للماء؟' },
        a: { fr: 'Elle supporte la pluie et le lavage des mains. Elle n’est pas prévue pour la natation.', en: 'It handles rain and hand washing. It is not meant for swimming.', ar: 'تتحمّل المطر وغسل اليدين. ليست مخصّصة للسباحة.' },
      },
      {
        q: { fr: 'Faut-il garder le téléphone ?', en: 'Do I need the phone with me?', ar: 'هل يجب إبقاء الهاتف معي؟' },
        a: { fr: 'L’heure, les pas et le pouls marchent seuls. Les notifications passent par le téléphone à proximité.', en: 'Time, steps and pulse work on their own. Notifications need the phone nearby.', ar: 'الوقت والخطوات والنبض تعمل وحدها. الإشعارات تحتاج الهاتف قريبًا.' },
      },
    ],
    rating: 4.6,
    reviewCount: 74,
    glow: 'from-emerald-400/30',
  },
];

export function showcaseBySlug(slug: string): ShowcaseProduct | undefined {
  return SHOWCASE_PRODUCTS.find((product) => product.slug === slug);
}

export function formatCfa(amount: number): string {
  return new Intl.NumberFormat('fr-FR').format(amount).replace(/[\u202f\u00a0]/g, ' ');
}

export function discountPct(price: number, compareAt: number): number {
  if (compareAt <= price) return 0;
  return Math.round((1 - price / compareAt) * 100);
}
