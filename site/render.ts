// SPDX-License-Identifier: MPL-2.0
import { legal } from './legal.ts';
import { platforms, platformGuide, platformHelp } from './platforms.ts';
import { escapeHTML as e, SOURCE } from './model.ts';
import type { Language } from '../src/types.ts';
import { publicationMetadata, type Publication } from './publication.ts';
export const pages = [
  '',
  'guides',
  'statement',
  'faq',
  'privacy',
  'terms',
  'accessibility',
  'support',
] as const;
export type Page = (typeof pages)[number];
export function selfWidget(lang: Language): string {
  return `<script defer src="/widget/loader.js" crossorigin="anonymous" referrerpolicy="no-referrer" data-aw-language="auto" data-aw-default-language="he" data-aw-color="#67d4ed" data-aw-position="right" data-aw-offset="24" data-aw-statement-url="/${lang}/accessibility/"></script>`;
}
export function helpBlock(lang: Language, contactEmail: string): string {
  const t = (en: string, he: string) => (lang === 'he' ? he : en);
  if (!contactEmail)
    return `<section class="public-help" aria-labelledby="help-title"><h2 id="help-title">${t('Need a hand?', 'צריכים עזרה?')}</h2><p>${t('Ask an installation question or report an accessibility barrier on GitHub. Issues are public. Omit personal and security details. Help is voluntary, without a guaranteed response time.', 'אפשר לשאול על ההתקנה או לדווח על חסם נגישות ב־GitHub. הדיווח פומבי. הימנעו מפרטים אישיים וממידע אבטחתי. העזרה ניתנת בהתנדבות, ללא זמן מענה מובטח.')}</p><a id="help-contact" href="https://github.com/nassielior-cell/Nagish/issues">${t('Visit GitHub Issues', 'לפניות ב־GitHub')}</a></section>`;
  return `<section class="public-help" aria-labelledby="help-title"><h2 id="help-title">${t('Need a hand?', 'צריכים עזרה?')}</h2><p>${t("If you get stuck with installation or setup, feel free to email me and I'll try to help where I can. You can also report an accessibility barrier on this website.", 'נתקעתם בהתקנה או בהגדרה? אפשר לכתוב לי ואנסה לעזור ככל שאוכל. אפשר גם לדווח על חסם נגישות באתר הזה.')}</p><a id="help-contact" href="mailto:${e(contactEmail)}"><bdi>${e(contactEmail)}</bdi></a><p class="hint">${t('I offer this help voluntarily, as time allows, without a guaranteed response time. It covers technical setup, not legal advice, professional accessibility certification or compliance advice.', 'העזרה ניתנת בהתנדבות וככל שהזמן מאפשר, ללא זמן מענה מובטח. היא עוסקת בהתקנה טכנית ואינה ייעוץ משפטי, הסמכת נגישות מקצועית או ייעוץ לעמידה בדרישות נגישות.')}</p></section>`;
}
export function renderPage(
  lang: Language,
  page: Page,
  contactEmail = '',
  publication?: Publication,
): string {
  const t = (en: string, he: string) => (lang === 'he' ? he : en);
  const url = (path: Page) => `/${lang}/${path ? path + '/' : ''}`;
  const titles: Record<Page, string> = {
    '': t('Make room for everyone.', 'מקום לכולם.'),
    guides: t('A small step. A useful addition.', 'צעד קטן. תוספת שימושית.'),
    statement: t('Your accessibility statement, clearly written.', 'הצהרת הנגישות שלכם, בבהירות.'),
    faq: t('Good questions. Clear answers.', 'שאלות טובות. תשובות ברורות.'),
    privacy: t('Privacy, by design.', 'פרטיות כבר מההתחלה.'),
    terms: t('Simple terms for a free tool.', 'תנאים פשוטים לכלי חינמי.'),
    accessibility: t('Accessibility on this website.', 'נגישות באתר הזה.'),
    support: t('Getting help', 'עזרה בהתקנה'),
  };
  const labels: Record<Page, string> = {
    '': t('Generator', 'יצירת קוד'),
    guides: t('Installation', 'התקנה'),
    statement: t('Statement helper', 'יצירת הצהרה'),
    faq: t('FAQ', 'שאלות נפוצות'),
    privacy: t('Privacy', 'פרטיות'),
    terms: t('Terms', 'תנאי שימוש'),
    accessibility: t('Our accessibility', 'הנגישות שלנו'),
    support: t('Help', 'עזרה'),
  };
  const link = (path: Page) =>
    `<a href="${url(path)}"${page === path ? ' aria-current="page"' : ''}>${labels[path]}</a>`;
  const field = (id: string, label: string, control: string, help = '') =>
    `<div class="field"><label for="${id}">${label}</label>${control}${help ? `<p class="hint" id="${id}-help">${help}</p>` : ''}</div>`;
  const select = (id: string, values: [string, string][], help = false) =>
    `<select id="${id}"${help ? ` aria-describedby="${id}-help"` : ''}>${values.map(([v, s]) => `<option value="${v}">${s}</option>`).join('')}</select>`;
  const input = (id: string, type = 'text', more = '') =>
    `<input id="${id}" type="${type}" ${more}>`;
  const copyStatus = `<p id="copy-status" class="hint" role="status" aria-live="polite"></p>`;
  const homeSupport = `<section class="home-support" aria-labelledby="home-support-title"><div><p class="eyebrow">Nagish · MPL-2.0</p><h2 id="home-support-title">${t('Host your own copy', 'אירוח עצמאי')}</h2><p>${t('You can run the generator and widget from your own server. The source includes installation steps and examples.', 'אפשר להפעיל את המחולל ואת הכלי מהשרת שלכם. קוד המקור כולל הוראות התקנה ודוגמאות.')}</p></div><div class="home-support-action"><img width="64" height="64" alt="" src="/assets/reading.svg"><div><a class="primary" href="${SOURCE}" target="_blank" rel="noreferrer noopener">${t('Source on GitHub', 'לקוד ב־GitHub')}</a></div></div></section>`;

  const statementDecision = `<fieldset class="statement-choice"><legend>${t('Accessibility statement', 'הצהרת נגישות')}</legend><p class="hint">${t('Some websites must publish a statement under applicable law. It should describe your website, not just this widget.', 'בחלק מהאתרים קיימת חובה לפרסם הצהרת נגישות לפי הדין החל עליהם. ההצהרה צריכה להתייחס לאתר שלכם, ולא רק לכלי הנגישות.')}</p><label class="check"><input id="statement-existing" name="statement-choice" type="radio" value="existing"><span>${t('I already have an accessibility statement', 'יש לי עמוד הצהרת נגישות')}</span></label><label class="check"><input id="statement-none" name="statement-choice" type="radio" value="none"><span>${t("I don't have one yet / I'm not sure", 'אין לי עדיין הצהרה / אני לא בטוח')}</span></label><div id="statement-existing-fields" hidden>${field('statement-url', t('Statement page address', 'כתובת עמוד ההצהרה'), input('statement-url', 'text', 'dir="ltr" maxlength="2048" disabled aria-describedby="statement-url-help url-error"'), t('Open the statement from your site’s footer and copy its address. Use a path starting with / or a full HTTPS URL. The widget opens it in the same tab. Test it on your own site; we do not automatically verify the destination.', 'פותחים את ההצהרה מתחתית האתר ומעתיקים את כתובתה. משתמשים בנתיב שמתחיל ב־/ או בכתובת HTTPS מלאה. הכפתור בחלונית יפתח את העמוד באותה לשונית. בודקים את הקישור באתר שלכם; אנחנו לא מאמתים את היעד אוטומטית.'))}<p id="url-error" class="error" role="alert"></p></div><div id="statement-none-fields" hidden><p>${t('The widget does not replace a statement. You can prepare a draft with our helper and check what applies to your website.', 'הכלי אינו מחליף הצהרה. אפשר להכין טיוטה בעזרת המחולל שלנו ולבדוק מה נדרש במקרה שלכם.')}</p><a href="${url('statement')}">${t('Prepare a statement draft', 'הכנת טיוטת הצהרה')}</a><label class="check"><input id="statement-acknowledgement" type="checkbox" disabled><span>${t('I understand: install without a statement action. I will check the requirements applicable to my website.', 'הבנתי: מתקינים ללא כפתור הצהרה. אבדוק את הדרישות החלות על האתר שלי.')}</span></label></div><p id="statement-decision-status" class="hint" role="status"></p><p class="hint">${t('Installing the tool does not confirm that your website meets legal requirements.', 'התקנת הכלי אינה מאשרת שהאתר עומד בדרישות החוק.')}</p></fieldset>`;

  let content = '';
  if (page === '')
    content = `<div class="hero"><div><p class="eyebrow">${t('FREE ACCESSIBILITY PREFERENCES', 'העדפות נגישות. פתוח לכולם.')}</p><h1>${titles[page]}</h1><p class="lead">${t('Give visitors more ways to feel at home on your website. Pick a color, try the widget, and make it yours.', 'נותנים למבקרים עוד דרכים להרגיש בנוח באתר שלכם. בוחרים צבע, מנסים את הכלי ומוסיפים לאתר.')}</p><a class="primary" href="#generator">${t('Create your widget', 'ליצירת הכלי שלכם')} <span aria-hidden="true">↙</span></a><p class="hero-note">${t('Always free. No sign-up. No tracking.', 'חינמי לחלוטין. בלי הרשמה. בלי מעקב.')}</p></div><div class="hero-art" aria-hidden="true"><span class="orbit one"></span><span class="orbit two"></span><span class="art-person">✳</span><span class="art-label">${t('A little more comfortable.', 'קצת יותר נוח.')}</span></div></div><div class="benefits"><p><span aria-hidden="true">Aa</span>${t('Reading, your way', 'קוראים בדרך שלכם')}</p><p><span aria-hidden="true">◐</span>${t('Comfortable contrast', 'ניגודיות נוחה')}</p><p><span aria-hidden="true">א / A</span>${t('Hebrew & English', 'עברית ואנגלית')}</p></div>${homeSupport}<section id="generator" class="generator"><div class="section-intro"><p class="eyebrow">${t('A FEW CHOICES. ONE SMALL SNIPPET.', 'כמה בחירות. קוד קצר אחד.')}</p><h2>${t('Make it yours.', 'מתאימים לאתר שלכם.')}</h2><p>${t('Everything you choose stays in this browser.', 'כל מה שתבחרו נשאר בדפדפן הזה.')}</p></div>${platformHelp(lang)}<div class="studio-grid"><form id="widget-form" class="card settings" novalidate><h3><span class="step">01</span> ${t('Choose the details', 'בוחרים את הפרטים')}</h3>${field(
      'widget-language',
      t('Widget language', 'שפת הכלי'),
      select(
        'widget-language',
        [
          ['auto', t('Follow the page language (Auto)', 'לפי שפת העמוד (אוטומטי)')],
          ['he', 'עברית'],
          ['en', 'English'],
        ],
        true,
      ),
      t(
        'Auto follows the language of each page. Visitors can always choose their own.',
        'השפה מתעדכנת לפי שפת כל עמוד. המבקרים תמיד יכולים לבחור שפה בעצמם.',
      ),
    )}${field(
      'default-language',
      t('When the page language is unknown', 'כששפת העמוד אינה ידועה'),
      select('default-language', [
        ['he', 'עברית'],
        ['en', 'English'],
      ]),
    )}<fieldset class="color-field"><legend>${t('Your color', 'הצבע שלכם')}</legend><div class="color-row">${input('color-picker', 'color', 'value="#67d4ed" aria-label="' + t('Choose a color', 'בחירת צבע') + '"')}<div>${field('color-hex', t('HEX color', 'קוד צבע HEX'), input('color-hex', 'text', 'value="#67d4ed" maxlength="7" dir="ltr" spellcheck="false" aria-describedby="color-note color-error"'))}</div></div><div class="palette">${[
      ['#67d4ed', 'Cyan', 'תכלת'],
      ['#8bc7b0', 'Sage', 'מרווה'],
      ['#a99be8', 'Lilac', 'לילך'],
      ['#efb889', 'Apricot', 'משמש'],
      ['#24445a', 'Midnight', 'כחול עמוק'],
    ]
      .map(
        ([c, en, he]) =>
          `<button type="button" data-color="${c}" class="swatch" aria-label="${t(en!, he!)}" aria-pressed="${c === '#67d4ed'}"><span data-swatch="${c}" aria-hidden="true"></span></button>`,
      )
      .join(
        '',
      )}</div><p id="color-note" class="hint">${t('Text, focus and selected states adjust for comfortable contrast.', 'הטקסט, סימון המיקוד והבחירות מותאמים לניגודיות נוחה.')}</p><p id="color-error" class="error" role="alert"></p></fieldset><div class="two-fields">${field(
      'position',
      t('Button side', 'צד הכפתור'),
      select('position', [
        ['left', t('Bottom left', 'למטה משמאל')],
        ['right', t('Bottom right', 'למטה מימין')],
      ]),
    )}${field(
      'offset',
      t('Space from the bottom', 'מרווח מלמטה'),
      select('offset', [
        ['24', t('Standard', 'רגיל')],
        ['72', t('More room', 'מרווח נוסף')],
        ['120', t('Above a bottom bar', 'מעל סרגל תחתון')],
      ]),
    )}</div>${statementDecision}<p class="hint">${t('Later changes are easy: return here, create a new code snippet, and replace the old one.', 'רוצים לשנות משהו בהמשך? חוזרים לכאן, יוצרים קוד חדש ומחליפים את הקוד הקודם.')}</p></form><div class="preview-area"><div class="preview-toolbar"><h3><span class="step">02</span> ${t('Try it out', 'מנסים בעצמכם')}</h3><div class="preview-options">${field(
      'preview-size',
      t('View', 'תצוגה'),
      select('preview-size', [
        ['desktop', t('Desktop', 'מחשב')],
        ['mobile', t('Mobile', 'נייד')],
      ]),
    )}${field(
      'preview-language',
      t('Page language', 'שפת העמוד'),
      select('preview-language', [
        ['he', 'עברית'],
        ['en', 'English'],
      ]),
    )}</div></div><div class="preview-frame-wrap"><iframe id="preview" src="/preview/" title="${t('Interactive widget preview', 'תצוגה מקדימה אינטראקטיבית של הכלי')}" sandbox="allow-scripts allow-same-origin" referrerpolicy="no-referrer"></iframe></div><div class="preview-actions"><button id="open-preview" type="button">${t('Open panel', 'פתיחת החלונית')}</button><button id="close-preview" type="button">${t('Show button', 'הצגת הכפתור')}</button></div><p id="preview-status" class="hint" role="status">${t('This is the actual widget. Try the reading preferences inside the preview.', 'זהו הכלי עצמו. אפשר לנסות את העדפות הקריאה בתוך התצוגה.')}</p></div></div><div class="installation card"><div><h3><span class="step">03</span> ${t('One copy. You’re ready.', 'מעתיקים. ומוכנים.')}</h3><p>${t('Add this code once across your website.', 'מוסיפים את הקוד פעם אחת לכל האתר.')}</p><a href="${url('guides')}">${t('See your platform’s guide', 'להוראות ההתקנה בפלטפורמה שלכם')} <span aria-hidden="true">↗</span></a></div><div class="code-area"><label for="installation-code" class="sr-only">${t('Installation code', 'קוד התקנה')}</label><textarea id="installation-code" readonly dir="ltr" rows="6" spellcheck="false"></textarea><button class="primary" id="copy-code" type="button">${t('Copy code', 'העתקת קוד')}</button>${copyStatus}</div></div></section><aside class="honest-note"><strong>${t('A useful aid. Part of a bigger picture.', 'כלי שימושי. חלק מתמונה רחבה יותר.')}</strong><p>${e(legal(lang).short)}</p><p>${e(legal(lang).responsibility)}</p><p>${e(legal(lang).liability)}</p></aside>`;
  if (page === 'statement') {
    const rows: [string, string, string, string][] = [
      [
        'organization',
        t('Organization or site name', 'שם הארגון או האתר'),
        'text',
        t('Required: identify the website or organization.', 'חובה: מזהים את האתר או הארגון.'),
      ],
      [
        'target',
        t('Accessibility target or standard', 'יעד הנגישות או התקן'),
        'text',
        t(
          'Professional verification required. Israeli SI 5568 and WCAG are distinct references.',
          'נדרש אימות מקצועי. ת״י 5568 ו־WCAG הם מקורות שונים.',
        ),
      ],
      [
        'measures',
        t('Measures implemented', 'התאמות שבוצעו'),
        'textarea',
        t('Only verified measures; one per line.', 'רק התאמות שאומתו; אחת בכל שורה.'),
      ],
      [
        'limitations',
        t('Known limitations and alternatives', 'מגבלות ידועות וחלופות'),
        'textarea',
        t(
          'Describe barriers honestly, with available alternatives.',
          'מתארים חסמים בכנות, עם חלופות זמינות.',
        ),
      ],
      [
        'evidence',
        t('Assessment details', 'פרטי בדיקת הנגישות'),
        'textarea',
        t(
          'Professional verification: scope, method, report and date. Leave blank if unassessed.',
          'אימות מקצועי: היקף, שיטה, דוח ותאריך. אם לא בוצעה בדיקה, משאירים ריק.',
        ),
      ],
      [
        'environments',
        t('Tested browsers and assistive technologies', 'דפדפנים וטכנולוגיות מסייעות שנבדקו'),
        'textarea',
        t('Owner-supplied fact; one per line.', 'מידע עובדתי של בעלי האתר; אחד בכל שורה.'),
      ],
      ['contact-name', t('Contact person', 'איש או אשת קשר'), 'text', ''],
      [
        'contact-email',
        t('Email', 'דוא״ל'),
        'email',
        t(
          'Supply a real owner email or phone for accessibility feedback. A contact name alone is insufficient.',
          'מוסיפים דוא״ל או טלפון אמיתי של בעלי האתר לפניות נגישות. שם איש קשר לבדו אינו מספיק.',
        ),
      ],
      [
        'contact-phone',
        t('Phone', 'טלפון'),
        'tel',
        t(
          'Optional when a valid email is supplied. Include 7–15 digits, with an optional + country code.',
          'לא חובה כשנמסר דוא״ל תקין. מזינים 7–15 ספרות, עם אפשרות ל־+ וקידומת מדינה.',
        ),
      ],
      [
        'physical',
        t('Physical accessibility arrangements (if relevant)', 'הסדרי נגישות פיזיים (אם רלוונטי)'),
        'textarea',
        t(
          'Describe the actual service location and accessible journey; one item per line.',
          'מתארים את מקום השירות ואת הדרך הנגישה בפועל; פריט בכל שורה.',
        ),
      ],
      ['updated', t('Last reviewed', 'תאריך בדיקה אחרונה'), 'date', ''],
    ];
    content = `<div class="page-intro"><p class="eyebrow">${t('WORDS THAT MATCH THE FACTS', 'מילים שמתאימות לעובדות')}</p><h1>${titles[page]}</h1><p class="lead">${t('A starting point for the page on your own website. Your information stays here, in your browser.', 'נקודת פתיחה לעמוד באתר שלכם. המידע שלכם נשאר כאן, בדפדפן.')}</p></div><aside class="honest-note"><p>${e(legal(lang).short)}</p><p>${e(legal(lang).statement)}</p><p>${e(legal(lang).jurisdiction)}</p><p><a href="https://www.w3.org/WAI/planning/statements/">${t('W3C statement guidance', 'הנחיות W3C להצהרה')}</a> · <a href="https://www.gov.il/he/pages/website_accessibility">${t('Israeli Commission guidance', 'הנחיות נציבות שוויון זכויות')}</a></p></aside><div class="statement-grid"><form id="statement-form" class="card" novalidate><p id="statement-error" class="error" role="alert"></p>${field(
      'statement-language',
      t('Output language', 'שפת ההצהרה'),
      select(
        'statement-language',
        lang === 'he'
          ? [
              ['he', 'עברית'],
              ['en', 'English'],
            ]
          : [
              ['en', 'English'],
              ['he', 'עברית'],
            ],
      ),
    )}${rows.map(([id, label, type, help]) => field(id, label, type === 'textarea' ? `<textarea id="${id}" rows="3" maxlength="${id === 'evidence' ? 500 : 20019}"${help ? ` aria-describedby="${id}-help"` : ''}></textarea>` : input(id, type, `maxlength="500"${help ? ` aria-describedby="${id}-help"` : ''}${['email', 'tel'].includes(type) ? ' dir="ltr"' : ''}`), help)).join('')}</form><div class="statement-result"><p id="statement-completeness" class="hint" role="status"></p><h2>${t('Your draft', 'טיוטת ההצהרה שלכם')}</h2><iframe id="statement-preview" title="${t('Generated statement preview', 'תצוגה מקדימה של ההצהרה')}" sandbox="" referrerpolicy="no-referrer"></iframe><label for="statement-code">${t('HTML for your statement page', 'HTML לעמוד ההצהרה')}</label><textarea id="statement-code" readonly dir="ltr" rows="8" spellcheck="false"></textarea><button disabled id="copy-statement" class="primary" type="button">${t('Copy HTML', 'העתקת HTML')}</button>${copyStatus}<p class="hint">${t('Use an HTML block or the page editor’s source view. Some platforms remove unsupported markup; this output contains no scripts or styles. Check the saved page and add a prominent link to it.', 'משתמשים בבלוק HTML או בתצוגת הקוד של עורך העמוד. חלק מהפלטפורמות מסירות קוד שאינו נתמך; הפלט הזה אינו מכיל סקריפטים או עיצוב. בודקים את העמוד השמור ומוסיפים אליו קישור בולט.')}</p><a href="${url('guides')}">${labels.guides}</a></div></div>`;
  }
  if (page === 'guides') {
    content = `<div class="page-intro"><h1>${titles[page]}</h1><p class="lead">${t('One shared script. Choose your platform below. Interface labels can vary by version and plan.', 'סקריפט משותף אחד. בוחרים את הפלטפורמה למטה. שמות האפשרויות משתנים לפי גרסה ותוכנית.')}</p><a class="primary" href="${url('')}">${t('Create installation code', 'ליצירת קוד התקנה')}</a></div><aside class="honest-note"><p>${e(legal(lang).short)}</p><p>${e(legal(lang).responsibility)}</p><p>${e(legal(lang).liability)}</p></aside><div class="guide-grid">${platforms.map(([id, name]) => `<section class="card" id="guide-${id}"><h2 dir="auto">${name}</h2>${platformGuide(lang, id)}<a href="${url('')}?platform=${id}#generator">${t('Create ready-to-paste code / file', 'ליצירת קוד או קובץ מוכנים להתקנה')}</a></section>`).join('')}</div><section class="card checklist"><h2>${t('Test my installation', 'בדיקת ההתקנה שלי')}</h2><p>${t('Use this optional checklist on your own site in a private browser window. We do not crawl your site.', 'משתמשים ברשימה האופציונלית באתר שלכם בחלון גלישה פרטית. אנחנו לא סורקים את האתר.')}</p>${[t('The button appears on the homepage and a second page.', 'הכפתור מופיע בדף הבית ובעמוד נוסף.'), t('It stays visible while scrolling, and clears the cart and mobile menu.', 'הוא נשאר גלוי בגלילה ואינו מכסה את הסל והתפריט בנייד.'), t('Tab reaches it. Enter opens the panel. Escape closes it.', 'Tab מגיע אליו. Enter פותח את החלונית. Escape סוגר אותה.'), t('Hebrew and English follow the page until you make a manual selection.', 'עברית ואנגלית מתעדכנות לפי העמוד עד לבחירה ידנית.'), t('Text preferences work. Reset restores the page.', 'העדפות הטקסט פועלות. איפוס מחזיר את העמוד למצבו הקודם.'), t('If configured, the statement action opens your own page. Otherwise it is absent; the widget does not replace a statement.', 'אם הוגדר קישור הצהרה, הוא פותח את העמוד שלכם. אחרת הכפתור אינו מוצג; הכלי אינו מחליף הצהרה.'), t('The page, forms and cart work with the script blocked.', 'העמוד, הטפסים והסל פועלים כשהסקריפט חסום.'), t('Review image descriptions, field labels, low-contrast text and the complete checkout flow in your website editor. Display preferences cannot repair missing content or every host defect.', 'בודקים בעורך האתר תיאורי תמונות, תוויות שדות, טקסט בעל ניגודיות נמוכה ואת תהליך התשלום המלא. העדפות תצוגה אינן מתקנות תוכן חסר או כל ליקוי באתר.')].map((label, i) => `<label class="check"><input type="checkbox" id="check-${i}"><span>${label}</span></label>`).join('')}</section>`;
  }
  if (page === 'faq') {
    const items = [
      [
        t('Do I need a statement to install the widget?', 'צריך הצהרה כדי להתקין את הכלי?'),
        t(
          'Choose an existing statement and supply its URL, or acknowledge installation without a statement action. Some sites must publish a statement under applicable law. The helper creates an owner-reviewed draft; the widget does not determine exemptions or replace a statement.',
          'בוחרים הצהרה קיימת ומוסיפים כתובת, או מאשרים התקנה ללא כפתור הצהרה. בחלק מהאתרים קיימת חובה לפרסם הצהרה לפי הדין החל. המחולל מכין טיוטה לבדיקת בעלי האתר; הכלי אינו קובע פטורים ואינו מחליף הצהרה.',
        ),
      ],
      [
        t('Is it really free?', 'האם הכלי באמת חינמי?'),
        t(
          'Yes. All features are available without payment, registration or expiry.',
          'כן. כל האפשרויות זמינות ללא תשלום, הרשמה או תפוגה.',
        ),
      ],
      [
        t(
          'Does it make my website legally compliant?',
          'האם הכלי הופך את האתר לעומד בדרישות החוק?',
        ),
        t(
          'No. This technical aid is not legal advice or legal/professional certification and gives no WCAG or legal compliance guarantee. Laws and exemptions vary by jurisdiction, organization and service, and change over time. Owners must determine applicable requirements, review their underlying site and seek professional/legal advice when needed.',
          'לא. זהו עזר טכני, ולא ייעוץ משפטי או אישור משפטי או מקצועי, ואין בו הבטחה לעמידה ב־WCAG או בדין. חובות ופטורים משתנים לפי הדין המקומי, הארגון והשירות, וגם עם הזמן. בעלי האתר אחראים לברר את הדרישות החלות, לבדוק את האתר עצמו ולפנות לייעוץ מקצועי או משפטי כשנדרש.',
        ),
      ],
      [
        t('How do I change the color later?', 'איך משנים את הצבע בהמשך?'),
        t(
          'Return to the generator, choose your new settings and replace the previous snippet. Ordinary software fixes are delivered through the stable loader without replacing your code.',
          'חוזרים ליוצר הקוד, בוחרים הגדרות חדשות ומחליפים את הקוד הקודם. תיקוני תוכנה רגילים מגיעים דרך הטוען הקבוע, ללא החלפת הקוד שלכם.',
        ),
      ],
      [
        t('How does Auto language work?', 'איך פועלת השפה האוטומטית?'),
        t(
          'It reads the page’s HTML language, including changes without reload. Hebrew and English are supported. Unknown languages use your selected fallback. A visitor’s manual choice takes priority and is remembered locally. Reset clears that choice.',
          'הכלי קורא את שפת ה־HTML בעמוד, כולל שינויים ללא טעינה מחדש. עברית ואנגלית נתמכות. שפה לא מוכרת משתמשת בברירת המחדל שבחרתם. בחירה ידנית של המבקר קודמת ונשמרת מקומית. איפוס מוחק אותה.',
        ),
      ],
      [
        t('Does it track visitors?', 'האם הכלי עוקב אחרי מבקרים?'),
        t(
          'We include no analytics, identifiers or tracking cookies. Widget preferences stay locally in the visitor’s browser. Hosting providers may keep ordinary operational and security request logs.',
          'אין בכלי אנליטיקה, מזהים או עוגיות מעקב. העדפות הכלי נשמרות מקומית בדפדפן המבקר. ספקי אירוח עשויים לשמור רישומי בקשות תפעוליים ואבטחתיים רגילים.',
        ),
      ],
      [
        t('Which platforms and browsers are supported?', 'אילו פלטפורמות ודפדפנים נתמכים?'),
        t(
          'The runtime is independent of frameworks. HTML, ecommerce-style, WordPress-style, React and Next.js fixtures are tested in Chromium, Firefox and WebKit CI. Installation guides cover Shopify, WordPress, Wix and Webflow; their hosted integrations need site-specific review. Native Safari and real hosted-site integrations require separate checks.',
          'הכלי אינו תלוי במסגרת פיתוח. דוגמאות HTML, מסחר, WordPress, React ו־Next.js נבדקות ב־Chromium, Firefox ו־WebKit ב־CI. מדריכי ההתקנה כוללים Shopify, WordPress, Wix ו־Webflow; שילוב באתר אמיתי דורש בדיקה פרטנית. Safari מקורי ושילוב באתרים אמיתיים דורשים בדיקות נפרדות.',
        ),
      ],
      [
        t('Can it always appear above every window?', 'האם הוא תמיד מופיע מעל כל חלון?'),
        t(
          'It floats above ordinary page content using the browser’s top layer where available. Fullscreen, native browser UI and later top-layer dialogs can take priority. Review conflicts with other floating controls on your site.',
          'הוא צף מעל תוכן רגיל בעזרת השכבה העליונה של הדפדפן כשהיא זמינה. מסך מלא, ממשק הדפדפן וחלוניות מאוחרות בשכבה העליונה עשויים לקבל קדימות. בודקים התנגשויות עם כפתורים צפים אחרים באתר.',
        ),
      ],
    ];
    content = `<div class="page-intro"><h1>${titles[page]}</h1></div><div class="faq-list">${items.map(([q, a]) => `<details class="card"><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>`;
  }
  if (page === 'support')
    content = `<div class="page-intro"><h1>${titles[page]}</h1><p class="lead">${t('Choose your platform to see installation steps. Try the widget on a test page before adding it to your site.', 'בחרו את הפלטפורמה שלכם לקבלת הוראות התקנה. נסו את הכלי בדף בדיקה לפני התקנה באתר שלכם.')}</p><p>${link('guides')} · ${link('faq')}</p></div>${homeSupport}`;
  if (['privacy', 'terms', 'accessibility'].includes(page)) {
    const blocks =
      page === 'privacy'
        ? [
            [
              t('What stays in your browser', 'מה נשאר בדפדפן שלכם'),
              t(
                'Color, position, language, statement addresses and draft statement text are processed in this browser. They are not uploaded to an application backend. The public site remembers an explicit site language choice (aw:public-language:v1) and your own accessibility preferences (aw:prefs:v1:local) and optional panel language (aw:language:v1) in this browser’s localStorage. Reset All clears accessibility preferences. The generator preview is separate: its settings and statement drafts stay in memory and disappear when you leave or reload.',
                'צבע, מיקום, שפה, כתובות הצהרה וטיוטת ההצהרה מעובדים בדפדפן הזה. הם אינם מועלים לשרת יישום. האתר הציבורי זוכר בחירת שפה מפורשת (aw:public-language:v1) ואת העדפות הנגישות שלכם (aw:prefs:v1:local) ואת שפת החלונית שבחרתם (aw:language:v1) ב־localStorage של הדפדפן הזה. איפוס כל ההעדפות מוחק את העדפות הנגישות. התצוגה המקדימה נפרדת: ההגדרות שלה וטיוטות ההצהרה נשמרות בזיכרון ונמחקות בעזיבה או בטעינה מחדש.',
              ),
            ],
            [
              t('The installed widget', 'הכלי המותקן'),
              t(
                'Only accessibility display preferences (aw:prefs:v1:local) and a manual language choice (aw:language:v1) are stored on the host site’s origin. Reset removes them. There are no visitor identifiers, accounts, analytics, optional cookies or fingerprinting. A preview does not persist preferences.',
                'רק העדפות תצוגה לנגישות (aw:prefs:v1:local) ובחירת שפה ידנית (aw:language:v1) נשמרות במקור האתר המארח. איפוס מסיר אותן. אין מזהי מבקרים, חשבונות, אנליטיקה, עוגיות אופציונליות או יצירת טביעת אצבע. התצוגה המקדימה אינה שומרת העדפות.',
              ),
            ],
            [
              t('Questions and feedback', 'שאלות ומשוב'),
              t(
                'Posting a GitHub issue is optional and public. GitHub processes your account information under its own terms. Omit private information.',
                'פנייה דרך GitHub אינה חובה והיא פומבית. פרטי החשבון כפופים לתנאי GitHub. יש להימנע ממסירת מידע פרטי.',
              ),
            ],
            [
              t('Hosting and external links', 'אירוח וקישורים חיצוניים'),
              t(
                'Browsers request public files from our hosting/CDN provider. Providers may maintain ordinary operational or security logs, including IP addresses. We do not intentionally collect configuration or preference data.',
                'הדפדפן מבקש קבצים ציבוריים מספק האירוח או ה־CDN שלנו. ספקים עשויים לנהל רישומים תפעוליים או אבטחתיים רגילים, כולל כתובות IP. איננו אוספים במכוון נתוני הגדרות או העדפות.',
              ),
            ],
          ]
        : page === 'terms'
          ? [
              [t('A technical accessibility aid', 'כלי עזר טכני לנגישות'), legal(lang).short],
              [
                t('Your jurisdiction and circumstances', 'הדין המקומי והנסיבות שלכם'),
                legal(lang).jurisdiction,
              ],
              [
                t('The website owner’s responsibility', 'אחריות בעלי האתר'),
                legal(lang).responsibility,
              ],
              [t('Generated statement drafts', 'טיוטות הצהרה שנוצרו'), legal(lang).statement],
              [
                t('Availability, warranties and responsibility', 'זמינות, אחריות וחבות'),
                legal(lang).liability,
              ],
            ]
          : [
              [
                t('Our commitment and approach', 'המחויבות והגישה שלנו'),
                t(
                  legal(lang).commitment +
                    ' We aim for WCAG 2.2 AA as an engineering target. Semantic pages, labelled native controls, visible keyboard focus, RTL/LTR, responsive reflow and reduced motion are built in. The widget is an optional aid; the site does not rely on it for basic access.',
                  legal(lang).commitment +
                    ' אנחנו מכוונים ל־WCAG 2.2 AA כיעד הנדסי. האתר כולל מבנה סמנטי, פקדים עם תוויות, מיקוד מקלדת גלוי, RTL/LTR, התאמה לרוחב מסך ותנועה מופחתת. הכלי הוא עזר אופציונלי; הגישה הבסיסית לאתר אינה תלויה בו.',
                ),
              ],
              [
                t('Review scope and limits', 'היקף הבדיקה ומגבלותיה'),
                t(
                  'Automated axe checks and keyboard, responsive layout, enlarged text and visual reviews cover the generator, statement helper and public pages. Exact evidence and browser limitations are recorded in the project delivery report. Automated checks do not certify conformance. Native browser zoom, Safari, physical mobile devices and a full assistive-technology assessment are not yet verified.',
                  'בדיקות axe אוטומטיות ובדיקות מקלדת, התאמה לרוחב מסך, הגדלת טקסט ותצוגה מכסות את יוצר הקוד, עזר ההצהרה והעמודים הציבוריים. הראיות המדויקות ומגבלות הדפדפנים מתועדות בדוח המסירה של הפרויקט. בדיקות אוטומטיות אינן אישור לעמידה בתקן. הגדלה מקורית בדפדפן, Safari מקורי, מכשירי נייד פיזיים ובדיקה מלאה בטכנולוגיות מסייעות טרם אומתו.',
                ),
              ],
              [
                t('Report a barrier', 'דיווח על חסם'),
                t(
                  contactEmail
                    ? legal(lang).feedback +
                        ' Use the public email below to report an accessibility barrier on this website, request an alternative, or ask for help with technical installation or setup. Include the page and steps if you can, without personal or payment information. Help is voluntary, with no guaranteed response time, and does not provide legal opinions, professional accessibility certification or compliance advice.'
                    : 'Use the GitHub link below to report a barrier. Include the page and steps without personal details.',
                  contactEmail
                    ? legal(lang).feedback +
                        ' בכתובת הציבורית למטה אפשר לדווח על חסם נגישות באתר הזה, לבקש חלופה או עזרה בהתקנה ובהגדרה טכנית. רצוי לציין עמוד ושלבים, ללא מידע אישי או פרטי תשלום. העזרה ניתנת בהתנדבות, ללא זמן מענה מובטח, ואינה חוות דעת משפטית, הסמכת נגישות מקצועית או ייעוץ לעמידה בדרישות נגישות.'
                    : 'לדיווח על חסם השתמשו בקישור ל־GitHub בהמשך. ציינו את העמוד ואת שלבי השחזור ללא פרטים אישיים.',
                ),
              ],
            ];
    content = `<div class="page-intro"><h1>${titles[page]}</h1><p class="hint">${t('Last reviewed: 26 December 2026', 'נבדק לאחרונה: 26 בדצמבר 2026')}</p></div><div class="prose">${blocks.map(([heading, body]) => `<section><h2>${heading}</h2><p>${body}</p></section>`).join('')}${page === 'accessibility' && contactEmail ? `<p><a id="accessibility-contact" href="mailto:${e(contactEmail)}">${t('Email accessibility feedback', 'פנייה בנושא נגישות בדוא״ל')} · <bdi>${e(contactEmail)}</bdi></a></p>` : ''}</div>`;
  }
  return `<!doctype html><html lang="${lang}" dir="${lang === 'he' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${t('Free, private accessibility preferences for your website. Configure, preview and copy.', 'העדפות נגישות חינמיות ופרטיות לאתר שלכם. מתאימים, מנסים ומעתיקים.')}"/><title>${titles[page]} · ${t('Nagish', 'נגיש')}</title><link rel="stylesheet" href="/assets/site.css">${publicationMetadata(lang, page, publication)}<script defer src="/assets/${page === '' ? 'site' : page === 'statement' ? 'statement' : 'navigation'}.js"></script>${selfWidget(lang)}</head><body data-page="${page}"><a class="skip-link" href="#main">${t('Skip to content', 'דילוג לתוכן')}</a><header class="site-header"><a class="brand" href="${url('')}" aria-label="${t('Nagish home', 'נגיש — דף הבית')}"><span class="brand-mark" aria-hidden="true">✳</span><span>${t('nagish', 'נגיש')}<small>${t('a little more open', 'קצת יותר פתוח')}</small></span></a><nav aria-label="${t('Main navigation', 'ניווט ראשי')}">${link('guides')}${link('statement')}${link('faq')}</nav><a class="language-link" id="public-language" href="/${lang === 'he' ? 'en' : 'he'}/${page ? page + '/' : ''}" lang="${lang === 'he' ? 'en' : 'he'}" dir="${lang === 'he' ? 'ltr' : 'rtl'}">${lang === 'he' ? 'English' : 'עברית'} <span aria-hidden="true">◎</span></a></header><main id="main" tabindex="-1">${content}<noscript><p class="honest-note">${t('JavaScript is needed to generate and preview code. Guides and information pages remain available.', 'JavaScript נדרש ליצירת קוד ולתצוגה מקדימה. המדריכים ועמודי המידע זמינים גם בלעדיו.')}</p></noscript></main><footer class="site-footer">${helpBlock(lang, contactEmail)}<div><strong>${t('A little more open. For everyone.', 'קצת יותר פתוח. בשביל כולם.')}</strong><p>${t('Free tools, thoughtful defaults.', 'כלים חינמיים. בחירות עם מחשבה.')}</p></div><nav aria-label="${t('Footer navigation', 'ניווט בתחתית האתר')}">${pages.map(link).join('')}</nav><p class="footer-note">${t('An accessibility aid, with no claim of certification.', 'כלי עזר לנגישות, ללא טענה לאישור או להסמכה.')}<br>© 2026 Elior Nassi · <a href="${SOURCE}">${t('Source', 'קוד מקור')}</a> · <a href="https://www.mozilla.org/MPL/2.0/">MPL-2.0</a></p></footer></body></html>`;
}
