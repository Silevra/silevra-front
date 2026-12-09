import { readFile, writeFile } from "node:fs/promises";

const source = new URL("../src/styles/tokens.json", import.meta.url);
const target = new URL("../src/styles/tokens.css", import.meta.url);
const tokens = JSON.parse(await readFile(source, "utf8"));

function block(selector, properties) {
  return selector + " {\n" + properties.map(([name, value]) => `  --${name}: ${value};`).join("\n") + "\n}";
}

const themed = [...tokens.color.tokens, ...tokens.shadow.tokens];
const themes = tokens.color.themes.map(({ id }) => block(
  id === "light" ? ':root,\n[data-theme="light"]' : `[data-theme="${id}"]`,
  themed.map(({ name, value }) => [name, value[id]]),
));
const fixed = [tokens.spacing, tokens.radius, tokens.size, tokens.motion]
  .flatMap(({ tokens }) => tokens.map(({ name, value }) => [name, value]));
const families = Object.entries(tokens.type.families).map(([name, family]) => [`font-${name}`, family]);
const typography = tokens.type.groups.flatMap(({ styles }) => styles.flatMap((style) => [
  [`type-${style.name}-size`, style.fontSize],
  [`type-${style.name}-line`, style.lineHeight],
  [`type-${style.name}-weight`, style.fontWeight],
  [`type-${style.name}-tracking`, style.letterSpacing ?? "normal"],
]));
const faces = tokens.type.fonts.map(({ name, local, weight }) => [
  "@font-face {",
  `  font-family: "${name}";`,
  `  src: url("${local}") format("woff2");`,
  "  font-style: normal;",
  `  font-weight: ${weight};`,
  "  font-display: swap;",
  "}",
].join("\n"));
const css = "/* Generated from tokens.json by scripts/generate-theme.mjs. */\n"
  + [...faces, ...themes, block(":root", [...fixed, ...families, ...typography])].join("\n\n") + "\n";

if (process.argv.includes("--check")) {
  const existing = (await readFile(target, "utf8")).replaceAll("\r\n", "\n");
  if (existing !== css) {
    console.error("Theme tokens are out of sync. Run node scripts/generate-theme.mjs.");
    process.exitCode = 1;
  }
} else {
  await writeFile(target, css);
}
