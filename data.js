// 質問文と、最初から入っている見本の路線です。
// 実際のバス会社の路線は、アプリの「設定」からExcelで登録します。
// ※路線、停留所、運賃はすべて架空のサンプルです。

// flat: 均一運賃（円）。書かなければ距離制。アプリの「設定」でも切り替え可。
const ROUTES = [
  { id: "sakura", ja: "さくら線", en: "Sakura Line", zh: "樱花线", stops: [
    { ja: "さくら駅前", en: "Sakura Station", zh: "樱花站前" },
    { ja: "本町一丁目", en: "Honmachi 1-chome", zh: "本町一丁目" },
    { ja: "市役所前", en: "City Hall", zh: "市政府前" },
    { ja: "中央公園", en: "Central Park", zh: "中央公园" },
    { ja: "美術館前", en: "Art Museum", zh: "美术馆前" },
    { ja: "大橋", en: "Ohashi Bridge", zh: "大桥" },
    { ja: "温泉入口", en: "Hot Spring Entrance", zh: "温泉入口" },
    { ja: "市民病院", en: "City Hospital", zh: "市民医院" } ] },
  { id: "minato", ja: "みなと線", en: "Minato Line", zh: "港口线", stops: [
    { ja: "さくら駅前", en: "Sakura Station", zh: "樱花站前" },
    { ja: "朝市通り", en: "Morning Market Street", zh: "早市街" },
    { ja: "水族館", en: "Aquarium", zh: "水族馆" },
    { ja: "みなと公園", en: "Harbor Park", zh: "港口公园" },
    { ja: "フェリー乗り場", en: "Ferry Terminal", zh: "渡轮码头" } ] },
  { id: "shiro", flat: 210, ja: "お城線", en: "Castle Line", zh: "古城线", stops: [
    { ja: "さくら駅前", en: "Sakura Station", zh: "樱花站前" },
    { ja: "お城前", en: "Castle", zh: "城堡前" },
    { ja: "茶屋街", en: "Teahouse District", zh: "茶屋街" },
    { ja: "寺町", en: "Teramachi (Temples)", zh: "寺町" },
    { ja: "展望台", en: "Observation Deck", zh: "观景台" } ] },
];

// 質問の label の空白は、ボタン内で改行してよい位置です。

// 乗った区間の数（1区間、2区間…）ごとの大人運賃。小児は半額で10円未満切り上げ。
const FARES = [180, 200, 240, 280, 320, 360, 400];

const SAMPLE = { id: "sample", name: "見本（架空の路線）", ic: false, routes: ROUTES.map(r => ({ ...r, steps: FARES })) };

const YES_NO = [
  { ja: "はい", en: "Yes", zh: "是" },
  { ja: "いいえ", en: "No", zh: "不是" },
];
const HAVE = [
  { ja: "持っています", en: "Yes, I have it", zh: "有" },
  { ja: "持っていません", en: "No, I don't", zh: "没有" },
];

// type: board/alight=停留所, people=人数, choice=選択式, tell=伝えるだけ
// more: 「ほかの案内」にまとめる  distanceOnly: 均一運賃の路線では出さない
// next: 回答のあと乗務員に勧める次の操作
const PHRASES = [
  { id: "board", group: "ask", distanceOnly: true, type: "board", label: "どこから 乗りましたか", next: ["people"],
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
      { ja: "クレジットカード・スマホ決済", en: "Credit card / phone payment", zh: "信用卡 / 手机支付", next: ["cardng"] },
      { ja: "乗車券・フリーパス", en: "Ticket or day pass", zh: "车票 / 一日券", next: ["showpass"] } ] },
  { id: "ticket", group: "ask", distanceOnly: true, type: "choice", label: "整理券は ありますか", next: ["board"],
    ja: "整理券（乗車時に取る番号の紙）はありますか。", en: "Do you have a numbered ticket from when you got on?", zh: "您有上车时领取的号码券吗？", options: HAVE },
  { id: "sick", group: "ask", type: "choice", label: "具合が 悪いですか",
    ja: "具合が悪いですか。", en: "Are you feeling unwell?", zh: "您身体不舒服吗？",
    options: [ ...YES_NO, { ja: "救急車を呼んでほしい", en: "Please call an ambulance", zh: "请叫救护车", urgent: true } ] },

  // ic は「設定」で使える／使えないが切り替わる
  { id: "ic", group: "tell", type: "tell", label: "Suica・ICOCA 使えません", next: ["change"],
    ja: "このバスではSuicaやICOCAは使えません。現金でお支払いください。", en: "Suica, ICOCA and other IC cards cannot be used on this bus. Please pay in cash.", zh: "本车不能使用Suica、ICOCA等交通IC卡，请用现金支付。",
    accepted: { label: "Suica・ICOCA 使えます", ja: "このバスではSuicaやICOCAが使えます。", en: "You can use Suica, ICOCA and other IC cards on this bus.", zh: "本车可以使用Suica、ICOCA等交通IC卡。" } },
  { id: "cardng", group: "tell", more: true, type: "tell", label: "カード・スマホは 使えません", next: ["change"],
    ja: "クレジットカードやスマホ決済は使えません。", en: "Credit cards and phone payments cannot be used on this bus.", zh: "本车不能使用信用卡或手机支付。" },
  { id: "change", group: "tell", type: "tell", label: "両替を お願いします",
    ja: "運賃箱の両替機で、先に両替してください。", en: "Please get change from the machine on the fare box first.", zh: "请先在投币箱的兑换机换零钱。" },
  { id: "bill", group: "tell", type: "tell", label: "両替は 千円札だけです",
    ja: "両替できるのは千円札だけです。一万円札・五千円札は両替できません。", en: "Only 1,000-yen bills can be changed. We cannot change 5,000 or 10,000-yen bills.", zh: "只能兑换1000日元纸币，不能兑换5000日元和10000日元纸币。" },
  { id: "nochange", group: "tell", type: "tell", label: "おつりは 出ません",
    ja: "おつりは出ません。ちょうどの金額を入れてください。", en: "No change is given. Please put in the exact fare.", zh: "不找零，请投入正好的金额。" },
  { id: "payoff", group: "tell", more: true, type: "tell", label: "降りるときに 払います",
    ja: "運賃は降りるときにお支払いください。", en: "Please pay when you get off.", zh: "请在下车时付款。" },
  { id: "taketicket", group: "tell", distanceOnly: true, type: "tell", label: "整理券を お取りください",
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
  dontKnow: { ja: "わからない", en: "I don't know", zh: "不知道" },
  route: { en: "Route", zh: "路线" },
  other: { en: "Speak or type", zh: "说话或打字" },
  ok: { ja: "わかりました", en: "OK, I understand", zh: "明白了" },
  notOk: { ja: "わかりません", en: "I don't understand", zh: "我不明白" },
  talkQ: { ja: "お話しください。", en: "Tell the driver", zh: "请告诉司机" },
  send: { en: "Show the driver", zh: "给司机看" },
  typeHere: { en: "Type here", zh: "在此输入" },
  listening: { en: "Listening… tap to stop", zh: "正在听…点按停止" },
  micFail: { en: "Could not hear you. Try again, or type.", zh: "没有听清，请重试或打字。" },
  total: { ja: "お支払いは合計この金額です。", en: "Please pay this amount in total.", zh: "请支付以下总金额。" },
  cash: { en: "Cash only", zh: "仅限现金" },
  cashIc: { en: "Cash or IC card (Suica, ICOCA…)", zh: "现金或交通IC卡（Suica、ICOCA等）" },
};
