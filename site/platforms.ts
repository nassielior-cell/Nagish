// SPDX-License-Identifier: MPL-2.0
import type { Language } from '../src/types.ts';
import { escapeHTML as e } from './model.ts';

export const platforms = [
  ['shopify', 'Shopify'],
  ['wordpress', 'WordPress'],
  ['wix', 'Wix'],
  ['webflow', 'Webflow'],
  ['html', 'HTML'],
  ['react', 'React'],
  ['next', 'Next.js'],
] as const;
export type Platform = (typeof platforms)[number][0];

export function platformGuide(lang: Language, platform: Platform): string {
  const t = (en: string, he: string) => (lang === 'he' ? he : en);
  const commonFind = t(
    'Check the footer of your public website for “Accessibility statement”. ',
    'מחפשים בתחתית האתר הציבורי קישור ל״הצהרת נגישות״. ',
  );
  const commonURL = t(
    'Open the published statement, copy the full HTTPS address from the browser address bar, and paste it into “Statement page address” in the generator. Use the public page, not an editor or preview address. Check it opens without signing in.',
    'פותחים את ההצהרה שפורסמה, מעתיקים משורת הכתובת בדפדפן את כתובת ה־HTTPS המלאה ומדביקים בשדה ״כתובת עמוד ההצהרה״ במחולל. משתמשים בעמוד הציבורי, ולא בכתובת העורך או התצוגה המקדימה. בודקים שהוא נפתח בלי להתחבר לחשבון.',
  );
  const commonVerify = t(
    'Open the homepage and another page in a private window, also on mobile. Check one launcher, Tab / Enter / Escape, readable text, Reset, forms and the statement link if selected. On narrow screens the launcher is a 52px accessibility icon. Choose a clear side and increase bottom spacing above sticky purchase/navigation bars; regenerate and replace the complete code if needed. Test actual taps after scrolling. Arbitrary floating controls can still overlap.',
    'פותחים את דף הבית ועמוד נוסף בחלון פרטי, גם בנייד. בודקים כפתור אחד, Tab / Enter / Escape, קריאת טקסט, איפוס, טפסים וקישור ההצהרה אם נבחר. במסך צר הכפתור הוא סמל נגישות בגודל 52 פיקסלים. בוחרים צד פנוי ומגדילים את המרווח מלמטה מעל סרגל רכישה או ניווט קבוע; אם צריך, יוצרים ומחליפים את הקוד המלא. בודקים לחיצות אמיתיות אחרי גלילה. פקדים צפים אחרים עדיין עשויים לחפוף.',
  );
  const guides: Record<
    Platform,
    {
      find: string;
      create: string;
      install: string;
      verify?: string;
      note: string;
      sources: [string, string][];
    }
  > = {
    shopify: {
      find: t(
        'In the admin, check Online Store → Pages for an existing statement.',
        'בניהול החנות בודקים ב־Online Store → Pages אם כבר יש עמוד הצהרה.',
      ),
      create: t(
        'Online Store → Pages → Add page. Add your owner-reviewed statement, select Visible when ready, and Save. Link the published page from your site navigation or footer.',
        'Online Store → Pages → Add page. מוסיפים הצהרה שבעלי האתר בדקו, בוחרים Visible כשהיא מוכנה ושומרים ב־Save. מקשרים לעמוד שפורסם מהתפריט או מתחתית האתר.',
      ),
      install: t(
        'Online Store → Themes: duplicate the current theme using its actions menu → Duplicate. On that unpublished copy, actions → Edit code → layout/theme.liquid. Paste the complete generated HTML code once, immediately before </body>, and Save. Preview the draft first.',
        'Online Store → Themes: משכפלים את ערכת העיצוב הנוכחית דרך תפריט הפעולות → Duplicate. בעותק שלא פורסם בוחרים פעולות → Edit code → layout/theme.liquid. מדביקים את קוד ה־HTML המלא שנוצר פעם אחת, מיד לפני </body>, ושומרים ב־Save. בודקים תחילה בתצוגה מקדימה של הטיוטה.',
      ),
      verify: t(
        'In the draft preview, also check collection cards, a product and cart before deciding to publish the theme.',
        'בתצוגת הטיוטה בודקים גם כרטיסי קולקציה, מוצר וסל לפני שמחליטים לפרסם את ערכת העיצוב.',
      ),
      note: t(
        'This covers the online-store theme, not checkout or customer-account extensions. Trial themes may restrict code editing.',
        'ההתקנה חלה על ערכת העיצוב של החנות המקוונת, ולא על הרחבות התשלום או חשבון הלקוח. ערכות עיצוב בתקופת ניסיון עשויות להגביל עריכת קוד.',
      ),
      sources: [
        ['Pages', 'https://help.shopify.com/en/manual/online-store/add-edit-pages'],
        [
          'Duplicate',
          'https://help.shopify.com/en/manual/online-store/themes/managing-themes/duplicating-themes',
        ],
        [
          'Edit code',
          'https://help.shopify.com/en/manual/online-store/themes/customizing-themes/edit-code/edit-theme-code',
        ],
      ],
    },
    wordpress: {
      find: t(
        'In the dashboard, check Pages → All Pages.',
        'בלוח הבקרה בודקים ב־Pages → All Pages.',
      ),
      create: t(
        'Pages → Add New. Enter your reviewed statement in the page editor and Publish as a public page. Labels may differ in your editor or language.',
        'Pages → Add New. מזינים בעורך העמוד הצהרה שנבדקה ומפרסמים ב־Publish כעמוד ציבורי. השמות עשויים להשתנות לפי העורך והשפה.',
      ),
      install: t(
        'One documented option is the WPCode “Insert Headers and Footers” plugin. After your administrator installs and activates it, open Code Snippets → Header & Footer, paste the complete generated HTML code once in Footer, then Save Changes. Test in staging first.',
        'אפשרות מתועדת היא התוסף WPCode בשם Insert Headers and Footers. אחרי שמנהל האתר מתקין ומפעיל אותו, פותחים Code Snippets → Header & Footer, מדביקים פעם אחת ב־Footer את קוד ה־HTML המלא שנוצר ושומרים ב־Save Changes. בודקים קודם בסביבת בדיקה.',
      ),
      note: t(
        'Plugin availability depends on hosting and permissions. WordPress.com requires a plugin-enabled paid plan; its free plan cannot use this route. A page’s Custom HTML block does not install across the site.',
        'זמינות תוספים תלויה באירוח ובהרשאות. ב־WordPress.com נדרשת תוכנית בתשלום שמאפשרת תוספים; המסלול החינמי אינו תומך בדרך הזאת. בלוק Custom HTML בעמוד אינו מתקין בכל האתר.',
      ),
      sources: [
        ['Pages', 'https://wordpress.org/documentation/article/create-pages/'],
        ['Site-wide code', 'https://wordpress.com/support/adding-code-to-headers/'],
      ],
    },
    wix: {
      find: t(
        'In Wix Editor, check Pages & Menu; in Studio Editor, check the Pages panel.',
        'ב־Wix Editor בודקים ב־Pages & Menu; ב־Studio Editor בודקים בחלונית Pages.',
      ),
      create: t(
        'Wix Editor: Pages & Menu → Site Menu → Add Menu Item → New page → + Blank Page. Studio: Pages → Add New Page. Add your reviewed statement with text elements, then publish when ready.',
        'Wix Editor: Pages & Menu → Site Menu → Add Menu Item → New page → + Blank Page. ב־Studio: Pages → Add New Page. מוסיפים הצהרה שנבדקה באמצעות רכיבי טקסט ומפרסמים כשהיא מוכנה.',
      ),
      install: t(
        'In the site dashboard: Settings → Custom Code → + Add Custom Code. Paste the complete generated HTML code, give it a name, choose All pages, load once per visit, and Body – end, then Apply. Test on a published test site.',
        'בלוח הבקרה של האתר: Settings → Custom Code → + Add Custom Code. מדביקים את קוד ה־HTML המלא שנוצר, נותנים לו שם, בוחרים All pages, טעינה פעם אחת בביקור ו־Body – end, ולוחצים Apply. בודקים באתר בדיקה שפורסם.',
      ),
      note: t(
        'Custom Code requires a published site and connected domain. Availability and security restrictions can vary. An HTML embed is an iframe and cannot install this widget across the outer site.',
        'Custom Code דורש אתר שפורסם ודומיין מחובר. הזמינות ומגבלות האבטחה עשויות להשתנות. רכיב הטמעת HTML הוא iframe ואינו מתקין את הכלי בכל האתר שסביבו.',
      ),
      sources: [
        [
          'Wix Editor pages',
          'https://support.wix.com/en/article/wix-editor-adding-a-page-to-your-site',
        ],
        [
          'Studio pages',
          'https://support.wix.com/en/article/studio-editor-adding-and-managing-your-pages',
        ],
        [
          'Custom Code',
          'https://support.wix.com/en/article/wix-editor-embedding-custom-code-on-your-site',
        ],
      ],
    },
    webflow: {
      find: t(
        'In the Designer, check the Pages panel for an existing statement page.',
        'ב־Designer בודקים בחלונית Pages אם קיים עמוד הצהרה.',
      ),
      create: t(
        'Pages panel → Create new page icon → New page. Name the page and Create. Add your reviewed statement and publish the page when ready; a draft page is not public.',
        'חלונית Pages → סמל Create new page → New page. נותנים שם לעמוד ולוחצים Create. מוסיפים הצהרה שנבדקה ומפרסמים את העמוד כשהוא מוכן; עמוד טיוטה אינו ציבורי.',
      ),
      install: t(
        'Site settings → Custom code → Footer code. Paste the complete generated HTML code once and Save changes. Publish to your staging domain to test before publishing to your custom domain.',
        'Site settings → Custom code → Footer code. מדביקים פעם אחת את קוד ה־HTML המלא שנוצר ולוחצים Save changes. מפרסמים לדומיין הבדיקה ובודקים לפני פרסום לדומיין שלכם.',
      ),
      note: t(
        'Custom code requires an eligible Workspace or active Site plan and appropriate permissions. Page limits depend on the plan. Page-level code applies only to that page.',
        'קוד מותאם דורש תוכנית Workspace מתאימה או תוכנית Site פעילה והרשאות מתאימות. מגבלת העמודים תלויה בתוכנית. קוד ברמת עמוד חל רק על אותו עמוד.',
      ),
      sources: [
        ['Pages', 'https://help.webflow.com/hc/en-us/articles/33961360067987-Pages-panel-overview'],
        [
          'Custom code',
          'https://help.webflow.com/hc/en-us/articles/33961357265299-Custom-code-in-head-and-body-tags',
        ],
      ],
    },
    html: {
      find: t(
        'Ask the person maintaining your site where public information pages are managed if the footer has no link.',
        'אם אין קישור בתחתית האתר, מבקשים ממי שמתחזק את האתר לבדוק היכן מנוהלים עמודי המידע הציבוריים.',
      ),
      create: t(
        'If your site has a page editor, publish your reviewed statement there. Otherwise give the reviewed text to your site maintainer to publish as a public page and add a footer link. Plain HTML has no standard dashboard.',
        'אם באתר יש עורך עמודים, מפרסמים בו הצהרה שנבדקה. אחרת מעבירים את הטקסט שנבדק למי שמתחזק את האתר לפרסום כעמוד ציבורי ולהוספת קישור בתחתית האתר. ל־HTML רגיל אין לוח בקרה אחיד.',
      ),
      install: t(
        'Paste the complete generated HTML code once in the shared site template, immediately before </body>. Your site maintainer can identify that file and test in staging. If each page is a separate file, they must include it once in each page.',
        'מדביקים את קוד ה־HTML המלא שנוצר פעם אחת בתבנית האתר המשותפת, מיד לפני </body>. מי שמתחזק את האתר יכול לזהות את הקובץ ולבדוק בסביבת בדיקה. אם כל עמוד הוא קובץ נפרד, יש להוסיף אותו פעם אחת בכל עמוד.',
      ),
      note: t(
        'Paste the code as generated. You do not need to edit any JavaScript or attributes.',
        'מדביקים את הקוד כפי שנוצר. אין צורך לערוך JavaScript או מאפיינים.',
      ),
      sources: [
        [
          'Script element',
          'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/script',
        ],
      ],
    },
    react: {
      find: t(
        'Check your site’s CMS pages, if it has a CMS, or ask your project maintainer to locate the statement route.',
        'בודקים את העמודים במערכת התוכן, אם יש כזאת, או מבקשים ממי שמתחזק את הפרויקט לאתר את נתיב ההצהרה.',
      ),
      create: t(
        'Publish your reviewed statement through your CMS, or give the reviewed text to your maintainer to create a public route and footer link. React does not provide a page-management dashboard.',
        'מפרסמים הצהרה שנבדקה דרך מערכת התוכן, או מעבירים את הטקסט למי שמתחזק את הפרויקט ליצירת נתיב ציבורי וקישור בתחתית האתר. React אינו מספק לוח בקרה לניהול עמודים.',
      ),
      install: t(
        'Complete the settings and statement choice, then download or copy NagishWidget.jsx in the generator unchanged. Your project maintainer adds it to the components folder and renders <NagishWidget /> once in the shared App component, outside route-specific content. The file loads the widget after React mounts.',
        'משלימים את ההגדרות ובחירת ההצהרה, ואז מורידים או מעתיקים במחולל את NagishWidget.jsx ללא שינויים. מי שמתחזק את הפרויקט מוסיף אותו לתיקיית הרכיבים ומציג <NagishWidget /> פעם אחת ברכיב App המשותף, מחוץ לתוכן של נתיב מסוים. הקובץ טוען את הכלי אחרי ש־React נטען.',
      ),
      verify: t(
        'Also navigate between routes, use interactive controls and test your language switch on staging.',
        'בודקים בסביבת בדיקה גם מעבר בין נתיבים, רכיבים אינטראקטיביים והחלפת שפה.',
      ),
      note: t(
        'The shared root location depends on your project. This is a complete integration component; connecting it to your existing app requires your project maintainer. No snippet conversion is needed.',
        'המיקום של הרכיב הראשי תלוי בפרויקט. זהו רכיב התקנה מלא; החיבור לאפליקציה הקיימת דורש את מי שמתחזק את הפרויקט. אין צורך להמיר את קוד ההתקנה.',
      ),
      sources: [['Client effects', 'https://react.dev/reference/react/useEffect']],
    },
    next: {
      find: t(
        'Check your CMS, or ask your project maintainer to find the statement’s published route.',
        'בודקים במערכת התוכן, או מבקשים ממי שמתחזק את הפרויקט לאתר את הנתיב הציבורי של ההצהרה.',
      ),
      create: t(
        'Publish your reviewed statement in the CMS if available, or give it to your maintainer to create a public route and footer link. Next.js has no standard page-management dashboard; the route location depends on your router.',
        'מפרסמים הצהרה שנבדקה במערכת התוכן אם קיימת, או מעבירים אותה למי שמתחזק את הפרויקט ליצירת נתיב ציבורי וקישור בתחתית האתר. ל־Next.js אין לוח בקרה אחיד לניהול עמודים; מיקום הנתיב תלוי בנתב.',
      ),
      install: t(
        'Complete the settings and statement choice, then download or copy NagishWidget.jsx in the generator unchanged. Your maintainer renders <NagishWidget /> once: App Router — inside the body in app/layout (or src/app/layout); Pages Router — in pages/_app (or src/pages/_app). The file includes next/script and afterInteractive automatically.',
        'משלימים את ההגדרות ובחירת ההצהרה, ואז מורידים או מעתיקים במחולל את NagishWidget.jsx ללא שינויים. מי שמתחזק את הפרויקט מציג <NagishWidget /> פעם אחת: ב־App Router בתוך גוף העמוד ב־app/layout (או src/app/layout); ב־Pages Router ב־pages/_app (או src/pages/_app). הקובץ כולל next/script ו־afterInteractive באופן אוטומטי.',
      ),
      verify: t(
        'Also check client navigation, interactive controls and language switching on staging, including after reloading with saved preferences.',
        'בודקים בסביבת בדיקה גם ניווט בצד הלקוח, רכיבים אינטראקטיביים והחלפת שפה, כולל טעינה מחדש עם העדפות שמורות.',
      ),
      note: t(
        'The file works with App Router and Pages Router. Your maintainer connects the component to the existing project; all widget settings are already included.',
        'הקובץ מתאים ל־App Router ול־Pages Router. מי שמתחזק את הפרויקט מחבר את הרכיב לפרויקט הקיים; כל הגדרות הכלי כבר כלולות בו.',
      ),
      sources: [
        ['App Router', 'https://nextjs.org/docs/app/guides/scripts'],
        ['Pages Router', 'https://nextjs.org/docs/pages/guides/scripts'],
      ],
    },
  };
  const guide = guides[platform];
  return `<ol class="platform-steps"><li><strong>${t('Find your statement.', 'מוצאים את ההצהרה.')}</strong> ${e(commonFind + guide.find)}</li><li><strong>${t('Copy its public URL.', 'מעתיקים את הכתובת הציבורית.')}</strong> ${e(commonURL)}</li><li><strong>${t('Install once.', 'מתקינים פעם אחת.')}</strong> ${e(guide.install)}</li><li><strong>${t('Check it works.', 'בודקים שהכל עובד.')}</strong> ${e(commonVerify + ' ' + (guide.verify ?? ''))}</li></ol><details class="platform-create"><summary>${t('No statement page yet?', 'עדיין אין עמוד הצהרה?')}</summary><p>${e(guide.create)}</p><p>${t('Review the facts and applicable requirements before publishing. You can use the ', 'בודקים את העובדות ואת הדרישות החלות לפני פרסום. אפשר להיעזר ב־')}<a href="/${lang}/statement/">${t('statement draft helper', 'עזר להכנת טיוטת הצהרה')}</a>${t('. Or choose “I don’t have one yet / I’m not sure” and acknowledge installation without the statement action.', '. אפשר גם לבחור ״אין לי עדיין הצהרה / אני לא בטוח״ ולאשר התקנה ללא כפתור הצהרה.')}</p></details><p class="hint">${e(guide.note)}</p><p class="hint">${t('Official documentation:', 'תיעוד רשמי:')} ${guide.sources.map(([label, href]) => `<a href="${href}" dir="auto">${e(label)}</a>`).join(' · ')}</p>`;
}

