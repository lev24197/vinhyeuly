import { useEffect, useState } from 'react';
import type { GameId } from '@couple-games/shared';
import { awardPetTreats } from './couplePetStore';
import { COUPLE_PROGRESS_STORAGE_KEY, loadCoupleProgress } from './coupleProgress';

export const FORTUNE_STORAGE_KEY = 'gg2d_daily_fortune_v1';
export const FORTUNE_CHANGE_EVENT = 'gg2d-daily-fortune-change';
const PROGRESS_CHANGE_EVENT = 'gg2d-couple-progress-change';

export const FORTUNE_REWARD_XP = 20;
export const FORTUNE_REWARD_TREATS = 2;

export type FortuneTier = 'dai_cat' | 'thuong_cat' | 'trung_cat';

export interface CoupleFortuneSlip {
  id: string;
  number: number;
  tier: FortuneTier;
  tierLabel: string;
  emoji: string;
  title: string;
  verse: string;
  advice: string;
  luckyColor: string;
  luckyColorHex: string;
  luckyGameId: GameId;
}

export interface DailyFortuneState {
  todayKey: string;
  hasDrawnToday: boolean;
  todaySlip: CoupleFortuneSlip | null;
  lastDrawnDate: string | null;
  lastSlipId: string | null;
  totalDraws: number;
  recentSlipIds: string[];
  updatedAt: number;
}

export interface DrawFortuneResult {
  drawn: boolean;
  xpAwarded: number;
  treatsAwarded: number;
  slip: CoupleFortuneSlip;
  state: DailyFortuneState;
}

interface StoredFortuneRecord {
  lastDrawnDate: string | null;
  lastSlipId: string | null;
  totalDraws: number;
  recentSlipIds: string[];
  updatedAt: number;
}

