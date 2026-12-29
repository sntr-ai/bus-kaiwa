// 質問文と案内文です。
// 質問の label の空白は、ボタン内で改行してよい位置です。

const YES_NO = [
  { ja: "はい", en: "Yes", zh: "是" },
  { ja: "いいえ", en: "No", zh: "不是" },
];

// type: board/alight=停留所, people=人数, choice=選択式, tell=伝えるだけ
// more: 「ほかの案内」にまとめる
// next: 回答のあと乗務員に勧める次の操作
const PHRASES = [
  { id: "board", group: "ask", type: "board", label: "どこから 乗りましたか", next: ["people"],
    ja: "どのバス停から乗車しましたか。", en: "Where did you get on this bus?", zh: "您是从哪一站上车的？" },
  { id: "people", group: "ask", type: "people", label: "何人分 払いますか", next: ["pay"],
    ja: "何人分支払いますか。", en: "How many people are you paying for?", zh: "您要付几个人的车费？" },
  { id: "alight", group: "ask", type: "alight", label: "どこまで 行きますか", next: ["people"],
    ja: "どこまで行きますか。", en: "Where are you going?", zh: "您要去哪里？" },
  { id: "pay", group: "ask", type: "choice", label: "何で 払いますか",
    ja: "お支払い方法は何ですか。", en: "How would you like to pay?", zh: "您想用什么方式付款？",
    options: [
      { ja: "現金", en: "Cash", zh: "现金", next: ["change", "bill"] },
      { ja: "ICカード（Suicaなど）", en: "IC card (Suica, ICOCA…)", zh: "交通IC卡（Suica、ICOCA等）", next: ["ic"] },
      { ja: "クレジットカード", en: "Credit card", zh: "信用卡", next: ["cardng"] },
      { ja: "QRコード決済", en: "QR code payment", zh: "二维码支付", next: ["phoneng"] },
      { ja: "乗車券・フリーパス", en: "Ticket or day pass", zh: "车票 / 一日券", next: ["showpass"] } ] },
  { id: "ticket", group: "ask", type: "ticket", label: "整理券は 何番ですか",
    ja: "整理券（乗車時に取った紙）の番号は何番ですか。", en: "What number is on the ticket you took when you got on?", zh: "您上车时领取的号码券是几号？" },
  { id: "sick", group: "ask", type: "choice", label: "具合が 悪いですか",
    ja: "具合が悪いですか。", en: "Are you feeling unwell?", zh: "您身体不舒服吗？",
    options: [ ...YES_NO, { ja: "救急車を呼んでほしい", en: "Please call an ambulance", zh: "请叫救护车", urgent: true } ] },

  // setting のある案内は、「設定」で使える／使えないが切り替わる
  { id: "ic", setting: "ic", group: "tell", type: "tell", label: "Suica・ICOCA 使えません", next: ["change"],
    ja: "このバスではSuicaやICOCAは使えません。{pay}でお支払いください。", en: "Suica, ICOCA and other IC cards cannot be used on this bus. Please pay with {pay}.", zh: "本车不能使用Suica、ICOCA等交通IC卡，请用{pay}支付。",
    accepted: { label: "Suica・ICOCA 使えます", ja: "このバスではSuicaやICOCAが使えます。", en: "You can use Suica, ICOCA and other IC cards on this bus.", zh: "本车可以使用Suica、ICOCA等交通IC卡。" } },
  { id: "cardng", setting: "card", group: "tell", more: true, type: "tell", label: "クレジットカード 使えません", next: ["change"],
    ja: "このバスではクレジットカードは使えません。", en: "Credit cards cannot be used on this bus.", zh: "本车不能使用信用卡。",
    accepted: { label: "クレジットカード 使えます", ja: "このバスではクレジットカードが使えます。", en: "You can use a credit card on this bus.", zh: "本车可以使用信用卡。" } },
  { id: "phoneng", setting: "qr", group: "tell", more: true, type: "tell", label: "QRコード決済 使えません", next: ["change"],
    ja: "このバスではQRコード決済は使えません。", en: "QR code payment cannot be used on this bus.", zh: "本车不能使用二维码支付。",
    accepted: { label: "QRコード決済 使えます", ja: "このバスではQRコード決済が使えます。", en: "You can use QR code payment on this bus.", zh: "本车可以使用二维码支付。" } },
  { id: "change", group: "tell", type: "tell", label: "両替を お願いします",
    ja: "運賃箱の両替機で、先に両替してください。", en: "Please get change from the machine on the fare box first.", zh: "请先在投币箱的兑换机换零钱。" },
  { id: "bill", group: "tell", type: "tell", label: "両替は 千円札だけです",
    ja: "両替できるのは千円札だけです。一万円札・五千円札は両替できません。", en: "Only 1,000-yen bills can be changed. We cannot change 5,000 or 10,000-yen bills.", zh: "只能兑换1000日元纸币，不能兑换5000日元和10000日元纸币。" },
  { id: "nochange", group: "tell", type: "tell", label: "おつりは 出ません",
    ja: "おつりは出ません。ちょうどの金額を入れてください。", en: "No change is given. Please put in the exact fare.", zh: "不找零，请投入正好的金额。" },
  { id: "payoff", group: "tell", more: true, type: "tell", label: "降りるときに 払います",
    ja: "運賃は降りるときにお支払いください。", en: "Please pay when you get off.", zh: "请在下车时付款。" },
  { id: "taketicket", group: "tell", type: "tell", label: "整理券を お取りください",
    ja: "整理券を取って、降りるときまでお持ちください。", en: "Please take a numbered ticket and keep it until you get off.", zh: "请领取号码券，并保管到下车时。" },
  { id: "showpass", group: "tell", more: true, type: "tell", label: "券を 見せてください",
    ja: "乗車券・フリーパスを見せてください。", en: "Please show me your ticket or pass.", zh: "请出示您的车票或一日券。" },
  { id: "notgo", group: "tell", more: true, type: "tell", label: "そこへは 行きません",
    ja: "このバスはそこへは行きません。", en: "This bus does not go there.", zh: "本车不去那里。" },
  { id: "sit", group: "tell", more: true, type: "tell", label: "座るか つかまってください",
    ja: "動きます。座るか、手すりにおつかまりください。", en: "The bus is about to move. Please sit down or hold on.", zh: "车要开了，请坐好或扶好扶手。" },
  { id: "wait", group: "tell", more: true, type: "tell", label: "少し お待ちください",
    ja: "少しお待ちください。", en: "Please wait a moment.", zh: "请稍等。" },
  { id: "last", group: "tell", more: true, type: "tell", label: "ここが 終点です",
    ja: "ここが終点です。お降りください。", en: "This is the last stop. Please get off here.", zh: "这里是终点站，请下车。" },
];

