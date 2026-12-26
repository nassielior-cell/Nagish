// SPDX-License-Identifier: MPL-2.0
import type { Language } from '../src/types.ts';
export function legal(language: Language) {
  const t = (en: string, he: string) => (language === 'he' ? he : en);
  return {
    commitment: t(
      'We work to improve the accessibility of this website and aim to meet the accessibility requirements applicable to it.',
      'אנו פועלים לשיפור נגישות האתר ושואפים להתאים אותו לדרישות הנגישות החלות עליו.',
    ),
    feedback: t(
      'If you encounter an accessibility barrier, please contact us. We will review the issue and make reasonable efforts to resolve it or provide an accessible alternative as promptly as possible.',
      'אם נתקלתם בקושי בשימוש באתר או ברכיב שאינו נגיש עבורכם, נשמח שתפנו אלינו. נבחן את הפנייה ונעשה מאמץ לטפל בבעיה או להציע חלופה נגישה בהקדם האפשרי.',
    ),
    short: t(
      'A free display preferences tool. Installation offers no certification, legal advice or guarantee of WCAG or legal compliance in Israel or elsewhere.',
      'כלי עזר טכני חינמי להעדפות תצוגה ונגישות. הוא אינו ייעוץ משפטי או אישור משפטי או מקצועי, ואינו מבטיח עמידה ב־WCAG, בדין הישראלי או בדרישות של כל מדינה אחרת. התקנה לבדה אינה מוכיחה עמידה בדרישות.',
    ),
    jurisdiction: t(
      'Laws, standards, exemptions and obligations vary by country, state or region, business type, organization size, service type, website characteristics and applicable local law, and may change over time. This tool cannot automatically determine which requirements apply to your website.',
      'חוקים, תקנים, פטורים וחובות משתנים לפי מדינה או אזור, סוג העסק, גודל הארגון, סוג השירות, מאפייני האתר והדין המקומי החל, ועשויים להשתנות עם הזמן. הכלי אינו יכול לקבוע אוטומטית אילו דרישות חלות על האתר שלכם.',
    ),
    responsibility: t(
      'The website owner is responsible for identifying applicable laws and standards, reviewing the underlying website and its content and journeys, and fixing accessibility barriers at the source. Test your site again after installation. Obtain appropriate professional or legal accessibility advice when needed.',
      'באחריות בעלי האתר לברר אילו חוקים ותקנים חלים עליו, לבדוק את נגישות האתר עצמו, התוכן והתהליכים ולתת מענה לחסמים בקוד המקור ובתוכן. בדקו שוב את האתר לאחר ההתקנה. כשנדרש, פונים לייעוץ מתאים של אנשי מקצוע בנגישות או לייעוץ משפטי.',
    ),
    statement: t(
      'Draft for owner review, based on owner-supplied facts. Review the proposed commitment before adopting it. This helper gives no legal approval or compliance guarantee. Before publication, verify applicable requirements, target standard, assessment evidence, measures, limitations, arrangements and review date with appropriate professional/legal help. Empty optional sections are omitted; omission does not establish that they are irrelevant.',
      'טיוטה לבדיקת בעלי האתר, המבוססת על עובדות שמסרו. בודקים את נוסח ההתחייבות המוצע לפני אימוצו. העזר אינו נותן אישור משפטי או הבטחה לעמידה בדרישות. לפני פרסום מאמתים את הדרישות החלות, התקן, ראיות הבדיקה, ההתאמות, המגבלות, ההסדרים ותאריך הבדיקה, בעזרת אנשי מקצוע או ייעוץ משפטי לפי הצורך. סעיפים אופציונליים ריקים מושמטים; השמטתם אינה מוכיחה שאינם רלוונטיים.',
    ),
    liability: t(
      'Site owners and visitors take responsibility for installation and use under applicable law. We cannot promise compatibility with every site or visitor, continuous availability or protection against claims. Installation does not automatically transfer the site owner’s legal responsibilities to the developer. Nothing here limits rights or liability where the law prohibits it.',
      'ההתקנה והשימוש באחריות בעלי האתר והמשתמשים בכפוף לדין החל. אין הבטחה להתאמה לכל אתר או משתמש, לזמינות רציפה או להגנה מפני תביעות. ההתקנה אינה מעבירה אוטומטית את האחריות המשפטית של בעל האתר למפתח. אין בתנאים אלה הגבלה של זכויות או חבות כשהדין אוסר עליה.',
    ),
  };
}