export function platformHelp(lang: Language): string {
  const t = (en: string, he: string) => (lang === 'he' ? he : en);
  return `<section id="platform-help" class="platform-help card" aria-labelledby="platform-help-title"><h3 id="platform-help-title">${t('Where do I install it?', 'איפה מתקינים?')}</h3><div class="field"><label for="platform">${t('Your website platform', 'הפלטפורמה של האתר שלכם')}</label><select id="platform" aria-describedby="platform-hint"><option value="">${t('Choose a platform', 'בחירת פלטפורמה')}</option>${platforms.map(([id, name]) => `<option value="${id}">${name}</option>`).join('')}</select></div><p id="platform-hint" class="hint">${t('Optional guidance; this does not change the HTML code. Labels and availability vary by version, editor, permissions and plan.', 'לא חובה. לבחירת הוראות בלבד; הבחירה אינה משנה את קוד ה־HTML. שמות האפשרויות והזמינות משתנים לפי הגרסה, העורך, ההרשאות והתוכנית.')}</p>${platforms.map(([id, name]) => `<div data-platform="${id}" hidden><h4 dir="auto">${name}</h4>${platformGuide(lang, id)}</div>`).join('')}<div id="framework-file" hidden><h4 dir="ltr">NagishWidget.jsx</h4><p>${t('A complete file with your chosen settings. Copy or download, then give it to your project maintainer. Do not install both this file and the HTML snippet.', 'קובץ מלא עם ההגדרות שבחרתם. מעתיקים או מורידים ומעבירים למי שמתחזק את הפרויקט. מתקינים את הקובץ או את קוד ה־HTML, ואין צורך להתקין את שניהם.')}</p><p id="framework-requirements" class="hint">${t('Complete the settings and explicit statement decision to enable file copying and downloading.', 'משלימים את ההגדרות ובחירת ההצהרה המפורשת כדי להפעיל העתקה והורדה של הקובץ.')}</p><div class="framework-actions"><button id="copy-integration" type="button" disabled>${t('Copy complete file', 'העתקת הקובץ המלא')}</button><button id="download-integration" type="button" disabled>${t('Download file', 'הורדת הקובץ')}</button></div><p id="framework-status" class="hint" role="status"></p><details><summary>${t('View generated file', 'הצגת הקובץ שנוצר')}</summary><label for="integration-code" class="sr-only">${t('Complete framework integration file', 'קובץ התקנה מלא לפלטפורמה')}</label><textarea id="integration-code" dir="ltr" readonly rows="12" spellcheck="false"></textarea></details></div><p class="hint">${t('If another accessibility widget is installed, review duplicate launchers separately with your site maintainer. We do not remove other integrations.', 'אם כבר מותקן כלי נגישות אחר, בודקים עם מי שמתחזק את האתר כיצד למנוע כפתורים כפולים. אנחנו לא מסירים התקנות אחרות.')}</p><noscript><a href="/${lang}/guides/">${t('Read all platform guides', 'לכל הוראות ההתקנה')}</a></noscript></section>`;
}
