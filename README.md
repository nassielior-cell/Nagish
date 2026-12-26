# Nagish · נגיש

Free reading and display preferences for English and Hebrew websites. I built Nagish to give visitors useful controls without asking site owners to pay a monthly fee. You can host the widget yourself.

**[Open Nagish in your browser](https://nagish-public.pages.dev/en/#generator)** · [Try it in English](https://nagish-public.pages.dev/en/) · [התנסות בעברית](https://nagish-public.pages.dev/he/) · [Installation guides](https://nagish-public.pages.dev/en/guides/)

![Nagish open on its English homepage. The panel shows language, text size, readable font, spacing and reset controls.](docs/nagish.png)

The hosted generator and this source release use the 0.5.9 widget. The stable loader follows hosted releases. A versioned loader is also available for self-hosting.

## Start here

Choose a language and preview a reading preference in the [live generator](https://nagish-public.pages.dev/en/#generator). To follow the implementation, start with the [loader](src/loader.ts), the [widget](src/widget.ts) and the [preference store](src/preferences.ts). The [architecture](ARCHITECTURE.md) explains how these parts interact with a host page.

## Install on a test page

1. Back up your site. In the [generator](https://nagish-public.pages.dev/en/#generator), select your platform, color, language, corner and bottom spacing. Try both preview sizes.
2. Provide a real statement URL, or explicitly acknowledge installation without a statement button. The [statement helper](https://nagish-public.pages.dev/en/statement/) produces a draft. Verify and adapt it before publishing.
3. Copy the code once into the test site's shared layout. For HTML, paste it just before `</body>`. For a managed editor or a framework, follow the [platform instructions](https://nagish-public.pages.dev/en/guides/).
4. Test keyboard navigation, forms, checkout and mobile controls. Open with Enter and close with Escape. Change a preference, reload and use **Reset all preferences**. Check the site again after publishing. To remove the widget, reset, remove the installation code and reload.

Installation and use are the responsibility of owners and users, subject to applicable law. This free tool offers display preferences. It provides no certification, legal advice or guarantee of accessibility, WCAG or legal compliance, compatibility or protection against claims. Installing it does not automatically transfer responsibility to the developer. Owners should test their own site, fix barriers at the source and seek professional review where needed. Applicable rights and liabilities remain in force.

## התקנה בדף בדיקה

1. שמרו גיבוי. [במחולל](https://nagish-public.pages.dev/he/#generator) בחרו פלטפורמה, צבע, שפה, צד ומרווח מלמטה. נסו את התצוגה המקדימה.
2. הזינו כתובת אמיתית להצהרת הנגישות או אשרו במפורש התקנה ללא כפתור הצהרה. [מחולל ההצהרה](https://nagish-public.pages.dev/he/statement/) מפיק טיוטה בלבד. יש להתאים ולאמת את הפרטים לפני פרסום.
3. העתיקו את הקוד פעם אחת לתבנית המשותפת באתר הבדיקה. בקובץ HTML הדביקו לפני התג הסוגר של גוף העמוד. ראו [הוראות לפי פלטפורמה](https://nagish-public.pages.dev/he/guides/).
4. בדקו מקלדת, טפסים, תהליך רכישה וכפתורים במובייל. פתחו עם Enter וסגרו עם Escape. שנו העדפה, רעננו ואפסו. בדקו שוב לאחר הפרסום. להסרה אפסו את ההעדפות, הסירו את קוד ההטמעה ורעננו.

הכלי מספק העדפות תצוגה בחינם. ההתקנה והשימוש באחריות בעלי האתר והמשתמשים בכפוף לדין. אין כאן ייעוץ משפטי, אישור נגישות או הבטחה להתאמה לכל אתר או אדם, לעמידה בחוק או בתקן, או להגנה מפני תביעות. האחריות המשפטית אינה עוברת אוטומטית למפתח. על בעלי האתר לבדוק את ההתאמה, לתקן חסמים במקור ולהיעזר בבדיקה מקצועית לפי הצורך. אין כאן הגבלה של זכויות או חבות שהדין אינו מאפשר להגביל.

## How to run locally

Use Node.js 22.18 or later and npm from the repository root.

```sh
npm ci --ignore-scripts --no-fund --no-audit
npm run build
npm run serve:test
```

Open [the local generator](http://127.0.0.1:4173/en/) or [a sample shop](http://127.0.0.1:4173/lab/ecommerce.html). Stop with Ctrl+C before starting browser tests. Only `dist/site` belongs on a static host. Read [self-hosting and updates](DEVELOPMENT.md) before publishing a copy.

## Explore the project

- [Sample hosts](lab/) include a shop, a right-to-left page and a single-page app. [Widget tests](tests/widget.spec.ts) exercise the loader on these fixtures.
- [Testing](TESTING.md) covers compatibility fixtures and explains how to reproduce the checks. [Limitations and next steps](KNOWN_ISSUES.md) describe what to test on your host.
- [Contribution guide](CONTRIBUTING.md) and [security reporting](SECURITY.md) explain how to raise a problem.

Elior Nassi developed this independent project with AI assistance for implementation, testing and documentation. See [licensing, privacy and usage](LICENSING.md), [MPL-2.0](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md).
