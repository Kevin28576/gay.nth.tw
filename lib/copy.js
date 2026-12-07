// 所有文案集中在這裡：伺服器與分享預覽圖（tools/render-og.ps1）共用
import crypto from 'node:crypto';

// 評語：依分數決定（每個分數固定一句，分享預覽圖才能對得上）
// [最低分, 評語]，由低到高排列
export const COMMENTS = [
  [0, '直到不行，連尺都甘拜下風。'],
  [5, '直得像板南線，一路通到底。'],
  [10, '幾乎是直的，但偶爾偷聽 Lady Gaga。'],
  [15, '衣櫃裡全是格子襯衫，而且是同一件。'],
  [20, '聽到蔡依林前奏，會不自覺點頭。'],
  [25, '微彎，像剛煮好的義大利麵。'],
  [30, '有在追變裝皇后秀，只是還不敢說。'],
  [35, '朋友說你品味變好了，你只回「還好啦」。'],
  [40, '半糖去冰，剛剛好。'],
  [45, '一半一半，像鴛鴦火鍋。'],
  [50, '五五波，宇宙還在幫你擲硬幣。'],
  [55, '彎得很有品味，穿搭一定很好看。'],
  [60, 'KTV 必點〈彩虹〉，而且會飆高音。'],
  [65, '為了遊行，已經默默買好新衣服。'],
  [70, '衣櫃門已經快關不起來了。'],
  [75, '手機相簿一半是貓，一半是帥哥美女。'],
  [80, '限時動態自帶彩虹濾鏡。'],
  [85, '彩虹本虹，走路自帶 BGM。'],
  [90, '你一出門，天空就自動出彩虹。'],
  [95, '測量儀爆表，你就是遊行的主角。'],
  [100, '滿分！彩虹看到你都要喊一聲前輩。'],
];

// 推薦活動時的推坑句：依分數分級，同級內依名字挑一句（同名字永遠同一句）
export const PITCHES = [
  [0, [
    '盟友也超歡迎！拿塊手舉牌在路邊揮手，就是最好的入門。',
    '不用很彩虹也能去，現場最缺的就是幫大家拍照的人。',
    '揪朋友一起去，邊走邊吃路邊攤，就當逛夜市。',
    '去看看吧，彩虹市集的小東西真的很好買。',
  ]],
  [25, [
    '去感受一下現場氣氛吧，說不定會發現新的自己。',
    '先從貼一張彩虹貼紙開始，下一步就是跟著走一段。',
    '隊伍裡放的歌比你的歌單還好聽，去聽聽。',
    '戴個彩虹手環就出發，低調參加也很可以。',
  ]],
  [50, [
    '準備好亮片和防曬，這場根本為你量身打造。',
    '約好姊妹兄弟排好隊形，那條街的焦點就是你們。',
    '帶一面旗子去，拍照記得站 C 位。',
    '穿上你最敢穿的那套，這天沒人會說太多。',
  ]],
  [75, [
    '你不去，遊行就少一台花車。機票可以買了。',
    '請假單先送出去，這場你是主角不是觀眾。',
    '花車上那個位置，一直在等你。',
    '行李箱一半裝衣服，一半裝亮片。',
  ]],
];

function hashInt(salt, text) {
  const key = String(text).trim().toLowerCase().normalize('NFKC');
  return crypto.createHash('sha256').update(salt + key).digest().readUInt32BE(0);
}

// 同一個名字永遠得到同一個分數（才有梗）
export function rainbowScore(name) {
  return hashInt('rainbow:', name) % 101; // 0 ~ 100
}

function tierOf(list, score) {
  let hit = list[0][1];
  for (const [min, v] of list) if (score >= min) hit = v;
  return hit;
}

export function commentFor(score) {
  return tierOf(COMMENTS, score);
}

export function pitchFor(score, name) {
  const options = tierOf(PITCHES, score);
  return options[hashInt('pitch:', name) % options.length];
}
