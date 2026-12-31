// 紹介ページの絵を作る：koma-1〜4.svg（4コマ）と routes.svg（路線図の背景）。node make-koma.cjs
// 4コマ：運転士の苦労→解決。フロントガラス側から車内を見た構図（左が運転士、右がお客様、奥が通路）
const fs=require('fs');
const G='#0b4a9b',APP='#0b5a3c',INK='#16202c',SOFT='#edf3fa',MID='#cbdaec',NAVY='#27365a',GRAY='#8d98a6',SK='#f3cfae';
const T=(x,y,s,t,o='')=>`<text x="${x}" y="${y}" font-size="${s}" font-weight="700" text-anchor="middle" ${/font-family/.test(o)?"":JP} ${o}>${t}</text>`;
const JP='font-family="BIZ UDPGothic,Hiragino Sans,Noto Sans JP,sans-serif"';
const EN='font-family="Segoe UI,Roboto,Helvetica Neue,Arial,sans-serif"',ZH='font-family="Microsoft YaHei,PingFang SC,Noto Sans SC,sans-serif"';
// 顔。dir=-1左向き 1右向き 0正面
const FACE={
 ask:{b:'M-16 -13q6 -6 12 -3M6 -16q6 -3 12 3',m:'<ellipse cx="2" cy="19" rx="7" ry="8" fill="#8c3b32"/>'},
 trouble:{b:'M-18 -10l12 -6M6 -16l12 6',m:'<path d="M-8 21q3 -6 6 -2t6 -2t5 2" />'},
 talk:{b:'M-18 -10l12 -6M6 -16l12 6',m:'<ellipse cx="1" cy="19" rx="9" ry="6" fill="#8c3b32"/>'},
 smile:{b:'M-17 -14q6 -6 12 -2M5 -16q6 -4 12 2',m:'<path d="M-11 13q12 14 23 0" />'},
 wait:{b:'M-17 -14h12M5 -14h12',m:'<path d="M-7 20q7 -7 14 0" />'}};
const face=(f,d)=>`<g transform="translate(${d*10} 0)"><g fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="${FACE[f].b}"/>${FACE[f].m}</g>${f==='smile'?`<path d="M-15 2q4 -6 8 0M7 2q4 -6 8 0" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`:`<circle cx="-11" cy="1" r="4.2" fill="${INK}"/><circle cx="11" cy="1" r="4.2" fill="${INK}"/>`}</g>`;
const sweat=(x,y)=>`<path d="M${x} ${y}q-9 13 0 17q9 -4 0 -17z" fill="#8cc5dd"/>`;
const arm=(p,c,hx,hy)=>`<path d="${p}" fill="none" stroke="${c}" stroke-width="25" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${hx}" cy="${hy}" r="13" fill="${SK}"/>`;
const HAIR={
 short:c=>`<path d="M-43 2C-48 -58 48 -58 43 2C38 -14 30 -22 12 -23C-8 -20 -30 -24 -43 2z" fill="${c}"/>`,
 bob:c=>`<path d="M-46 36C-58 -66 58 -66 46 36L34 36C40 0 34 -20 10 -24C-10 -18 -34 -18 -35 36z" fill="${c}"/>`,
 bald:c=>`<path d="M-43 8C-46 -8 -42 -18 -36 -22L-34 6zM43 8C46 -8 42 -18 36 -22L34 6z" fill="${c}"/>`,
 bun:c=>`<circle cx="0" cy="-50" r="15" fill="${c}"/><path d="M-43 4C-48 -56 48 -56 43 4C34 -20 16 -26 0 -26S-34 -20 -43 4z" fill="${c}"/>`};
