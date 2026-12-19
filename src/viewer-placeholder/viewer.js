const model = JSON.parse(document.getElementById("hawat-model").textContent);
const { target, fingerprint } = model;
const lines = [
  `Hawat ${model.hawatVersion}`,
  target.kind === "pull-request" ? `PR #${target.number}: ${target.title}` : target.kind,
  `${target.base.label} (${target.base.sha}) .. ${target.head.label}${target.head.sha ? ` (${target.head.sha})` : ""}`,
  `${model.files.length} changed files`,
  `fingerprint ${fingerprint}`,
];
document.title = `Hawat review ${fingerprint}`;
const header = document.createElement("pre");
header.textContent = lines.join("\n");
document.getElementById("root").append(header);
