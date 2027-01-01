// Travel phrasebook. Shared by the Phrases page and, when no Gemini key is set, by the translator.
// Each entry: [topic, en, es, fr, de, it, ja, ar, hi, zh]; `say` holds a Latin reading for ja, ar, hi, zh.
export const PHRASE_LANGS = ['en','es','fr','de','it','ja','ar','hi','zh'];
export const TOPICS = { basics: 'Courtesies', way: 'Finding the way', table: 'At the table', stay: 'Where you stay', help: 'If something goes wrong' };
const P = [
 ['basics','Good morning','Buenos días','Bonjour','Guten Morgen','Buongiorno','おはようございます','صباح الخير','सुप्रभात','早上好',['ohayō gozaimasu','ṣabāḥ al-khayr','suprabhāt','zǎoshang hǎo']],
 ['basics','Thank you very much','Muchas gracias','Merci beaucoup','Vielen Dank','Grazie mille','どうもありがとうございます','شكرًا جزيلًا','बहुत धन्यवाद','非常感谢',['dōmo arigatō gozaimasu','shukran jazīlan','bahut dhanyavād','fēicháng gǎnxiè']],
 ['basics','Excuse me','Disculpe','Excusez-moi','Entschuldigung','Mi scusi','すみません','عفوًا','माफ़ कीजिए','打扰一下',['sumimasen','ʿafwan','māf kījie','dǎrǎo yíxià']],
 ['basics','Do you speak English?','¿Habla inglés?','Parlez-vous anglais ?','Sprechen Sie Englisch?','Parla inglese?','英語を話せますか？','هل تتحدث الإنجليزية؟','क्या आप अंग्रेज़ी बोलते हैं?','您会说英语吗？',['eigo o hanasemasu ka','hal tataḥaddath al-inglīziyya','kyā āp angrezī bolte hain','nín huì shuō yīngyǔ ma']],
 ['way','Where is the station?','¿Dónde está la estación?','Où est la gare ?','Wo ist der Bahnhof?','Dov\'è la stazione?','駅はどこですか？','أين المحطة؟','स्टेशन कहाँ है?','车站在哪里？',['eki wa doko desu ka','ayna al-maḥaṭṭa','sṭeśan kahā̃ hai','chēzhàn zài nǎlǐ']],
 ['way','How much is a ticket?','¿Cuánto cuesta un billete?','Combien coûte un billet ?','Was kostet eine Fahrkarte?','Quanto costa un biglietto?','切符はいくらですか？','كم سعر التذكرة؟','टिकट कितने का है?','一张票多少钱？',['kippu wa ikura desu ka','kam siʿr at-tadhkira','ṭikaṭ kitne kā hai','yì zhāng piào duōshao qián']],
 ['way','Please take me to this address','Lléveme a esta dirección, por favor','Conduisez-moi à cette adresse, s\'il vous plaît','Bitte bringen Sie mich zu dieser Adresse','Mi porti a questo indirizzo, per favore','この住所までお願いします','خذني إلى هذا العنوان من فضلك','कृपया मुझे इस पते पर ले चलिए','请带我去这个地址',['kono jūsho made onegai shimasu','khudhnī ilā hādhā al-ʿunwān min faḍlik','kripayā mujhe is pate par le chalie','qǐng dài wǒ qù zhège dìzhǐ']],
 ['table','A table for two, please','Una mesa para dos, por favor','Une table pour deux, s\'il vous plaît','Einen Tisch für zwei, bitte','Un tavolo per due, per favore','二人用の席をお願いします','طاولة لشخصين من فضلك','कृपया दो लोगों के लिए एक मेज़','请给我一张两人桌',['futari-yō no seki o onegai shimasu','ṭāwila li-shakhṣayn min faḍlik','kripayā do logõ ke lie ek mez','qǐng gěi wǒ yì zhāng liǎng rén zhuō']],
 ['table','I am allergic to nuts','Soy alérgico a los frutos secos','Je suis allergique aux noix','Ich bin gegen Nüsse allergisch','Sono allergico alle noci','ナッツアレルギーがあります','لدي حساسية من المكسرات','मुझे मेवों से एलर्जी है','我对坚果过敏',['nattsu arerugī ga arimasu','ladayya ḥasāsiyya min al-mukassarāt','mujhe mevõ se elarjī hai','wǒ duì jiānguǒ guòmǐn']],
 ['table','The bill, please','La cuenta, por favor','L\'addition, s\'il vous plaît','Die Rechnung, bitte','Il conto, per favore','お会計をお願いします','الحساب من فضلك','बिल दीजिए, कृपया','请结账',['o-kaikei o onegai shimasu','al-ḥisāb min faḍlik','bil dījie, kripayā','qǐng jiézhàng']],
 ['stay','I have a reservation','Tengo una reserva','J\'ai une réservation','Ich habe eine Reservierung','Ho una prenotazione','予約しています','لدي حجز','मेरा आरक्षण है','我有预订',['yoyaku shite imasu','ladayya ḥajz','merā ārakṣaṇ hai','wǒ yǒu yùdìng']],
 ['stay','What time is breakfast?','¿A qué hora es el desayuno?','À quelle heure est le petit-déjeuner ?','Wann gibt es Frühstück?','A che ora è la colazione?','朝食は何時ですか？','متى موعد الإفطار؟','नाश्ता कितने बजे है?','早餐几点开始？',['chōshoku wa nan-ji desu ka','matā mawʿid al-ifṭār','nāśtā kitne baje hai','zǎocān jǐ diǎn kāishǐ']],
 ['stay','What is the Wi-Fi password?','¿Cuál es la contraseña del wifi?','Quel est le mot de passe du Wi-Fi ?','Wie lautet das WLAN-Passwort?','Qual è la password del Wi-Fi?','Wi-Fiのパスワードは何ですか？','ما هي كلمة مرور الواي فاي؟','वाई-फ़ाई का पासवर्ड क्या है?','无线网密码是多少？',['waifai no pasuwādo wa nan desu ka','mā hiya kalimat murūr al-wāy fāy','vāī-fāī kā pāsvarḍ kyā hai','wúxiànwǎng mìmǎ shì duōshao']],
 ['help','I need a doctor','Necesito un médico','J\'ai besoin d\'un médecin','Ich brauche einen Arzt','Ho bisogno di un medico','医者が必要です','أحتاج إلى طبيب','मुझे डॉक्टर की ज़रूरत है','我需要看医生',['isha ga hitsuyō desu','aḥtāj ilā ṭabīb','mujhe ḍŏkṭar kī zarūrat hai','wǒ xūyào kàn yīshēng']],
 ['help','I have lost my passport','He perdido mi pasaporte','J\'ai perdu mon passeport','Ich habe meinen Reisepass verloren','Ho perso il passaporto','パスポートをなくしました','فقدت جواز سفري','मेरा पासपोर्ट खो गया है','我的护照丢了',['pasupōto o nakushimashita','faqadtu jawāz safarī','merā pāsporṭ kho gayā hai','wǒ de hùzhào diū le']],
 ['help','Please call the police','Llame a la policía, por favor','Appelez la police, s\'il vous plaît','Bitte rufen Sie die Polizei','Chiami la polizia, per favore','警察を呼んでください','اتصل بالشرطة من فضلك','कृपया पुलिस को बुलाइए','请报警',['keisatsu o yonde kudasai','ittaṣil bi-sh-shurṭa min faḍlik','kripayā pulis ko bulāie','qǐng bàojǐng']],
];
export const PHRASES = P.map(([topic, ...r]) => ({
  topic, text: Object.fromEntries(PHRASE_LANGS.map((l, i) => [l, r[i]])),
  say: { ja: r[9][0], ar: r[9][1], hi: r[9][2], zh: r[9][3] },
}));
const norm = (s) => s.toLowerCase().normalize('NFKC').replace(/[\s.,!?¿¡؟。！？、，'’]+/g, ' ').trim();
export function lookUp(text, to) {
  const t = norm(text);
  if (!PHRASE_LANGS.includes(to)) return null;
  for (const p of PHRASES) for (const l of PHRASE_LANGS) if (norm(p.text[l]) === t) return { text: p.text[to], detected: l };
  return null;
}
