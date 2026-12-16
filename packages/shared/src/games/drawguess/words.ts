import type { DrawCategory, DrawWordEntry } from './types.js';

export const DRAW_CATEGORIES: readonly DrawCategory[] = [
  'Hẹn hò & Tình yêu',
  'Đồ ăn Việt Nam',
  'Động vật dễ thương',
  'Du lịch & Địa danh',
  'Đời sống vui nhộn',
] as const;

export const DRAW_WORD_BANK: readonly DrawWordEntry[] = [
  // ==========================================
  // 1. Hẹn hò & Tình yêu (56 từ)
  // ==========================================
  { word: 'Trái tim', category: 'Hẹn hò & Tình yêu', difficulty: 1 },
  { word: 'Hoa hồng', category: 'Hẹn hò & Tình yêu', difficulty: 1 },
  { word: 'Nhẫn cưới', category: 'Hẹn hò & Tình yêu', difficulty: 1 },
  { word: 'Nụ hôn', category: 'Hẹn hò & Tình yêu', difficulty: 1 },
  { word: 'Nắm tay', category: 'Hẹn hò & Tình yêu', difficulty: 1 },
  { word: 'Thư tình', category: 'Hẹn hò & Tình yêu', difficulty: 1 },
  { word: 'Gấu bông', category: 'Hẹn hò & Tình yêu', difficulty: 1 },
  { word: 'Bó hoa', category: 'Hẹn hò & Tình yêu', difficulty: 1 },
  { word: 'Sô cô la', category: 'Hẹn hò & Tình yêu', difficulty: 1 },
  { word: 'Bánh sinh nhật', category: 'Hẹn hò & Tình yêu', difficulty: 1 },
  { word: 'Hộp quà', category: 'Hẹn hò & Tình yêu', difficulty: 1 },
  { word: 'Áo đôi', category: 'Hẹn hò & Tình yêu', difficulty: 1 },
  { word: 'Cầu hôn', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Rạp chiếu phim', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Bữa tối nến', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Đạp vịt', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Đu quay', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Khinh khí cầu', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Ngắm hoàng hôn', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Ngắm sao', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Chụp ảnh đôi', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Ôm eo', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Cõng người yêu', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Đi dạo biển', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Cắm trại', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Dã ngoại', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Khóa tình yêu', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Pháo hoa', category: 'Hẹn hò & Tình yêu', difficulty: 1 },
  { word: 'Đèn lồng', category: 'Hẹn hò & Tình yêu', difficulty: 1 },
  { word: 'Mũi tên tình ái', category: 'Hẹn hò & Tình yêu', difficulty: 3 },
  { word: 'Cô dâu chú rể', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Trăng mật', category: 'Hẹn hò & Tình yêu', difficulty: 3 },
  { word: 'Hẹn hò quán cà phê', category: 'Hẹn hò & Tình yêu', difficulty: 3 },
  { word: 'Giận dỗi', category: 'Hẹn hò & Tình yêu', difficulty: 3 },
  { word: 'Làm hòa', category: 'Hẹn hò & Tình yêu', difficulty: 3 },
  { word: 'Hoa hướng dương', category: 'Hẹn hò & Tình yêu', difficulty: 1 },
  { word: 'Nhẫn đôi', category: 'Hẹn hò & Tình yêu', difficulty: 1 },
  { word: 'Đạp xe đôi', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Nghe chung tai nghe', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Thả đèn hoa đăng', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Chụp ảnh lấy liền', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Gọi video', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Ôm gấu ngủ', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Tỏ tình', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Đèn trời', category: 'Hẹn hò & Tình yêu', difficulty: 1 },
  { word: 'Bức thư tay', category: 'Hẹn hò & Tình yêu', difficulty: 1 },
  { word: 'Móc khóa đôi', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Vòng tay đôi', category: 'Hẹn hò & Tình yêu', difficulty: 1 },
  { word: 'Hôn trán', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Tựa vai', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Che chung ô', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Nấu ăn chung', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Quán cà phê mèo', category: 'Hẹn hò & Tình yêu', difficulty: 2 },
  { word: 'Bánh kem dâu', category: 'Hẹn hò & Tình yêu', difficulty: 1 },
  { word: 'Hoa tulip', category: 'Hẹn hò & Tình yêu', difficulty: 1 },
  { word: 'Hộp nhạc', category: 'Hẹn hò & Tình yêu', difficulty: 2 },

  // ==========================================
  // 2. Đồ ăn Việt Nam (56 từ)
  // ==========================================
  { word: 'Phở bò', category: 'Đồ ăn Việt Nam', difficulty: 1 },
  { word: 'Bánh mì', category: 'Đồ ăn Việt Nam', difficulty: 1 },
  { word: 'Cơm tấm', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Bún chả', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Bún bò Huế', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Bánh xèo', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Gỏi cuốn', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Nem rán', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Bánh chưng', category: 'Đồ ăn Việt Nam', difficulty: 1 },
  { word: 'Bánh tét', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Bánh cuốn', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Bánh bao', category: 'Đồ ăn Việt Nam', difficulty: 1 },
  { word: 'Bánh flan', category: 'Đồ ăn Việt Nam', difficulty: 1 },
  { word: 'Bánh trung thu', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Bánh tráng trộn', category: 'Đồ ăn Việt Nam', difficulty: 3 },
  { word: 'Cà phê sữa đá', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Trà sữa trân châu', category: 'Đồ ăn Việt Nam', difficulty: 1 },
  { word: 'Nước mía', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Nước dừa', category: 'Đồ ăn Việt Nam', difficulty: 1 },
  { word: 'Trà chanh', category: 'Đồ ăn Việt Nam', difficulty: 1 },
  { word: 'Lẩu thái', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Ốc luộc', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Chè khúc bạch', category: 'Đồ ăn Việt Nam', difficulty: 3 },
  { word: 'Xôi gấc', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Hủ tiếu', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Mì Quảng', category: 'Đồ ăn Việt Nam', difficulty: 3 },
  { word: 'Cao lầu', category: 'Đồ ăn Việt Nam', difficulty: 3 },
  { word: 'Bún đậu mắm tôm', category: 'Đồ ăn Việt Nam', difficulty: 3 },
  { word: 'Cơm lam', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Khoai lang nướng', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Bắp nướng mỡ hành', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Sầu riêng', category: 'Đồ ăn Việt Nam', difficulty: 1 },
  { word: 'Thanh long', category: 'Đồ ăn Việt Nam', difficulty: 1 },
  { word: 'Chôm chôm', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Măng cụt', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Dưa hấu', category: 'Đồ ăn Việt Nam', difficulty: 1 },
  { word: 'Xoài lắc', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Kem que', category: 'Đồ ăn Việt Nam', difficulty: 1 },
  { word: 'Bánh tráng nướng', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Bánh khọt', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Cá viên chiên', category: 'Đồ ăn Việt Nam', difficulty: 1 },
  { word: 'Trứng vịt lộn', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Cà phê trứng', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Bánh giò', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Bánh tiêu', category: 'Đồ ăn Việt Nam', difficulty: 1 },
  { word: 'Trà đào cam sả', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Bún riêu cua', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Canh chua cá', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Thịt kho trứng', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Bánh bèo', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Bánh căn', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Bánh bột lọc', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Tàu hũ đá', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Kem bơ', category: 'Đồ ăn Việt Nam', difficulty: 1 },
  { word: 'Cháo sườn', category: 'Đồ ăn Việt Nam', difficulty: 2 },
  { word: 'Sữa đậu nành', category: 'Đồ ăn Việt Nam', difficulty: 1 },

  // ==========================================
  // 3. Động vật dễ thương (56 từ)
  // ==========================================
  { word: 'Mèo mướp', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Chó Corgi', category: 'Động vật dễ thương', difficulty: 2 },
  { word: 'Thỏ trắng', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Gấu trúc', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Vịt vàng', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Cáo nhỏ', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Chim cánh cụt', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Cá heo', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Rùa biển', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Sóc nâu', category: 'Động vật dễ thương', difficulty: 2 },
  { word: 'Nhím xù', category: 'Động vật dễ thương', difficulty: 2 },
  { word: 'Cừu bông', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Hươu cao cổ', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Voi con', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Bạch tuộc', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Sao biển', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Cá vàng', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Cua đỏ', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Bươm bướm', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Ong mật', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Bọ rùa', category: 'Động vật dễ thương', difficulty: 2 },
  { word: 'Ếch xanh', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Heo hồng', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Gà con', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Cú mèo', category: 'Động vật dễ thương', difficulty: 2 },
  { word: 'Hồng hạc', category: 'Động vật dễ thương', difficulty: 2 },
  { word: 'Thiên nga', category: 'Động vật dễ thương', difficulty: 2 },
  { word: 'Gấu Bắc Cực', category: 'Động vật dễ thương', difficulty: 2 },
  { word: 'Gấu túi', category: 'Động vật dễ thương', difficulty: 2 },
  { word: 'Chuột lang nước', category: 'Động vật dễ thương', difficulty: 3 },
  { word: 'Chuột Hamster', category: 'Động vật dễ thương', difficulty: 2 },
  { word: 'Rái cá', category: 'Động vật dễ thương', difficulty: 3 },
  { word: 'Kỳ lân', category: 'Động vật dễ thương', difficulty: 2 },
  { word: 'Khủng long', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Cá voi', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Chó Shiba', category: 'Động vật dễ thương', difficulty: 2 },
  { word: 'Mèo tam thể', category: 'Động vật dễ thương', difficulty: 2 },
  { word: 'Hải cẩu', category: 'Động vật dễ thương', difficulty: 2 },
  { word: 'Lạc đà không bướu', category: 'Động vật dễ thương', difficulty: 3 },
  { word: 'Chim hồng tước', category: 'Động vật dễ thương', difficulty: 2 },
  { word: 'Sứa biển', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Cá nóc', category: 'Động vật dễ thương', difficulty: 2 },
  { word: 'Chuồn chuồn', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Mèo trắng', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Chó Poodle', category: 'Động vật dễ thương', difficulty: 2 },
  { word: 'Thỏ tai dài', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Gấu nâu', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Hải âu', category: 'Động vật dễ thương', difficulty: 2 },
  { word: 'Chim sẻ', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Ngựa vằn', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Sư tử con', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Tê giác', category: 'Động vật dễ thương', difficulty: 2 },
  { word: 'Hà mã', category: 'Động vật dễ thương', difficulty: 2 },
  { word: 'Cá ngựa', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Ốc sên', category: 'Động vật dễ thương', difficulty: 1 },
  { word: 'Đom đóm', category: 'Động vật dễ thương', difficulty: 2 },

  // ==========================================
  // 4. Du lịch & Địa danh (56 từ)
  // ==========================================
  { word: 'Đà Lạt', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Vịnh Hạ Long', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Phố cổ Hội An', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Phú Quốc', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Sa Pa', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Hồ Hoàn Kiếm', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Cầu Rồng', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Cầu Vàng', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Chợ Bến Thành', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Chùa Một Cột', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Ruộng bậc thang', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Đồi cát Mũi Né', category: 'Du lịch & Địa danh', difficulty: 3 },
  { word: 'Chợ nổi Cần Thơ', category: 'Du lịch & Địa danh', difficulty: 3 },
  { word: 'Nhà thờ Đức Bà', category: 'Du lịch & Địa danh', difficulty: 3 },
  { word: 'Hải đăng', category: 'Du lịch & Địa danh', difficulty: 1 },
  { word: 'Cáp treo', category: 'Du lịch & Địa danh', difficulty: 1 },
  { word: 'Máy bay', category: 'Du lịch & Địa danh', difficulty: 1 },
  { word: 'Tàu hỏa', category: 'Du lịch & Địa danh', difficulty: 1 },
  { word: 'Du thuyền', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Thuyền thúng', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Vali kéo', category: 'Du lịch & Địa danh', difficulty: 1 },
  { word: 'Hộ chiếu', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Bản đồ', category: 'Du lịch & Địa danh', difficulty: 1 },
  { word: 'La bàn', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Lều trại', category: 'Du lịch & Địa danh', difficulty: 1 },
  { word: 'Đống lửa trại', category: 'Du lịch & Địa danh', difficulty: 1 },
  { word: 'Bãi biển', category: 'Du lịch & Địa danh', difficulty: 1 },
  { word: 'Thác nước', category: 'Du lịch & Địa danh', difficulty: 1 },
  { word: 'Núi lửa', category: 'Du lịch & Địa danh', difficulty: 1 },
  { word: 'Kim tự tháp', category: 'Du lịch & Địa danh', difficulty: 1 },
  { word: 'Tháp Eiffel', category: 'Du lịch & Địa danh', difficulty: 1 },
  { word: 'Vạn Lý Trường Thành', category: 'Du lịch & Địa danh', difficulty: 3 },
  { word: 'Núi Phú Sĩ', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Rừng thông', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Thác Bản Giốc', category: 'Du lịch & Địa danh', difficulty: 3 },
  { word: 'Đỉnh Fansipan', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Cố đô Huế', category: 'Du lịch & Địa danh', difficulty: 3 },
  { word: 'Bờ biển hoàng hôn', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Chèo thuyền kayak', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Sân bay', category: 'Du lịch & Địa danh', difficulty: 1 },
  { word: 'Kính lặn biển', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Bưu thiếp', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Đảo Lý Sơn', category: 'Du lịch & Địa danh', difficulty: 3 },
  { word: 'Vịnh Vĩnh Hy', category: 'Du lịch & Địa danh', difficulty: 3 },
  { word: 'Đèo Hải Vân', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Hồ Xuân Hương', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Cầu Tình Yêu', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Tràng An', category: 'Du lịch & Địa danh', difficulty: 3 },
  { word: 'Đảo Cát Bà', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Tháp Rùa', category: 'Du lịch & Địa danh', difficulty: 1 },
  { word: 'Tượng Nữ Thần Tự Do', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Bãi biển nhiệt đới', category: 'Du lịch & Địa danh', difficulty: 1 },
  { word: 'Săn mây', category: 'Du lịch & Địa danh', difficulty: 2 },
  { word: 'Xe buýt hai tầng', category: 'Du lịch & Địa danh', difficulty: 1 },
  { word: 'Balo du lịch', category: 'Du lịch & Địa danh', difficulty: 1 },
  { word: 'Vé máy bay', category: 'Du lịch & Địa danh', difficulty: 1 },

  // ==========================================
  // 5. Đời sống vui nhộn (56 từ)
  // ==========================================
  { word: 'Xe máy', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Mũ bảo hiểm', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Nón lá', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Áo dài', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Dép tổ ong', category: 'Đời sống vui nhộn', difficulty: 2 },
  { word: 'Quạt máy', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Nồi cơm điện', category: 'Đời sống vui nhộn', difficulty: 2 },
  { word: 'Đồng hồ báo thức', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Điện thoại', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Tai nghe', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Máy ảnh', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Cây đàn guitar', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Micro karaoke', category: 'Đời sống vui nhộn', difficulty: 2 },
  { word: 'Chiếc ô', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Kính râm', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Võng đu đưa', category: 'Đời sống vui nhộn', difficulty: 2 },
  { word: 'Thả diều', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Đá cầu', category: 'Đời sống vui nhộn', difficulty: 2 },
  { word: 'Bắn bi', category: 'Đời sống vui nhộn', difficulty: 2 },
  { word: 'Nhảy dây', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Trượt patin', category: 'Đời sống vui nhộn', difficulty: 2 },
  { word: 'Đạp xe', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Kẹt xe', category: 'Đời sống vui nhộn', difficulty: 3 },
  { word: 'Đi siêu thị', category: 'Đời sống vui nhộn', difficulty: 2 },
  { word: 'Hết pin', category: 'Đời sống vui nhộn', difficulty: 2 },
  { word: 'Ngủ nướng', category: 'Đời sống vui nhộn', difficulty: 2 },
  { word: 'Uống trà đá', category: 'Đời sống vui nhộn', difficulty: 2 },
  { word: 'Đắp mặt nạ', category: 'Đời sống vui nhộn', difficulty: 2 },
  { word: 'Bàn chải đánh răng', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Lì xì Tết', category: 'Đời sống vui nhộn', difficulty: 2 },
  { word: 'Múa lân', category: 'Đời sống vui nhộn', difficulty: 2 },
  { word: 'Cây mai vàng', category: 'Đời sống vui nhộn', difficulty: 2 },
  { word: 'Tổ ong mật', category: 'Đời sống vui nhộn', difficulty: 2 },
  { word: 'Cầu vồng', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Người tuyết', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Ấm đun nước', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Chậu xương rồng', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Đèn ngủ', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Cốc giữ nhiệt', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Máy gắp thú', category: 'Đời sống vui nhộn', difficulty: 2 },
  { word: 'Bánh quy', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Cuốn nhật ký', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Cây thông Noel', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Heo đất tiết kiệm', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Chong chóng gió', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Đồng hồ cát', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Gối ôm', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Tạp dề bếp', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Chảo chiên trứng', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Chuông gió', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Khăn len', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Bình tưới cây', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Vợt cầu lông', category: 'Đời sống vui nhộn', difficulty: 1 },
  { word: 'Bàn cờ vua', category: 'Đời sống vui nhộn', difficulty: 2 },
  { word: 'Sạc dự phòng', category: 'Đời sống vui nhộn', difficulty: 2 },
  { word: 'Mặt trời cười', category: 'Đời sống vui nhộn', difficulty: 1 },
];

/**
 * Normalize Vietnamese text for accent-insensitive comparison:
 * - replaces `đ`/`Đ` -> `d`
 * - strips Unicode combining diacritics
 * - converts to lowercase
 * - replaces non-alphanumeric characters with spaces and collapses whitespace
 */
export function normalizeVietnameseGuess(text: string): string {
  return text
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Standard iterative Levenshtein edit distance between two strings.
 */
export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j++) {
    prev[j] = j;
  }

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    const chA = a[i - 1];
    for (let j = 1; j <= b.length; j++) {
      const cost = chA === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1, // deletion
        curr[j - 1] + 1, // insertion
        prev[j - 1] + cost // substitution
      );
    }
    for (let j = 0; j <= b.length; j++) {
      prev[j] = curr[j];
    }
  }

  return prev[b.length];
}

/**
 * Render masked word hint for guessers.
 * Example: `"Phở bò"` with `[]` -> `"_ _ _  _ _"`
 * Example: `"Phở bò"` with `[0, 4]` -> `"P _ _  b _"`
 */
export function getMaskedWord(word: string, revealedIndices: readonly number[]): string {
  const revealed = new Set(revealedIndices);
  const normalizedWord = word.normalize('NFC');
  const words: string[] = [];
  let currentChars: string[] = [];

  for (let i = 0; i < normalizedWord.length; i++) {
    const ch = normalizedWord[i];
    if (ch === ' ') {
      if (currentChars.length > 0) {
        words.push(currentChars.join(' '));
        currentChars = [];
      }
    } else {
      currentChars.push(revealed.has(i) ? ch : '_');
    }
  }

  if (currentChars.length > 0) {
    words.push(currentChars.join(' '));
  }

  return words.join('  ');
}