export const COUPLE_FORTUNE_SLIPS: readonly CoupleFortuneSlip[] = [
  {
    id: 'fortune_01',
    number: 1,
    tier: 'dai_cat',
    tierLabel: 'ĐẠI CÁT',
    emoji: '🌟',
    title: 'Song Hỷ Lâm Môn',
    verse: 'Trăm hoa đua nở nắng hồng tươi,\nHai đứa kề vai rộn tiếng cười.',
    advice: 'Dành tặng người thương một lời khen bất ngờ và mở ngay 1 ván đấu đầy tiếng cười!',
    luckyColor: 'Đỏ Son May Mắn',
    luckyColorHex: '#E11D48',
    luckyGameId: 'monopoly',
  },
  {
    id: 'fortune_02',
    number: 2,
    tier: 'dai_cat',
    tierLabel: 'ĐẠI CÁT',
    emoji: '💖',
    title: 'Tâm Ý Tương Thông',
    verse: 'Chẳng cần nói hết vẫn hiểu nhau,\nMột ánh mắt trao ấm nhịp cầu.',
    advice: 'Thử độ ăn ý của hai đứa bằng vài câu hỏi tình yêu nhẹ nhàng tối nay nhé!',
    luckyColor: 'Hồng Đào Ngọt',
    luckyColorHex: '#EC4899',
    luckyGameId: 'couplequiz',
  },
  {
    id: 'fortune_03',
    number: 3,
    tier: 'thuong_cat',
    tierLabel: 'THƯỢNG CÁT',
    emoji: '🌸',
    title: 'Hoa Đào Khai Duyên',
    verse: 'Gió xuân khẽ lay cánh hoa rơi,\nLòng vui rộn rã phút thảnh thơi.',
    advice: 'Pha hai ly trà thơm, ngồi cạnh nhau hoặc gọi video làm một ván bài thư giãn!',
    luckyColor: 'Hồng Phấn Dịu',
    luckyColorHex: '#F472B6',
    luckyGameId: 'tienlen',
  },
  {
    id: 'fortune_04',
    number: 4,
    tier: 'dai_cat',
    tierLabel: 'ĐẠI CÁT',
    emoji: '👑',
    title: 'Vương Miện Đôi Uyên Ương',
    verse: 'Bàn cờ trí tuệ chẳng phân thua,\nThắng bại đều vui chuyện hẹn mùa.',
    advice: 'Ai thua ván này sẽ chiều người thắng một món ăn vặt yêu thích cuối tuần!',
    luckyColor: 'Vàng Hoàng Kim',
    luckyColorHex: '#F59E0B',
    luckyGameId: 'chess',
  },
  {
    id: 'fortune_05',
    number: 5,
    tier: 'thuong_cat',
    tierLabel: 'THƯỢNG CÁT',
    emoji: '🍀',
    title: 'Cỏ Bốn Lá Bình An',
    verse: 'Bình an ở lại giữa tim mình,\nChút lộc đầu ngày sáng lung linh.',
    advice: 'Nhắn ngay một câu chúc tốt lành để tiếp thêm năng lượng cho nửa kia hôm nay.',
    luckyColor: 'Xanh Ngọc Lục',
    luckyColorHex: '#10B981',
    luckyGameId: 'baucua',
  },
  {
    id: 'fortune_06',
    number: 6,
    tier: 'trung_cat',
    tierLabel: 'TRUNG CÁT',
    emoji: '🌙',
    title: 'Ánh Trăng Dịu Êm',
    verse: 'Đêm về gió mát ánh trăng thanh,\nGác lại âu lo giữ yên lành.',
    advice: 'Buổi tối hãy tạm cất việc bận sang một bên và kể nhau nghe 1 chuyện vui trong ngày.',
    luckyColor: 'Tím Oải Hương',
    luckyColorHex: '#8B5CF6',
    luckyGameId: 'lovestory',
  },
  {
    id: 'fortune_07',
    number: 7,
    tier: 'dai_cat',
    tierLabel: 'ĐẠI CÁT',
    emoji: '🔥',
    title: 'Nhịp Đập Bùng Nổ',
    verse: 'Hứng khởi tràn đầy suốt cả ngày,\nTay trong tay bước chẳng đổi thay.',
    advice: 'Đổi gió bằng một trận đấu tốc độ cao để hai đứa cùng hò reo hết cỡ!',
    luckyColor: 'Cam San Hô',
    luckyColorHex: '#EA580C',
    luckyGameId: 'airhockey',
  },
  {
    id: 'fortune_08',
    number: 8,
    tier: 'thuong_cat',
    tierLabel: 'THƯỢNG CÁT',
    emoji: '🌹',
    title: 'Hương Hồng Nồng Nàn',
    verse: 'Một đóa hoa thơm gửi người thương,\nNụ cười tỏa nắng suốt dặm trường.',
    advice: 'Gửi tặng nửa kia một bức thư tình ngắn trong mục Thư Tình ngay hôm nay!',
    luckyColor: 'Đỏ Nhung Sang',
    luckyColorHex: '#BE123C',
    luckyGameId: 'typinglove',
  },
  {
    id: 'fortune_09',
    number: 9,
    tier: 'thuong_cat',
    tierLabel: 'THƯỢNG CÁT',
    emoji: '☀️',
    title: 'Nắng Sớm Rạng Ngời',
    verse: 'Mây tan nắng đẹp mở đường hoa,\nChuyện nhỏ hóa vui tiếng hát ca.',
    advice: 'Rủ nhau vẽ vài hình ngộ nghĩnh và đoán ý nhau — cười bể bụng là chắc chắn!',
    luckyColor: 'Vàng Nắng Ấm',
    luckyColorHex: '#EAB308',
    luckyGameId: 'drawguess',
  },
  {
    id: 'fortune_10',
    number: 10,
    tier: 'dai_cat',
    tierLabel: 'ĐẠI CÁT',
    emoji: '💎',
    title: 'Viên Ngọc Quý Bên Nhau',
    verse: 'Trân quý từng giây ở cạnh người,\nNgọc ngà chẳng sánh ánh mắt cười.',
    advice: 'Hôm nay vận may xếp hình cực cao — hãy phá kỷ lục điểm số cùng nhau!',
    luckyColor: 'Xanh Kim Cương',
    luckyColorHex: '#0EA5E9',
    luckyGameId: 'lovematch',
  },
  {
    id: 'fortune_11',
    number: 11,
    tier: 'trung_cat',
    tierLabel: 'TRUNG CÁT',
    emoji: '🍃',
    title: 'Gió Nhẹ Qua Thềm',
    verse: 'Chậm rãi mà đi sẽ tới nơi,\nLắng nghe nhau nói ấm lòng người.',
    advice: 'Cùng chơi một ván cờ chiến thuật thư thái, vừa đánh vừa trò chuyện thật lâu.',
    luckyColor: 'Xanh Trà Matcha',
    luckyColorHex: '#059669',
    luckyGameId: 'oanquan',
  },
  {
    id: 'fortune_12',
    number: 12,
    tier: 'thuong_cat',
    tierLabel: 'THƯỢNG CÁT',
    emoji: '🎵',
    title: 'Giai Điệu Chung Đôi',
    verse: 'Hai nhịp tim hòa một khúc ca,\nDù xa hay gần vẫn thiết tha.',
    advice: 'Bật nhạc nền Lo-Fi và thử thách bắt nhịp âm nhạc cực cuốn ngay bây giờ!',
    luckyColor: 'Tím Mộng Mơ',
    luckyColorHex: '#7C3AED',
    luckyGameId: 'rhythmtap',
  },
  {
    id: 'fortune_13',
    number: 13,
    tier: 'dai_cat',
    tierLabel: 'ĐẠI CÁT',
    emoji: '🏮',
    title: 'Đèn Lồng Khai Lộc',
    verse: 'Ánh đèn đỏ thắm rực niềm vui,\nVận đỏ theo chân chẳng chịu lui.',
    advice: 'Hôm nay trực giác đoán màu cực nhạy — mở bát thử vận may đầu ngày nào!',
    luckyColor: 'Đỏ Lồng Đèn',
    luckyColorHex: '#DC2626',
    luckyGameId: 'xocdia',
  },
  {
    id: 'fortune_14',
    number: 14,
    tier: 'thuong_cat',
    tierLabel: 'THƯỢNG CÁT',
    emoji: '🌈',
    title: 'Cầu Vồng Sau Mưa',
    verse: 'Chút giận vu vơ hóa tiếng cười,\nCầu vồng bảy sắc rạng chân trời.',
    advice: 'Nếu có điều gì còn ngại nói, hãy hóa giải bằng một cái ôm và 1 ván vui nhẹ!',
    luckyColor: 'Xanh Thiên Thanh',
    luckyColorHex: '#38BDF8',
    luckyGameId: 'ludo',
  },
  {
    id: 'fortune_15',
    number: 15,
    tier: 'trung_cat',
    tierLabel: 'TRUNG CÁT',
    emoji: '🌺',
    title: 'Hương Sắc Ngọt Ngào',
    verse: 'Bông hoa nở muộn vẫn thơm lừng,\nChăm chút yêu thương chuyện chẳng ngừng.',
    advice: 'Ghé thăm Thú Cưng của hai đứa và cho bé ăn bánh quy vừa nhận được nhé!',
    luckyColor: 'Hồng Dâm Bụt',
    luckyColorHex: '#DB2777',
    luckyGameId: 'suikaduel',
  },
  {
    id: 'fortune_16',
    number: 16,
    tier: 'thuong_cat',
    tierLabel: 'THƯỢNG CÁT',
    emoji: '🎯',
    title: 'Nhất Tiễn Song Tâm',
    verse: 'Nhắm chuẩn mục tiêu phóng mũi tên,\nTrái tim hai đứa mãi kề bên.',
    advice: 'Tự tin thực hiện dự định hẹn hò mà hai đứa đã bàn từ lâu nhé!',
    luckyColor: 'Hổ Phách Ấm',
    luckyColorHex: '#D97706',
    luckyGameId: 'archeryduel',
  },
  {
    id: 'fortune_17',
    number: 17,
    tier: 'dai_cat',
    tierLabel: 'ĐẠI CÁT',
    emoji: '✨',
    title: 'Ngàn Sao Tỏa Sáng',
    verse: 'Đêm nay sao sáng rọi khung trời,\nChuyện tình hai đứa đẹp rạng ngời.',
    advice: 'Chụp lại một tấm Hộ Chiếu Tình Yêu để lưu giữ kỷ niệm rực rỡ của hôm nay!',
    luckyColor: 'Vàng Ánh Sao',
    luckyColorHex: '#FACC15',
    luckyGameId: 'heartcatcher',
  },
  {
    id: 'fortune_18',
    number: 18,
    tier: 'trung_cat',
    tierLabel: 'TRUNG CÁT',
    emoji: '🌊',
    title: 'Sóng Biển Dịu Dàng',
    verse: 'Biển xanh rì rào hát khúc êm,\nYêu thương lắng đọng mãi ngọt mềm.',
    advice: 'Rủ nhau chơi 1 ván cờ nhẹ nhàng để đầu óc thư thái sau giờ làm việc.',
    luckyColor: 'Xanh Biển Sâu',
    luckyColorHex: '#0284C7',
    luckyGameId: 'caro',
  },
  {
    id: 'fortune_19',
    number: 19,
    tier: 'thuong_cat',
    tierLabel: 'THƯỢNG CÁT',
    emoji: '🎀',
    title: 'Nơ Hồng Gắn Kết',
    verse: 'Sợi chỉ tơ hồng khéo buộc duyên,\nBên nhau vui vẻ suốt triền miên.',
    advice: 'Khám phá sở thích của nhau qua vài lựa chọn bất ngờ cực dễ thương!',
    luckyColor: 'Hồng Ruy Băng',
    luckyColorHex: '#F43F5E',
    luckyGameId: 'thisorthat',
  },
  {
    id: 'fortune_20',
    number: 20,
    tier: 'trung_cat',
    tierLabel: 'TRUNG CÁT',
    emoji: '🎋',
    title: 'Tre Xanh Vững Bền',
    verse: 'Gió thổi cành nghiêng gốc vẫn bền,\nNghĩa tình son sắt chẳng hề quên.',
    advice: 'Cùng ôn lại một kỷ niệm đẹp đầu tiên của hai đứa trong lúc chơi game nhé!',
    luckyColor: 'Xanh Tre Non',
    luckyColorHex: '#16A34A',
    luckyGameId: 'xiangqi',
  },
  {
    id: 'fortune_21',
    number: 21,
    tier: 'thuong_cat',
    tierLabel: 'THƯỢNG CÁT',
    emoji: '🍓',
    title: 'Dâu Ngọt Đầu Mùa',
    verse: 'Vị ngọt đầu môi chẳng muốn rời,\nChút chiều chuộng nhỏ ấm lòng người.',
    advice: 'Tự thưởng cho cả hai một món đồ uống hoặc tráng miệng ngọt ngào hôm nay!',
    luckyColor: 'Đỏ Dâu Tươi',
    luckyColorHex: '#E11D48',
    luckyGameId: 'pikachuconnect',
  },
  {
    id: 'fortune_22',
    number: 22,
    tier: 'dai_cat',
    tierLabel: 'ĐẠI CÁT',
    emoji: '💫',
    title: 'Sao Băng Ước Nguyện',
    verse: 'Một vệt sao băng lướt ngang trời,\nƯớc gì hai đứa cũng thành lời.',
    advice: 'Thêm ngay 1 điều ước chung mới vào Danh Sách Ước Mơ của hai đứa nhé!',
    luckyColor: 'Xanh Lam Ngọc',
    luckyColorHex: '#06B6D4',
    luckyGameId: 'minigolf',
  },
  {
    id: 'fortune_23',
    number: 23,
    tier: 'trung_cat',
    tierLabel: 'TRUNG CÁT',
    emoji: '💐',
    title: 'Bó Hoa Thân Thương',
    verse: 'Chẳng cần dịp lễ vẫn tặng hoa,\nNiềm vui nhỏ bé ấm mái nhà.',
    advice: 'Rèn trí nhớ ngọt ngào cùng nhau bằng một ván Lật Hình Cặp Đôi vui vẻ!',
    luckyColor: 'Tím Cẩm Tú',
    luckyColorHex: '#9333EA',
    luckyGameId: 'memory',
  },
  {
    id: 'fortune_24',
    number: 24,
    tier: 'thuong_cat',
    tierLabel: 'THƯỢNG CÁT',
    emoji: '🎉',
    title: 'Hội Ngộ Tròn Đầy',
    verse: 'Quân cờ nối nhịp chẳng rời xa,\nTiếng cười vang mãi khúc hoan ca.',
    advice: 'Khai tiệc mini-tournament 3 ván cùng nửa kia để khép lại ngày thật trọn vẹn!',
    luckyColor: 'Xanh Ngọc Bích',
    luckyColorHex: '#047857',
    luckyGameId: 'domino',
  },
  {
    id: 'fortune_25',
    number: 25,
    tier: 'dai_cat',
    tierLabel: 'ĐẠI CÁT',
    emoji: '🎆',
    title: 'Đèn Trời Chung Ước',
    verse: 'Ngàn hoa đăng sáng rực trời đêm,\nHai trái tim chung một ước êm.',
    advice: 'Cùng thả một chiếc Đèn Trời Ước Nguyện và viết điều ước ngọt ngào cho cả hai tối nay!',
    luckyColor: 'Vàng Đăng Lung Linh',
    luckyColorHex: '#F59E0B',
    luckyGameId: 'lanternsky',
  },
  {
    id: 'fortune_26',
    number: 26,
    tier: 'thuong_cat',
    tierLabel: 'THƯỢNG CÁT',
    emoji: '🐸',
    title: 'Vượt Nhịp Song Hành',
    verse: 'Qua đường tấp nập vẫn cầm tay,\nNhịp bước cùng nhau chẳng lạc ngày.',
    advice: 'Thử phản xạ cực đỉnh bằng một ván Qua Đường Siêu Tốc để cười thả ga nhé!',
    luckyColor: 'Xanh Lá Tươi Mát',
    luckyColorHex: '#16A34A',
    luckyGameId: 'crossyroad',
  },
  {
    id: 'fortune_27',
    number: 27,
    tier: 'dai_cat',
    tierLabel: 'ĐẠI CÁT',
    emoji: '♥️',
    title: 'Trăm Điểm Đồng Lòng',
    verse: 'Lá bài ghép điểm đẹp như mơ,\nDuyên thắm bên nhau chẳng đợi chờ.',
    advice: 'Hôm nay trực giác tính bài rất sắc — mở ngay một ván Cribbage Đếm Điểm thật cuốn!',
    luckyColor: 'Đỏ Cơ Ấm Áp',
    luckyColorHex: '#DC2626',
    luckyGameId: 'cribbage',
  },
  {
    id: 'fortune_28',
    number: 28,
    tier: 'thuong_cat',
    tierLabel: 'THƯỢNG CÁT',
    emoji: '🌼',
    title: 'Song Ngõ Khai Hoa',
    verse: 'Cặp quân tương xứng nhẹ nhàng tan,\nTâm trí an yên phúc ngập tràn.',
    advice: 'Pha một tách trà ấm và cùng nhau ghép đôi Mạt Chược Xếp Cặp thật thư giãn!',
    luckyColor: 'Vàng Cúc Dịu',
    luckyColorHex: '#CA8A04',
    luckyGameId: 'mahjongsol',
  },
  {
    id: 'fortune_29',
    number: 29,
    tier: 'trung_cat',
    tierLabel: 'TRUNG CÁT',
    emoji: '💡',
    title: 'Ý Nhị Trăm Miền',
    verse: 'Câu đố dân gian gợi tiếng cười,\nHai người ăn ý sáng niềm vui.',
    advice: 'Thử trí thông minh và nét hóm hỉnh của hai đứa với vài câu Đố Vui Dân Gian tối nay!',
    luckyColor: 'Cam Mật Ong',
    luckyColorHex: '#EA580C',
    luckyGameId: 'vietriddles',
  },
  {
    id: 'fortune_30',
    number: 30,
    tier: 'thuong_cat',
    tierLabel: 'THƯỢNG CÁT',
    emoji: '🚀',
    title: 'Nhảy Vút Trời Mây',
    verse: 'Bật cao chạm tới đám mây hồng,\nHạnh phúc dâng trào thỏa ước mong.',
    advice: 'Khởi động năng lượng tích cực bằng một màn đua độ cao Nhảy Lên Trời Cao nào!',
    luckyColor: 'Xanh Bầu Trời',
    luckyColorHex: '#0284C7',
    luckyGameId: 'doodlejump',
  },
  {
    id: 'fortune_31',
    number: 31,
    tier: 'trung_cat',
    tierLabel: 'TRUNG CÁT',
    emoji: '♟️',
    title: 'Tam Điểm Đồng Tâm',
    verse: 'Ba quân thẳng lối vững niềm tin,\nBền chặt bên nhau giữ nghĩa tình.',
    advice: 'Cùng đấu trí nhẹ nhàng với Cờ Chín Quân, vừa đi cờ vừa kể nhau nghe chuyện vui!',
    luckyColor: 'Nâu Gỗ Trầm',
    luckyColorHex: '#B45309',
    luckyGameId: 'ninemenmorris',
  },
  {
    id: 'fortune_32',
    number: 32,
    tier: 'thuong_cat',
    tierLabel: 'THƯỢNG CÁT',
    emoji: '🎴',
    title: 'Sắp Xếp Vẹn Tròn',
    verse: 'Mọi điều ngăn nắp hóa bình yên,\nChuyện nhỏ chuyện to cũng vẹn nguyên.',
    advice: 'Trổ tài sắp bài nhanh tay với một trận Đấu Bài Solitaire cực kỳ gay cấn!',
    luckyColor: 'Xanh Rừng Sâu',
    luckyColorHex: '#059669',
    luckyGameId: 'solitaireduel',
  },
  {
    id: 'fortune_33',
    number: 33,
    tier: 'trung_cat',
    tierLabel: 'TRUNG CÁT',
    emoji: '🎲',
    title: 'Ánh Mắt Đọc Lòng',
    verse: 'Chẳng giấu được nhau ánh mắt cười,\nĐoán ý đôi mình quá tuyệt vời.',
    advice: 'Thử xem ai đoán tâm lý chuẩn hơn trong một ván Xúc Xắc Đấu Trí vui hết nấc!',
    luckyColor: 'Tím Huyền Bí',
    luckyColorHex: '#7C3AED',
    luckyGameId: 'liarsdice',
  },
  {
    id: 'fortune_34',
    number: 34,
    tier: 'dai_cat',
    tierLabel: 'ĐẠI CÁT',
    emoji: '🏀',
    title: 'Cú Ném Hoàn Hảo',
    verse: 'Một đường cong đẹp lọt khung vàng,\nTình yêu thăng hoa rạng rỡ sang.',
    advice: 'Ai ghi điểm cao hơn trong ván Ném Rổ Cặp Đôi sẽ được chọn món tráng miệng tối nay!',
    luckyColor: 'Cam Rực Rỡ',
    luckyColorHex: '#F97316',
    luckyGameId: 'basketball',
  },
  {
    id: 'fortune_35',
    number: 35,
    tier: 'trung_cat',
    tierLabel: 'TRUNG CÁT',
    emoji: '⏳',
    title: 'Hành Trình Bền Bỉ',
    verse: 'Từng bước đều chân sẽ tới nhà,\nThời gian càng lâu càng thiết tha.',
    advice: 'Thư giãn cùng một ván Cờ Thỏ Cáo Backgammon cổ điển và lên kế hoạch đi chơi cuối tuần!',
    luckyColor: 'Vàng Cát Ấm',
    luckyColorHex: '#D97706',
    luckyGameId: 'backgammon',
  },
  {
    id: 'fortune_36',
    number: 36,
    tier: 'dai_cat',
    tierLabel: 'ĐẠI CÁT',
    emoji: '♠️',
    title: 'Át Chủ Bài Tình Yêu',
    verse: 'Giữ chặt quân bài quý nhất tay,\nTrọn đời bên nhau mãi sum vầy.',
    advice: 'Hôm nay vận khí vượng nhất tuần — làm ngay một ván Bài Bích Đấu Trí để mở màn rực rỡ!',
    luckyColor: 'Xanh Đêm Hoàng Gia',
    luckyColorHex: '#4F46E5',
    luckyGameId: 'spades',
  },
] as const;

