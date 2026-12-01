# טופס המיחזור (במקום הטופס המוטמע של SMART)

הטופס: `assets/js/refi-form.js` + `assets/css/refi-form.css`. השרת: `api/refinance-lead.js`.
נטען ב-`/refinance/`, `/check/` ובמסלול המיחזור באשף בדף הבית.

כל שליחה: פותחת ליד ב-SMART (סטטוס "ליד חדש מהאתר"), מעלה את ה-PDF הרשמי לתיק (כ"מסמך כללי"), רושמת בנק ומקור בהערה, ושולחת מייל התראה.
העלאה: PDF בלבד, עד כ-3MB (מגבלת Vercel). אין סריקה אוטומטית, הסריקה ידנית ב-SMART.

## משתני סביבה (Vercel, פרויקט tico-landing)
| משתנה | מצב |
|---|---|
| `SMART_API_KEY` | קיים |
| `SMART_STATUS_ID` (5687) | קיים |
| `SMART_CAMPAIGN_MAP` | קיים. כדי לשייך קמפיין לליד צריך מפתח `website_refinance` (ו-`instagram` ל-/check) |
| `NOTIFY_EMAIL` (tico.z@ticofinance.co.il) | הוגדר |
| `RESEND_API_KEY` | **חסר**: ליצור מפתח שליחה ב-Resend ולהוסיף לייצור ול-preview |
| `NOTIFY_FROM` | **חסר**: כתובת השולח (כמו `RESEND_FROM_EMAIL` ב-Tico) |
| `SMART_BALANCE_DOC_TYPE` | לא חובה. ברירת מחדל 40 (מסמך כללי) |

## מה נשאר לפני עלייה לאוויר
1. להוסיף `RESEND_API_KEY` ו-`NOTIFY_FROM`, ולבנות מחדש את ה-preview.
2. ליד בדיקה נוסף וידוא שמייל ההתראה מגיע.
3. למחוק ב-SMART את ליד הבדיקה "טסט TICO בדיקה" (0500000000).
4. לוודא ש-`SMART_CAMPAIGN_MAP` כולל את `website_refinance` ו-`instagram`.
5. לפתוח PR, למזג, ולבדוק ליד אחד בפרודקשן.
6. רק אחר כך לבטל את התוספת של הטופס המוטמע ב-SMART (60-80 ש"ח בחודש).

## אופציונלי בהמשך
- "תמונת מצב" ללקוח אחרי השליחה (הטופס של SMART הציג סיכום סרוק). דורש סריקה, 3 קריאות מהמכסה לכל תיק.