const cap=`<path d="M-44 -14C-52 -58 52 -58 44 -14z" fill="${NAVY}"/><path d="M-46 -20h92v11h-92z" fill="${GRAY}"/><path d="M-40 -9q50 14 86 0z" fill="${INK}" transform="translate(6 0)"/><circle cx="4" cy="-33" r="7" fill="#d5dbe2"/>`;
const who=(x,y,s,{f,d=0,hair='short',hc='#3a2c25',c,over='',back='',hat='',mid=''})=>`<g transform="translate(${x} ${y}) scale(${s})">${back}<path d="M-62 260V92C-62 62 -40 52 -18 50H18C40 52 62 62 62 92V260z" fill="${c}"/>${mid}<rect x="-13" y="30" width="26" height="26" rx="8" fill="#e5bb97"/><circle r="42" fill="${SK}"/>${hat?'':HAIR[hair](hc)}${face(f,d)}${hat}${over}</g>`;
const uni=`<path d="M-20 50L0 78L20 50z" fill="#fff"/><path d="M-5 60h10l4 40l-9 12l-9 -12z" fill="${GRAY}"/><path d="M-46 66l22 -8M46 66l-22 -8" stroke="${GRAY}" stroke-width="5"/>`;
const driver=(f,o='',d=1)=>who(100,216,1,{f,d,c:NAVY,mid:uni,hat:cap,over:o,back:`<rect x="-74" y="20" width="148" height="260" rx="28" fill="#a9b5c4"/>`});
const wheel=`<g fill="none" stroke="${INK}"><ellipse cx="92" cy="404" rx="82" ry="34" stroke-width="13"/></g>`;
const box=`<g><rect x="184" y="312" width="66" height="110" rx="8" fill="#6f7c8c"/><rect x="178" y="298" width="78" height="22" rx="7" fill="${INK}"/><rect x="196" y="332" width="42" height="24" rx="4" fill="#fff"/><path d="M203 344h28" stroke="#6f7c8c" stroke-width="4"/></g>`;
const pack=`<path d="M22 60C70 50 88 76 86 120V220H40z" fill="#c4663f"/><path d="M62 120h22v52h-22z" fill="#a5522f"/>`;
const strap=`<path d="M-34 56V130M36 56V130" stroke="#a5522f" stroke-width="12"/>`;
const guest=(f,o='')=>who(306,222,1,{f,d:-1,hair:'bob',hc:'#7a4a2b',c:'#e9dcc3',back:pack,mid:strap,over:o});
const bus=`<rect width="400" height="400" fill="${SOFT}"/><rect y="0" width="400" height="26" fill="${MID}"/><path d="M0 120H112V232H0zM288 120H400V232H288z" fill="#fff"/><rect x="136" y="112" width="128" height="104" rx="10" fill="#fff"/><path d="M136 190h128v16q0 10 -10 10h-108q-10 0 -10 -10zM0 206H112V232H0zM288 206H400V232H288z" fill="${MID}"/><path d="M124 26V400M276 26V400" stroke="${MID}" stroke-width="8"/>`;
const bub=(x,y,w,h,tx,ty,fill,inner)=>`<path d="M${tx-14} ${y+h-6}L${tx} ${ty}L${tx+16} ${y+h-6}z" fill="${fill}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="${fill}" stroke="${INK}" stroke-width="4"/><path d="M${tx-11} ${y+h-5}h23v8h-23z" fill="${fill}"/>${inner}`;
const q=(x,y,s,r=0)=>`<text x="${x}" y="${y}" font-size="${s}" font-weight="700" fill="${G}" stroke="#fff" stroke-width="8" paint-order="stroke" text-anchor="middle" transform="rotate(${r} ${x} ${y})" font-family="Segoe UI,Roboto,Arial,sans-serif">?</text>`;
const k=[];
// 1 英語で尋ねられる
k[0]=bus+guest('ask',`<g transform="rotate(-14 -70 40)"><rect x="-98" y="18" width="50" height="34" rx="5" fill="#5b7fb5"/><path d="M-98 29h50" stroke="${INK}" stroke-width="7"/></g>`+arm('M-44 92L-66 122L-62 66','#e9dcc3',-62,60))+box+driver('trouble',sweat(-34,-6))+wheel
 +bub(146,34,240,104,300,166,'#fff',`<path d="M172 66q8 -14 16 0t16 0t16 0t16 0M250 66q7 -16 14 0t14 0M292 62q10 14 20 0t20 0t20 0M172 90h30M174 98h26M216 94q6 -14 12 0t12 0t12 0t12 0t12 0M292 90h26M294 98h22M332 94q8 -12 16 0t16 0M172 120q10 -14 20 0t20 0M228 116h34M230 124h30M276 120q6 -14 12 0t12 0t12 0t12 0M340 126q-2 -9 6 -10q7 -4 5 -11q-3 -7 -11 -2" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`)+q(48,140,64,-12)+q(100,120,44,8);
// 2 日本語では伝わらない
k[1]=bus+guest('trouble',sweat(36,-10)+arm('M-44 88L-66 140','#e9dcc3',-66,142))+box+driver('talk',arm('M46 88L92 116L84 66',NAVY,84,62))+wheel
 +bub(14,34,232,104,92,160,'#fff',T(130,78,32,'カードは')+T(130,118,32,'使えません'))+q(306,140,64,8)+q(356,158,44,16);
