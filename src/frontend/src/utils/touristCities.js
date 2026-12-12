export const touristCityOptions = [
  "Thành phố Hà Nội",
  "Thành phố Hồ Chí Minh",
  "Thành phố Hải Phòng",
  "Thành phố Đà Nẵng",
  "Thành phố Cần Thơ",
  "Thành phố Huế",
  "Thành phố Đồng Nai",
  "Thành phố Quảng Ninh",
  "Thành phố Bắc Ninh",
];

const cityAliases = {
  "quang nam": "da nang",
  "thua thien hue": "hue",
};

export function normalizeTouristCity(value) {
  if (typeof value !== "string") return "";

  const name = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("vi")
    .replace(/đ/g, "d")
    .replace(/^(thanh pho|tinh|tp\.?)\s*/, "")
    .trim();

  return cityAliases[name] || name;
}