let memoryFallback: string | null = null;

export function getTodayKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getFortuneSlipById(id: string | null | undefined): CoupleFortuneSlip | null {
  if (!id) return null;
  return COUPLE_FORTUNE_SLIPS.find((s) => s.id === id) ?? null;
}

function readStorage(): string | null {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(FORTUNE_STORAGE_KEY);
    }
  } catch {
    // fallback to memory store
  }
  return memoryFallback;
}

function writeStorage(raw: string): void {
  memoryFallback = raw;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(FORTUNE_STORAGE_KEY, raw);
    }
  } catch {
    // ignore storage quota / private-mode errors
  }
}

function broadcastFortuneChange(): void {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(FORTUNE_CHANGE_EVENT));
    }
  } catch {
    // ignore in non-browser environments
  }
}

function grantFortuneLoveXp(amount: number, now: Date): void {
  const delta = Math.max(0, Math.floor(amount));
  if (delta <= 0) return;
  try {
    const progress = loadCoupleProgress(now);
    const updated = {
      ...progress,
      xp: progress.xp + delta,
    };
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(COUPLE_PROGRESS_STORAGE_KEY, JSON.stringify(updated));
    }
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(PROGRESS_CHANGE_EVENT));
    }
  } catch {
    // safe no-op in restricted runtimes
  }
}

