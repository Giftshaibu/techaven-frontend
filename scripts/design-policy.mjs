import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

// Exceptions must name a file, rule, reason and review date. Campaign media and
// popover elevation are outside interactive-control checks and need no waiver.
const exceptions = [
  {
    file: "src/components/reports/ReportKit.tsx",
    rule: "No resting shadow utilities on buttons or links",
    reason:
      "Portal-only report toolbar, imported exclusively by portal routes; excluded from customer D4 scope.",
    owner: "Portal UI maintainers",
    reviewAfter: "2027-01-23",
  },
];
const violations = [];
let scanned = 0;

function scan(file) {
  const source = fs.readFileSync(file, "utf8");
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const bindings = new Map();
  scanned++;
  function collect(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer)
      bindings.set(node.name.text, node.initializer);
    ts.forEachChild(node, collect);
  }
  collect(tree);
  function report(node, rule) {
    const relative = file.replaceAll("\\", "/");
    if (
      exceptions.some(
        (entry) =>
          entry.file === relative && entry.rule === rule && entry.reason && entry.reviewAfter,
      )
    )
      return;
    const { line } = tree.getLineAndCharacterOfPosition(node.getStart(tree));
    violations.push(`${relative}:${line + 1}: ${rule}`);
  }
  function strings(node, seen = new Set()) {
    if (!node) return "";
    if (ts.isStringLiteralLike(node)) return node.text;
    if (ts.isIdentifier(node) && bindings.has(node.text) && !seen.has(node.text))
      return strings(bindings.get(node.text), new Set([...seen, node.text]));
    const values = [];
    ts.forEachChild(node, (child) => {
      values.push(strings(child, seen));
    });
    return values.join(" ");
  }
  function visit(node) {
    if (ts.isImportDeclaration(node) && node.moduleSpecifier.text === "lucide-react")
      report(node, "Use Solar via Icon instead of lucide-react");
    if ((ts.isJsxText(node) || ts.isStringLiteralLike(node)) && /[‹›]/u.test(node.text))
      report(node, "Use Solar arrows instead of textual chevrons");
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(tree);
      const interactive = /^(button|a|Button|IconButton|Link|.*Link|.*Button)$/.test(tag);
      if (interactive) {
        const classes = node.attributes.properties.find(
          (attribute) => attribute.name?.getText(tree) === "className",
        );
        const value = strings(classes?.initializer);
        if (/(?:^|[\s:])shadow-(?:sm|md|lg|xl|2xl)(?=\s|$)|shadow-\[/.test(value))
          report(node, "No resting shadow utilities on buttons or links");
        if (/(?:^|[\s:])bg-gradient-/.test(value))
          report(node, "No gradient backgrounds on buttons or links");
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
}

function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name).replaceAll("\\", "/");
    if (entry.isDirectory()) {
      if (!/^(src\/components\/(portal|ui))$/.test(file) && !/\/(__tests__|tests)$/.test(file))
        walk(file);
    } else if (
      entry.name.endsWith(".tsx") &&
      !entry.name.startsWith("portal.") &&
      !/\.(test|spec)\.tsx$/.test(entry.name)
    )
      scan(file);
  }
}
walk("src");
if (violations.length) {
  console.error(violations.join("\n"));
  process.exitCode = 1;
} else
  console.log(
    `Design policy passed (${scanned} customer TSX files; ${exceptions.length} exceptions).`,
  );
