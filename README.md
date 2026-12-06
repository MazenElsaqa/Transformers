# التحقق من تصميم المحوّل — تجربة محلية

ابدأ بقراءة [ملف سياق المشروع المحدّث](MASTER_CONTEXT.md) و[تعليمات استكمال الشغل في Codex](AGENTS.md).
افتح report.html بعد فك الضغط لرؤية الجملة وصورة الصف وروابط المصادر. النتائج المحفوظة تخص التشغيل المرفق فقط. عند فشل تشغيل جديد لا تعتبر تقرير التشغيل السابق نتيجة له.

تجربة Shepaug تستخدم مقتطف صفحة 16 وصورة جدول مقتطعة مسبقًا من صفحة 31. الرابط بينهما مسجّل يدويًا في المشروع PE1701. البرنامج يراجع بصمة الملفين، ويبحث عن تعبير إنجليزي محدد، ويفحص جدولًا من أربعة أعمدة و28 صف بيانات. أرقام البند والكمية مستخرجة بالقراءة البصرية. النص الخام قد يحتوي خطأ في كود المورد. القاعدة تجريبية والقرار النهائي يحتاج مهندسًا مخوّلًا. التقرير للعرض فقط.

[المصدر الرسمي للمستندين](https://portal.ct.gov/csc/3_petitions/petition-nos-1701-1800/pe1701)

## إعادة التشغيل على لينكس

تحتاج Python 3.10+ وTesseract مع حزمة اللغة الإنجليزية. من مجلد المشروع نفّذ

```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python verify.py
.venv/bin/python workbook.py example.xlsx
```

استبدل example.xlsx بمسار ملفك. قارئ Excel يجرد الخلايا الصريحة وصيغها ومواقعها والنطاقات المدمجة. استخراج الشروط منها ومطابقتها ما زال قيد التطوير.

## تجربة STEP مستقلة

الملف من [شنايدر](https://www.se.com/es/es/download/document/MCADPS0000121_3D-CAD/). شغّل الأمر بمفسّر متوافق مع تثبيت FreeCAD، وعدّل مسار المكتبات حسب جهازك.

```sh
PYTHONPATH=/usr/lib/freecad/lib /usr/bin/python3 cad.py sample/trihal.stp
```

قارن الناتج مع trihal.json. الامتدادات بالمليمتر على محاور الموديل. تحديد ارتفاع التشغيل يحتاج تأكيد الاتجاه والملحقات.

## واجهة اختبار بيانات التصميم

على لينكس، استخدم مفسّر Python المتوافق مع FreeCAD 1.0 وتأكد إن وحدات `FreeCAD` و`Part` و`Import` و`MeshPart` و`openpyxl` متاحة فيه. عدّل مسار مكتبات FreeCAD حسب التثبيت. الأوامر دي بتثبت تبعية Excel محليًا، وتجهّز نتائج Trihal، وتشغّل الواجهة من مجلد المشروع:

```sh
python3 -m pip install --target .gui-deps 'openpyxl>=3.1,<4'
export PYTHONPATH="$PWD/.gui-deps:/usr/lib/freecad/lib${PYTHONPATH:+:$PYTHONPATH}"
/usr/bin/python3 cad.py sample/trihal.stp --include-solids --include-assembly > placements.json
/usr/bin/python3 cad.py sample/trihal.stp --include-solids --include-assembly --include-preview > trihal-preview.json
/usr/bin/python3 gui.py
```

افتح http://127.0.0.1:3000/. تجهيز نتيجة Trihal اختياري لو هترفع ملفك مباشرة. ارفع STEP أو STP لمعاينة الأجسام وتحديدها من الجدول، أو XLSX لجرد الخلايا والصيغ. المعاينة تحتاج WebGL 2. قسم أبعاد المقارنة يستخدم المحاور اللي تحددها للموديل أو الجسم المختار. اعتماد وضع التشغيل والقياسات الهندسية يحتاج مراجعة المهندس. قارئ DXF، استخراج بنود BOM، وخط مواصفات العميل لسه ضمن الشغل الجاي.