// お客様画面の共通文言
const UI = {
  adult: { ja: "大人", en: "Adults", zh: "成人", noteEn: "12 and over", noteZh: "12岁以上" },
  child: { ja: "子ども", en: "Children", zh: "儿童", noteEn: "ages 6–11", noteZh: "6–11岁" },
  done: { en: "Done", zh: "确定" },
  noTicket: { en: "I don't have a ticket", zh: "我没有号码券" },
  dontKnow: { ja: "わからない", en: "I don't know", zh: "不知道" },
  other: { en: "Speak or type", zh: "说话或打字" },
  ok: { ja: "わかりました", en: "OK, I understand", zh: "明白了" },
  notOk: { ja: "わかりません", en: "I don't understand", zh: "我不明白" },
  talkQ: { ja: "お話しください。", en: "Tell the driver", zh: "请告诉司机" },
  send: { en: "Show the driver", zh: "给司机看" },
  typeHere: { en: "Type in English", zh: "用拼音打字" },
  listening: { en: "Listening… tap to stop", zh: "正在听…点按停止" },
  micNote: { en: "Your voice may be sent to your browser's provider (such as Google or Apple) to be turned into text. You can type instead.", zh: "语音可能会发送给浏览器提供商（如谷歌、苹果）以转换为文字。您也可以打字。" },
  micFail: { en: "Could not hear you. Try again, or type.", zh: "没有听清，请重试或打字。" },
  total: { ja: "お支払いは合計この金額です。", en: "Please pay this amount in total.", zh: "请支付以下总金额。" },
};

// 「設定」で使える／使えないを選ぶ支払い方法。使えるものだけを {pay} と運賃の画面に並べる
const PAYS = {
  ic: { ja: "ICカード", en: "IC card (Suica, ICOCA…)", zh: "交通IC卡（Suica、ICOCA等）", label: "Suica・ICOCAなどのICカード" },
  card: { ja: "クレジットカード", en: "credit card", zh: "信用卡", label: "クレジットカード" },
  qr: { ja: "QRコード決済", en: "QR code", zh: "二维码", label: "QRコード決済" },
};