function readStoredRecord(): StoredFortuneRecord | null {
  const raw = readStorage();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredFortuneRecord>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      lastDrawnDate: typeof parsed.lastDrawnDate === 'string' ? parsed.lastDrawnDate : null,
      lastSlipId: typeof parsed.lastSlipId === 'string' ? parsed.lastSlipId : null,
      totalDraws:
        typeof parsed.totalDraws === 'number' && Number.isFinite(parsed.totalDraws)
          ? Math.max(0, Math.floor(parsed.totalDraws))
          : 0,
      recentSlipIds: Array.isArray(parsed.recentSlipIds)
        ? parsed.recentSlipIds.filter((item): item is string => typeof item === 'string').slice(0, 7)
        : [],
      updatedAt:
        typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
          ? parsed.updatedAt
          : Date.now(),
    };
  } catch {
    return null;
  }
}

function buildStateFromRecord(record: StoredFortuneRecord | null, now: Date): DailyFortuneState {
  const todayKey = getTodayKey(now);
  const lastDrawnDate = record?.lastDrawnDate ?? null;
  const lastSlipId = record?.lastSlipId ?? null;
  const matchedSlip = lastDrawnDate === todayKey ? getFortuneSlipById(lastSlipId) : null;
  const hasDrawnToday = matchedSlip !== null;

  return {
    todayKey,
    hasDrawnToday,
    todaySlip: matchedSlip,
    lastDrawnDate,
    lastSlipId,
    totalDraws: record?.totalDraws ?? 0,
    recentSlipIds: record?.recentSlipIds ?? [],
    updatedAt: record?.updatedAt ?? now.getTime(),
  };
}

