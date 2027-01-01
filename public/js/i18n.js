// Interface languages. Anything missing falls back to English.
export const UI = { en: 'English', es: 'Español', fr: 'Français', ar: 'العربية', hi: 'हिन्दी', zh: '简体中文' };
const K = ['translate','translator','tools','files','phrases','features','pricing','about','contact','help','login','signup','logout','account','admin','privacy','terms',
 'from','to','detect','detected','swap','placeholder','result','listen','speak','stop','copy','copied','share','save','saved','clear','tone','neutral','formal','casual','business','literary',
 'left','menu','close','theme','language','tagline','heroline','search','feedback','email','password','name','forgot','noaccount','haveaccount','dashboard','history','favourites','settings','billing','loading','newpass','send','grammar','rewrite','summarise','open'];
const D = {
en:['Translate','Translator','Writing tools','Documents','Travel phrases','Features','Pricing','About','Contact','Help','Log in','Sign up','Log out','Account','Admin','Privacy Policy','Terms of Use',
 'From','Into','Detect language','Detected','Swap languages','Write or paste your text','The translation appears here','Listen','Speak','Stop','Copy','Copied','Share','Save','Saved','Clear','Tone','Neutral','Formal','Casual','Business','Literary',
 '{n} of {m} left today','Menu','Close','Change theme','Interface language','Translation with a human ear','For centuries, one person stood between two languages and made both sides feel understood.','Search','Feedback','Email','Password','Name','Forgot your password?','No account yet?','Already have an account?','Dashboard','History','Saved','Settings','Plan and billing','Loading','New password','Send','Correct grammar','Rewrite','Summarise','Open'],
es:['Traducir','Traductor','Herramientas de escritura','Documentos','Frases de viaje','Funciones','Precios','Quiénes somos','Contacto','Ayuda','Entrar','Crear cuenta','Salir','Cuenta','Administración','Política de privacidad','Condiciones de uso',
 'De','A','Detectar idioma','Detectado','Intercambiar idiomas','Escribe o pega tu texto','La traducción aparece aquí','Escuchar','Hablar','Parar','Copiar','Copiado','Compartir','Guardar','Guardado','Borrar','Tono','Neutro','Formal','Informal','Profesional','Literario',
 'Quedan {n} de {m} hoy','Menú','Cerrar','Cambiar tema','Idioma de la interfaz','Traducción con oído humano','Durante siglos, una persona se situó entre dos lenguas e hizo que ambas partes se sintieran comprendidas.','Buscar','Comentarios','Correo electrónico','Contraseña','Nombre','¿Olvidaste tu contraseña?','¿Aún no tienes cuenta?','¿Ya tienes cuenta?','Panel','Historial','Guardados','Ajustes','Plan y facturación','Cargando','Nueva contraseña','Enviar','Corregir gramática','Reescribir','Resumir','Abrir'],
fr:['Traduire','Traducteur','Outils d\'écriture','Documents','Phrases de voyage','Fonctions','Tarifs','À propos','Contact','Aide','Connexion','Créer un compte','Déconnexion','Compte','Administration','Politique de confidentialité','Conditions d\'utilisation',
 'De','Vers','Détecter la langue','Langue détectée','Inverser les langues','Écrivez ou collez votre texte','La traduction apparaît ici','Écouter','Parler','Arrêter','Copier','Copié','Partager','Enregistrer','Enregistré','Effacer','Ton','Neutre','Soutenu','Familier','Professionnel','Littéraire',
 'Encore {n} sur {m} aujourd\'hui','Menu','Fermer','Changer de thème','Langue de l\'interface','La traduction à l\'oreille humaine','Pendant des siècles, une personne se tenait entre deux langues et permettait à chacun de se sentir compris.','Rechercher','Votre avis','E-mail','Mot de passe','Nom','Mot de passe oublié ?','Pas encore de compte ?','Déjà un compte ?','Tableau de bord','Historique','Favoris','Réglages','Offre et facturation','Chargement','Nouveau mot de passe','Envoyer','Corriger la grammaire','Reformuler','Résumer','Ouvrir'],
ar:['ترجمة','المترجم','أدوات الكتابة','المستندات','عبارات السفر','الميزات','الأسعار','من نحن','اتصل بنا','المساعدة','تسجيل الدخول','إنشاء حساب','تسجيل الخروج','الحساب','الإدارة','سياسة الخصوصية','شروط الاستخدام',
 'من','إلى','اكتشاف اللغة','اللغة المكتشفة','تبديل اللغتين','اكتب النص أو الصقه','تظهر الترجمة هنا','استماع','تحدث','إيقاف','نسخ','تم النسخ','مشاركة','حفظ','محفوظ','مسح','النبرة','محايدة','رسمية','ودية','مهنية','أدبية',
 'بقي {n} من {m} اليوم','القائمة','إغلاق','تغيير المظهر','لغة الواجهة','ترجمة بأذن بشرية','على مدى قرون، وقف شخص واحد بين لغتين وجعل كلا الطرفين يشعر بأنه مفهوم.','بحث','ملاحظاتك','البريد الإلكتروني','كلمة المرور','الاسم','هل نسيت كلمة المرور؟','ليس لديك حساب؟','لديك حساب بالفعل؟','لوحة التحكم','السجل','المحفوظات','الإعدادات','الخطة والفواتير','جارٍ التحميل','كلمة مرور جديدة','إرسال','تصحيح القواعد','إعادة صياغة','تلخيص','فتح'],
hi:['अनुवाद करें','अनुवादक','लेखन उपकरण','दस्तावेज़','यात्रा वाक्यांश','सुविधाएँ','मूल्य','हमारे बारे में','संपर्क','सहायता','लॉग इन','खाता बनाएँ','लॉग आउट','खाता','प्रशासन','गोपनीयता नीति','उपयोग की शर्तें',
 'से','में','भाषा पहचानें','पहचानी गई भाषा','भाषाएँ बदलें','अपना पाठ लिखें या चिपकाएँ','अनुवाद यहाँ दिखेगा','सुनें','बोलें','रोकें','कॉपी करें','कॉपी हो गया','साझा करें','सहेजें','सहेजा गया','मिटाएँ','लहजा','सामान्य','औपचारिक','अनौपचारिक','व्यावसायिक','साहित्यिक',
 'आज {m} में से {n} शेष','मेन्यू','बंद करें','थीम बदलें','इंटरफ़ेस की भाषा','इंसानी समझ वाला अनुवाद','सदियों तक एक व्यक्ति दो भाषाओं के बीच खड़ा रहा और दोनों पक्षों को समझे जाने का एहसास दिलाया।','खोजें','प्रतिक्रिया','ईमेल','पासवर्ड','नाम','पासवर्ड भूल गए?','अभी खाता नहीं है?','पहले से खाता है?','डैशबोर्ड','इतिहास','सहेजे गए','सेटिंग','प्लान और बिलिंग','लोड हो रहा है','नया पासवर्ड','भेजें','व्याकरण सुधारें','फिर से लिखें','सारांश बनाएँ','खोलें'],
zh:['翻译','翻译器','写作工具','文档','旅行用语','功能','价格','关于','联系我们','帮助','登录','注册','退出','账户','管理','隐私政策','使用条款',
 '从','译为','检测语言','检测到','交换语言','输入或粘贴文字','译文会显示在这里','朗读','说话','停止','复制','已复制','分享','收藏','已收藏','清除','语气','中性','正式','随意','商务','文学',
 '今天还剩 {n}/{m} 次','菜单','关闭','切换主题','界面语言','听得懂人情的翻译','几个世纪以来，总有一个人站在两种语言之间，让双方都感到被理解。','搜索','反馈','邮箱','密码','姓名','忘记密码？','还没有账户？','已有账户？','概览','历史记录','收藏','设置','套餐与账单','加载中','新密码','发送','语法纠正','改写','摘要','打开'],
};
for (const [l, a] of Object.entries(D)) if (a.length !== K.length) console.error(`i18n ${l}: ${a.length} strings, expected ${K.length}`);
const T = Object.fromEntries(Object.entries(D).map(([l, a]) => [l, Object.fromEntries(K.map((k, i) => [k, a[i]]))]));

const stored = (() => { try { return localStorage.getItem('ui'); } catch { return null; } })();
export let ui = stored && UI[stored] ? stored : (navigator.languages ?? [navigator.language]).map((l) => l.split('-')[0]).find((l) => UI[l]) ?? 'en';
export const t = (k, v) => (T[ui][k] ?? T.en[k] ?? k).replace(/\{(\w)\}/g, (_, x) => v?.[x] ?? '');
export function applyUi(l) {
  if (l && UI[l]) { ui = l; try { localStorage.setItem('ui', l); } catch { /* storage blocked */ } }
  document.documentElement.lang = ui; document.documentElement.dir = ui === 'ar' ? 'rtl' : 'ltr';
}
