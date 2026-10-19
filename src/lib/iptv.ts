export interface LiveChannel {
  id: string;
  name: string;
  logo?: string;
  group: string;
  url: string;
}

export function parseM3U(text: string): LiveChannel[] {
  const lines = text.split(/\r?\n/);
  const channels: LiveChannel[] = [];

  let name = "";
  let logo = "";
  let group = "";

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    if (line.startsWith("#EXTINF")) {
      const commaIndex = line.lastIndexOf(",");
      name = commaIndex >= 0 ? line.slice(commaIndex + 1).trim() : "Unknown";

      const logoMatch = line.match(/tvg-logo="([^"]*)"/);
      const groupMatch = line.match(/group-title="([^"]*)"/);

      logo = logoMatch?.[1] || "";
      group = groupMatch?.[1] || "Other";
    } else if (!line.startsWith("#") && name) {
      channels.push({
        id: `ch-${channels.length}`,
        name,
        logo: logo || undefined,
        group: group || "Other",
        url: line,
      });

      name = "";
      logo = "";
      group = "";
    }
  }

  return channels;
}