export function loadDailyFortune(now: Date = new Date()): DailyFortuneState {
  return buildStateFromRecord(readStoredRecord(), now);
}

export function drawTodayFortune(
  now: Date = new Date(),
  rng: () => number = Math.random,
): DrawFortuneResult {
  const current = loadDailyFortune(now);

  // Strict same-day anti-farming lock: return today's drawn slip with 0 additional reward
  if (current.hasDrawnToday && current.todaySlip) {
    return {
      drawn: false,
      xpAwarded: 0,
      treatsAwarded: 0,
      slip: current.todaySlip,
      state: current,
    };
  }

  // Avoid repeating the 6 most recent slips whenever possible
  const recentSet = new Set(current.recentSlipIds.slice(0, 6));
  const pool = COUPLE_FORTUNE_SLIPS.filter((s) => !recentSet.has(s.id));
  const candidates = pool.length > 0 ? pool : COUPLE_FORTUNE_SLIPS;

  const rawRoll = rng();
  const safeRoll = Number.isFinite(rawRoll) ? Math.min(0.999999, Math.max(0, rawRoll)) : 0;
  const chosen = candidates[Math.floor(safeRoll * candidates.length)] ?? COUPLE_FORTUNE_SLIPS[0];

  const nextRecent = [chosen.id, ...current.recentSlipIds.filter((id) => id !== chosen.id)].slice(
    0,
    7,
  );

  const nextRecord: StoredFortuneRecord = {
    lastDrawnDate: current.todayKey,
    lastSlipId: chosen.id,
    totalDraws: current.totalDraws + 1,
    recentSlipIds: nextRecent,
    updatedAt: now.getTime(),
  };

  writeStorage(JSON.stringify(nextRecord));
  grantFortuneLoveXp(FORTUNE_REWARD_XP, now);
  awardPetTreats(FORTUNE_REWARD_TREATS);
  broadcastFortuneChange();

  return {
    drawn: true,
    xpAwarded: FORTUNE_REWARD_XP,
    treatsAwarded: FORTUNE_REWARD_TREATS,
    slip: chosen,
    state: buildStateFromRecord(nextRecord, now),
  };
}

export function useDailyFortune(): DailyFortuneState {
  const [state, setState] = useState<DailyFortuneState>(() => loadDailyFortune());

  useEffect(() => {
    const sync = () => setState(loadDailyFortune());

    const handleStorage = (event: StorageEvent) => {
      if (!event.key || event.key === FORTUNE_STORAGE_KEY) {
        sync();
      }
    };

    window.addEventListener(FORTUNE_CHANGE_EVENT, sync);
    window.addEventListener(PROGRESS_CHANGE_EVENT, sync);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(FORTUNE_CHANGE_EVENT, sync);
      window.removeEventListener(PROGRESS_CHANGE_EVENT, sync);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  return state;
}
