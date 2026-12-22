#!/usr/bin/env node
/**
 * Extracts curated beginner Simplified Chinese character stroke data from
 * `node_modules/hanzi-writer-data` (Make Me a Hanzi) into `apps/web/src/data/hanziCore.json`.
 *
 * Output schema per character:
 *   { strokes: string[], medians: number[][][], radStrokes?: number[] }
 *
 * Usage: node scripts/extract-hanzi-core.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

// Resolve hanzi-writer-data directory across root or workspace node_modules
const CANDIDATE_DATA_DIRS = [
  path.join(ROOT, 'node_modules', 'hanzi-writer-data'),
  path.join(ROOT, 'apps', 'web', 'node_modules', 'hanzi-writer-data'),
];

const DATA_DIR = CANDIDATE_DATA_DIRS.find((dir) => fs.existsSync(path.join(dir, '一.json')));
if (!DATA_DIR) {
  console.error('ERROR: Could not locate hanzi-writer-data in node_modules. Run `npm.cmd install` first.');
  process.exit(1);
}

const CHAR_GROUPS = {
  // 8 fundamental strokes (永字八法) + basic stroke demo chars
  strokes8: '永一丨丿丶乙乛亅十人八大小山口日月上下工土子女飞门',
  // 7 core stroke-order rule demo pairs
  rules7: '十干人八三立川好月问日国小水',
  // 45 core radical standalone & representative characters
  radicals45: '人口女子手心目耳足言页日月水火木土山石雨金草竹广门户车食衣贝刀力玉王走立见寸戈欠',
  // Stage 1-5 curated HSK 1-2 structural characters (~180+ chars from #6)
  stage1: '一二三十人八大小山口日月上下工土子女飞门',
  stage2: '木火水天太手中四五六七九零不书友车见午牛气田白目石电本东北去出写乐汉永两百千',
  stage3: '你好他她们妈吃喝叫吗呢吧哪听说话读请语课谁忙很住作饭钱明时昨晚谢帮她给找打玩唱跳休红绿蓝',
  stage4: '早星是爸哥家字学客室觉买卖菜茶苹笑笔等思想忘怎您爱岁贵累点热票草花雪云男笑答备常最',
  stage5: '回国园图同问间医这进近远送过还道边起走病店坐些桌椅穿睡歌影院馆帮风气左右边前后里外',
  // 16 Tone-pair matrix examples (4x4)
  tonePairs: '咖啡中国开始高兴明天学习苹果学校老师美国你好米饭面包问题电脑再见',
  // Ultra-basic dialogue & grammar characters
  dialoguesAndGrammar:
    '我是越南叫什么名字谢对不起没关系很忙爸妈哥姐弟妹家几点现在多少钱买卖吃喝茶菜请哪儿去来坐热冷喜欢看书听音乐说汉语怎样写读会能可以想要过了的得和比因为所虽然但先后边医院馆店桌椅穿睡觉影歌帮票贵累岁您爱思忘笑笔等客室早星期昨晚时间住作谁课话呢吧吗他她们东西北出白田气牛午友本四五六七九零两百千回国园图同这那进近远送还道病些',
  // Extra essential HSK 1 grammar, time, measure & daily chars (keeps bundle ~280-300 chars / ~240 KB gz)
  extraCore:
    '年号今周末分半候朋个位条张件双只杯块元便宜每着啊呀它自己别都也就才只又更非常或者跟把被给让离从用前左右里外旁边新旧快慢长短猫狗鱼鸟花雨雪风',
  // Wave 4 Month-2 grammar, complements & real-life daily characters
  month2GrammarDaily:
    '把被着完懂错找放拿关离越次遍往向如除久扫擦洗坏破丢掉忘搬带借还寄修换退尝辣甜咸淡饱饿渴痛疼药休息帮忙谢抱歉怕急慢快错对准备',
  // Wave 21 Travel, Real-Life Situations & Pocket Phrasebook characters (~435 total offline Hanzi)
  travelSituations:
    '外卖快递门票拍照发烧咳嗽药医生微扫找零刷卡现金换空调房密码退检火地辣糖冰斤便宜结账打包散步公园游泳篮球足球钢琴晴雨冷热祝愉快身体饱辛苦车路钱块茶水饭吃喝买快慢左右机航护签铁站李梯楼厕洗票单汤面鸡猪鲜酸急警',
};

// Deduplicate strictly to CJK Unified Ideographs + Extensions
const CJK_RE = /^[\u3400-\u4DBF\u4E00-\u9FFF]$/;
const charSet = new Set();
for (const groupStr of Object.values(CHAR_GROUPS)) {
  for (const ch of Array.from(groupStr)) {
    if (CJK_RE.test(ch)) {
      charSet.add(ch);
    }
  }
}

const sortedChars = Array.from(charSet);
const extracted = {};
const missing = [];

for (const ch of sortedChars) {
  const filePath = path.join(DATA_DIR, `${ch}.json`);
  if (!fs.existsSync(filePath)) {
    missing.push(ch);
    continue;
  }

  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (!Array.isArray(raw.strokes) || !Array.isArray(raw.medians)) {
    throw new Error(`Invalid stroke payload for character "${ch}"`);
  }
  if (raw.strokes.length === 0 || raw.strokes.length !== raw.medians.length) {
    throw new Error(
      `Stroke/median length mismatch for "${ch}": strokes=${raw.strokes.length}, medians=${raw.medians.length}`
    );
  }

  // Round median coordinates to integers to keep JSON compact without visual loss
  const medians = raw.medians.map((stroke) =>
    stroke.map(([x, y]) => [Math.round(x), Math.round(y)])
  );

  const entry = {
    strokes: raw.strokes,
    medians,
  };
  if (Array.isArray(raw.radStrokes) && raw.radStrokes.length > 0) {
    entry.radStrokes = raw.radStrokes;
  }

  extracted[ch] = entry;
}

const outDir = path.join(ROOT, 'apps', 'web', 'src', 'data');
fs.mkdirSync(outDir, { recursive: true });

// Full offline reference file (used by unit tests & offline integrity checks)
const outPath = path.join(outDir, 'hanziCore.json');
const jsonText = JSON.stringify(extracted);
fs.writeFileSync(outPath, jsonText, 'utf8');

// Split into two byte-balanced lazy chunks (< 480 KB raw each, keeping starter & Month-1 chars in A!)
const keys = Object.keys(extracted);
const totalRawBytes = Buffer.byteLength(jsonText, 'utf8');
const targetABytes = Math.floor(totalRawBytes * 0.5);
const partA = {};
const partB = {};
let accABytes = 2;
let inA = true;
for (const k of keys) {
  const entryBytes = Buffer.byteLength(`"${k}":${JSON.stringify(extracted[k])},`, 'utf8');
  if (inA && accABytes + entryBytes <= targetABytes) {
    partA[k] = extracted[k];
    accABytes += entryBytes;
  } else {
    inA = false;
    partB[k] = extracted[k];
  }
}
const countA = Object.keys(partA).length;
const countB = Object.keys(partB).length;
const partAText = JSON.stringify(partA);
const partBText = JSON.stringify(partB);
fs.writeFileSync(path.join(outDir, 'hanziCoreA.json'), partAText, 'utf8');
fs.writeFileSync(path.join(outDir, 'hanziCoreB.json'), partBText, 'utf8');

const rawBytes = Buffer.byteLength(jsonText, 'utf8');
const gzBytes = zlib.gzipSync(jsonText).length;
const count = keys.length;

console.log(`Extracted ${count} Simplified Hanzi characters into ${path.relative(ROOT, outPath)}`);
console.log(`Total Raw JSON: ${(rawBytes / 1024).toFixed(1)} KB | Gzipped: ${(gzBytes / 1024).toFixed(1)} KB`);
console.log(
  `Split chunks: hanziCoreA.json (${countA} chars, ${(Buffer.byteLength(partAText, 'utf8') / 1024).toFixed(1)} KB raw) + hanziCoreB.json (${countB} chars, ${(Buffer.byteLength(partBText, 'utf8') / 1024).toFixed(1)} KB raw)`
);
if (missing.length > 0) {
  console.log(`Skipped ${missing.length} stroke-only/unavailable codepoints: ${missing.join(', ')}`);
}
if (count < 240) {
  console.error(`ERROR: Expected at least 240 extracted characters, got ${count}`);
  process.exit(1);
}
