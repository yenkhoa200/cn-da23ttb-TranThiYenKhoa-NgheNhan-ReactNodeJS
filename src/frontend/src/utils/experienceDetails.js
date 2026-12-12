export function parseActivityRequirements(requirements = "") {
  const result = { requirements: "", preparation: "", notes: "" };
  const text = String(requirements || "").trim();
  if (!text) return result;

  const sections = [
    ["requirements", /^Yêu cầu tham gia\s*:/i],
    ["preparation", /^Vật liệu cần chuẩn bị\s*:/i],
    ["notes", /^Lưu ý\s*:/i],
  ];
  let activeSection = null;
  let foundSection = false;

  text.split("\n").forEach((line) => {
    const trimmedLine = line.trim();
    if (!trimmedLine) return;

    const section = sections.find(([, pattern]) => pattern.test(trimmedLine));
    if (section) {
      foundSection = true;
      activeSection = section[0];
      const value = trimmedLine.replace(section[1], "").trim();
      if (value) result[activeSection] = value;
      return;
    }

    if (activeSection) {
      result[activeSection] = result[activeSection]
        ? `${result[activeSection]}\n${trimmedLine}`
        : trimmedLine;
    }
  });

  if (!foundSection) result.requirements = text;
  return result;
}