// 3 後ろに列、遅れ
const cl=(x,o,m)=>{const r=m*6*Math.PI/180,h=(285+m/2)*Math.PI/180;return `<g transform="translate(${x} 62)" opacity="${o}"><circle r="38" fill="#fff" stroke="${INK}" stroke-width="6"/><path d="M0 -30v6M30 0h-6M0 30v-6M-30 0h6" stroke="${INK}" stroke-width="4"/><path d="M0 0L${(24*Math.sin(r)).toFixed(1)} ${(-24*Math.cos(r)).toFixed(1)}M0 0L${(15*Math.sin(h)).toFixed(1)} ${(-15*Math.cos(h)).toFixed(1)}" stroke="${INK}" stroke-width="6" stroke-linecap="round"/></g>`};
k[2]=bus
 +who(214,136,.62,{f:'wait',hair:'bald',hc:'#9a9a94',c:'#8a7f9c'})
 +who(266,166,.7,{f:'trouble',hair:'bun',hc:'#2c2523',c:'#c98a8a'})
 +who(194,204,.8,{f:'wait',d:-.4,hair:'short',hc:'#2c2523',c:'#5b7fb5',over:`<path d="M-56 176L-54 108L-14 112" fill="none" stroke="#4c6e9f" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/><circle cx="-10" cy="112" r="12" fill="${SK}"/><rect x="-26" y="96" width="20" height="13" rx="4" fill="${INK}"/>`})
 +guest('trouble',sweat(36,-10))+box+driver('trouble',sweat(-34,-6)+sweat(-54,14))+wheel+cl(104,.3,0)+cl(204,.55,5)+cl(304,1,11)
 +`<g fill="${INK}"><circle cx="154" cy="62" r="4" opacity=".35"/><circle cx="254" cy="62" r="4" opacity=".6"/></g>`;
// 4 画面を見せる
k[3]=bus+`<path d="M172 256L150 150H258L202 256z" fill="${APP}" opacity=".18"/>`+guest('smile',arm('M-44 90L-68 118L-60 64','#e9dcc3',-60,58)+`<path d="M-60 50v-16" stroke="${SK}" stroke-width="11" stroke-linecap="round"/>`)+box+driver('smile',arm('M46 88L84 134L82 94',NAVY,82,96))+wheel
 +`<rect x="164" y="252" width="44" height="74" rx="8" fill="${INK}"/><rect x="168" y="257" width="36" height="64" rx="5" fill="${APP}"/><path d="M174 270h24M174 279h18M174 292h24" stroke="#fff" stroke-width="4"/>`+`<circle cx="184" cy="326" r="12" fill="${SK}"/>`
 +`<g fill="#fff"><rect x="14" y="16" width="372" height="140" rx="18" fill="${APP}" stroke="#fff" stroke-width="6"/>${T(200,58,30,'Credit cards cannot be',EN)}${T(200,92,30,'used on this bus.',EN)}${T(200,136,30,'本车不能使用信用卡。',ZH)}</g>`;
k.forEach((s,i)=>fs.writeFileSync(`koma-${i+1}.svg`,`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">${s}</svg>\n`));
// 路線図：45度で曲がる線と停留所
const L=[['#e5484d','M-20 90H330L470 230H820L960 90H1620',[[180,90],[600,230],[740,230],[1160,90],[1400,90]]],
 ['#f28c28','M-20 330H210L390 510H760L900 370H1200L1330 500H1620',[[110,330],[560,510],[1050,370],[1450,500]]],
 ['#f5c518','M250 -20V170L90 330V720',[[250,60],[90,460],[90,600]]],
 ['#2fb574','M-20 610H470L690 390V230L840 80V-20',[[230,610],[690,310]]],
 ['#4cc3f0','M1120 -20V200L980 340V560L1130 710V730',[[1120,140],[980,460]]],
 ['#b98be0','M560 720V620L700 480H1130L1360 250H1620',[[880,480],[1480,250]]],
 ['#f08cb4','M1400 -20V330L1230 500V720',[[1400,200],[1230,610]]]];
fs.writeFileSync('routes.svg',`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 700" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke-width="12" stroke-linejoin="round">${L.map(([c,d])=>`<path d="${d}" stroke="${c}"/>`).join('')}</g><g fill="#fff" stroke-width="6">${L.map(([c,,p])=>p.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="11" stroke="${c}"/>`).join('')).join('')}</g></svg>\n`);
console.log('koma-1〜4.svg と routes.svg を作りました');
