import fs from "fs";
import mermaid from "mermaid";

const html = fs.readFileSync("thesis/chapter5.html", "utf8");
const blocks = [
  ...html.matchAll(/<pre class="mermaid">\s*([\s\S]*?)\s*<\/pre>/g),
];
console.log(`Found ${blocks.length} mermaid blocks\n`);

mermaid.initialize({ startOnLoad: false });

for (let i = 0; i < blocks.length; i++) {
  const code = blocks[i][1].trim();
  try {
    await mermaid.parse(code);
    console.log(`[${i + 1}] OK  - ${code.split("\n")[0]}`);
  } catch (e) {
    console.log(`[${i + 1}] FAIL - ${code.split("\n")[0]}`);
    console.log(`     ${e.message.split("\n")[0]}`);
  }
}
