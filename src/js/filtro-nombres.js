// Filtro de nombres ofensivos (App Store 1.2 / Google Play UGC). Lo usan el juego (editor del Legajo) y el servidor
// (api/v1/jugador.js), así que no importa nada y no depende del navegador.
//
// 1) normalizar: minúsculas, sin tildes (solo en letras latinas: no toca el dakuten japonés ni el hangul), homoglifos
//    cirílicos → latinos, leetspeak (0→o 1→i|l 3→e 4→a 5→s 7→t @→a $→s !→i; también v→u) y sin caracteres invisibles.
// 2) Se parte en palabras por cualquier separador (espacio, punto, guion, _…). Las letras sueltas seguidas
//    ("p.u.t.a", "f u c k") se juntan en una palabra.
// 3) PALABRAS (cortas o ambiguas): solo si una palabra entera coincide (también con letras repetidas
//    colapsadas: "puuuta", "asssss", y con plural -s/-es). Así "Scunthorpe", "Assis", "Hancock" o "análisis" pasan.
// 4) SUBCADENAS (largas e inequívocas, y las de japonés/coreano, que no usan espacios): en cualquier parte del
//    nombre con los separadores quitados ("xXpendejoXx", "f-a-g-g-o-t").
// Lista compacta a propósito: insultos discriminatorios, términos sexuales y violentos, en los 8 idiomas.
// Nada de malas palabras suaves ni de palabras que también son nombres o apodos comunes ("Negro", "Kike", "Dick").

const PALABRAS = [
  // es (incl. rioplatense y Latam)
  'puta', 'puto', 'putita', 'putito', 'trolo', 'trola', 'pija', 'verga', 'culo', 'culiao', 'culiado', 'mierda', 'hdp',
  'forro', 'conchuda', 'conchudo', 'cabron', 'marica', 'joto', 'chingada', 'chingar', 'follar', 'gonorrea', 'sudaca',
  'mongolo', 'sidoso', 'matate', 'bastardo', 'pajero', 'pajera', 'zorrita', 'tetas', 'pene', 'vagina', 'nazi', 'kkk',
  // en
  'fuck', 'shit', 'cunt', 'twat', 'bitch', 'whore', 'slut', 'ass', 'cock', 'pussy', 'penis', 'cum', 'jizz', 'milf',
  'porn', 'fag', 'retard', 'retarded', 'tranny', 'dyke', 'chink', 'spic', 'paki', 'gook', 'beaner', 'rape', 'rapist',
  'kys', 'hentai', 'heil',
  // pt
  'foda', 'fodase', 'merda', 'viado', 'corno', 'cu', 'piroca', 'estupro', 'xota',
  // fr
  'pute', 'salope', 'encule', 'nique', 'ntm', 'fdp', 'tapette', 'negre', 'merde', 'batard', 'viol', 'chienne',
  // de
  'hure', 'fick', 'neger', 'spast', 'schlampe', 'fotze', 'scheisse', 'nutte', 'kanake',
  // it
  'cazzo', 'figa', 'minchia', 'frocio', 'terrone', 'stupro', 'puttana', 'zoccola',
  // ja / ko (cortas: solo como palabra entera)
  'ちんこ', 'まんこ', 'しね', '시발', 'ㅅㅂ', 'ㅆㅂ', '보지', '자지', '좆'
];

const SUBCADENAS = [
  // es
  'hijodeputa', 'hijueputa', 'conchatumadre', 'conchadetumadre', 'conchasumadre', 'chupapija', 'chupaverga',
  'mamaguevo', 'mamahuevo', 'malparido', 'pendejo', 'pendeja', 'maricon', 'chingatumadre', 'negrata', 'mogolico',
  'violador', 'violacion', 'pedofilo', 'putamadre', 'pelotudo', 'pelotuda', 'cagatumadre', 'comemierda', 'tragaleche',
  'chupapene', 'puticlub',
  // en
  'fuck', 'motherf', 'nigger', 'nigga', 'faggot', 'cocksucker', 'dickhead', 'bullshit', 'shithead', 'wetback',
  'raghead', 'blowjob', 'dildo', 'porno', 'pedophile', 'paedophile', 'molester', 'killyourself', 'hitler', 'siegheil',
  'whitepower', 'gaschamber', 'masturbat', 'cumshot', 'gangbang', 'bukkake',
  // pt
  'caralho', 'buceta', 'boceta', 'arrombad', 'cuzao', 'paunocu', 'filhodaputa', 'vagabunda', 'estuprador', 'punheta',
  'xoxota', 'vaitomarnocu', 'tomarnocu',
  // fr
  'putain', 'connard', 'connasse', 'niquetamere', 'ntamere', 'enculer', 'bougnoule', 'violeur', 'pedophile', 'filsdepute',
  // de
  'wichser', 'arschloch', 'schwuchtel', 'hurensohn', 'missgeburt', 'judensau', 'vergewaltig', 'ficken', 'ficker',
  'fickdich', 'kinderschander',
  // it
  'vaffanculo', 'fanculo', 'stronzo', 'stronza', 'coglione', 'mignotta', 'ricchione', 'porcodio', 'dioporco', 'stupratore',
  'figlio di puttana'.replace(/ /g, ''),
  // ja
  'ちんぽ', 'おまんこ', 'せっくす', 'しねよ', '死ね', '殺す', 'きちがい', '基地外', 'がいじ', 'れいぷ', 'にがー',
  '池沼', '強姦', '売春', '支那人', '淫乱', 'ちょうせんじん死',
  // ko
  '씨발', '씨바', '병신', '븅신', '개새끼', '개새기', '섹스', '강간', '니거', '창녀', '미친놈', '미친년', '느금마', '니애미',
  '좆같', '좆까'
];

const LEET_I = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i', '|': 'l' };
const LEET_L = { ...LEET_I, 1: 'l' };
const HOMOGLIFOS = { а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', к: 'k', і: 'i', ј: 'j', ѕ: 's', ο: 'o', α: 'a', ε: 'e', ι: 'i', κ: 'k', ν: 'v', τ: 't', ρ: 'p' };
const LIGADURAS = { ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', ł: 'l', đ: 'd', ð: 'd', þ: 'th', ı: 'i' };

// Katakana → hiragana: una sola entrada cubre las dos escrituras ("チンコ" = "ちんこ").
const aHiragana = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));

function base(txt) {
  return aHiragana(String(txt ?? '').normalize('NFKC').toLowerCase()
    .replace(/[​-‏⁠﻿­]/g, '')
    .normalize('NFD').replace(/([a-z])[̀-ͯ]+/g, '$1').normalize('NFC')
    .replace(/[^\u0000-\u007f]/g, c => HOMOGLIFOS[c] || LIGADURAS[c] || c));
}
const leet = (s, mapa) => s.replace(/[0134579@$!|]/g, c => mapa[c]);

// Normalización canónica (1→i). Exportada para pruebas y para quien quiera comparar nombres.
export const normalizarNombre = txt => leet(base(txt), LEET_I);

const colapsar = (s, max) => s.replace(/(.)\1+/gu, (m, c) => c.repeat(Math.min(max, m.length)));
const SEP = /[^\p{L}\p{N}]+/u;

const SET_PALABRAS = new Set(PALABRAS.map(normalizarNombre));
const LISTA_SUB = [...new Set(SUBCADENAS.map(normalizarNombre))];

function palabraMala(p) {
  if (!p) return false;
  const formas = new Set([p, colapsar(p, 2), colapsar(p, 1)]);
  for (const f of [...formas]) {
    if (f.length >= 4 && f.endsWith('es')) formas.add(f.slice(0, -2));
    if (f.length >= 4 && f.endsWith('s')) formas.add(f.slice(0, -1));
  }
  for (const f of formas) if (SET_PALABRAS.has(f)) return true;
  return false;
}

function variante(s) {
  const tokens = s.split(SEP).filter(Boolean);
  // Letras sueltas seguidas ("p.u.t.a") → una palabra
  const palabras = [...tokens];
  let corrida = '';
  for (const t of [...tokens, '']) {
    if ([...t].length === 1) { corrida += t; continue; }
    if ([...corrida].length >= 2) palabras.push(corrida);
    corrida = '';
  }
  if (palabras.some(palabraMala)) return true;
  const junto = tokens.join('');
  const j2 = colapsar(junto, 2), j1 = colapsar(junto, 1);
  return LISTA_SUB.some(e => junto.includes(e) || j2.includes(e) || (colapsar(e, 1) === e && j1.includes(e)));
}

// true si el nombre tiene un término ofensivo. Prueba las dos lecturas del 1 (i / l) y la v como u.
export function nombreInapropiado(nombre) {
  const b = base(nombre);
  if (!b.trim()) return false;
  const i = leet(b, LEET_I);
  // "pvta", "fvck": la v como u (tercera lectura)
  return variante(i) || variante(leet(b, LEET_L)) || (i.includes('v') && variante(i.replace(/v/g, 'u')));
}
