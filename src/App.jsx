import { useState, useRef, useCallback, useEffect } from "react";

const ALLOWED_FRONTMATTER_KEYS = ["name", "description", "license", "allowed-tools", "metadata", "compatibility"];

const EXAMPLE_SKILLS = [
  {
    name: "code-reviewer",
    description: "Review code for bugs, performance issues, and best practices. Use when the user asks to review, audit, or critique code, or when they want feedback on code quality.",
    body: `# Code Reviewer

## Process
1. Read the code carefully
2. Identify bugs, anti-patterns, and performance issues
3. Suggest improvements with examples
4. Rate overall code quality (1-10)

## Output Format
### Bugs Found
- List each bug with line reference

### Performance Issues
- List each issue with suggested fix

### Best Practices
- What's done well
- What could improve

### Rating: X/10`,
    compatibility: "",
    license: "",
    allowedTools: "",
  },
  {
    name: "api-docs-generator",
    description: "Generate API documentation from code. Use when the user wants to create API docs, endpoint documentation, or REST API references from their codebase.",
    body: `# API Documentation Generator

## Instructions
1. Scan the provided code for API endpoints
2. Extract method, path, parameters, request/response bodies
3. Generate clean markdown documentation

## Output Template
For each endpoint:
### METHOD /path
**Description**: What this endpoint does
**Parameters**: List params with types
**Request Body**: JSON schema
**Response**: JSON schema with status codes
**Example**:
\`\`\`
curl -X METHOD /path
\`\`\``,
    compatibility: "",
    license: "",
    allowedTools: "",
  },
];

function validateSkill(name, description) {
  const errors = [];
  if (!name.trim()) errors.push("Name is required");
  else {
    if (!/^[a-z0-9-]+$/.test(name)) errors.push("Name must be kebab-case (lowercase letters, digits, hyphens)");
    if (name.startsWith("-") || name.endsWith("-") || name.includes("--")) errors.push("Name can't start/end with hyphen or have consecutive hyphens");
    if (name.length > 64) errors.push(`Name too long (${name.length}/64 chars)`);
  }
  if (!description.trim()) errors.push("Description is required");
  else {
    if (/<|>/.test(description)) errors.push("Description can't contain angle brackets");
    if (description.length > 1024) errors.push(`Description too long (${description.length}/1024 chars)`);
  }
  return errors;
}

function generateSkillMd(name, description, body, license, compatibility, allowedTools) {
  let frontmatter = `---\nname: ${name}\ndescription: ${description}\n`;
  if (license.trim()) frontmatter += `license: ${license}\n`;
  if (compatibility.trim()) frontmatter += `compatibility: ${compatibility}\n`;
  if (allowedTools.trim()) frontmatter += `allowed-tools: ${allowedTools}\n`;
  frontmatter += `---\n\n`;
  return frontmatter + body;
}

function MarkdownPreview({ content }) {
  const lines = content.split("\n");
  return (
    <div style={{ fontFamily: "'Source Serif 4', Georgia, serif", fontSize: 14, lineHeight: 1.7, color: "var(--text)" }}>
      {lines.map((line, i) => {
        if (line.startsWith("### ")) return <h3 key={i} style={{ fontSize: 15, fontWeight: 700, margin: "16px 0 6px", color: "var(--accent)", fontFamily: "'Space Mono', monospace" }}>{line.slice(4)}</h3>;
        if (line.startsWith("## ")) return <h2 key={i} style={{ fontSize: 17, fontWeight: 700, margin: "20px 0 8px", color: "var(--text)", fontFamily: "'Space Mono', monospace" }}>{line.slice(3)}</h2>;
        if (line.startsWith("# ")) return <h1 key={i} style={{ fontSize: 20, fontWeight: 700, margin: "24px 0 10px", color: "var(--text)", fontFamily: "'Space Mono', monospace" }}>{line.slice(2)}</h1>;
        if (line.startsWith("- ")) return <div key={i} style={{ paddingLeft: 16, position: "relative" }}><span style={{ position: "absolute", left: 0, color: "var(--accent)" }}>›</span>{line.slice(2)}</div>;
        if (line.startsWith("```")) return <div key={i} style={{ borderTop: "1px dashed var(--border)", margin: "8px 0" }} />;
        if (line.trim() === "") return <div key={i} style={{ height: 10 }} />;
        return <div key={i}>{line}</div>;
      })}
    </div>
  );
}

function FileTree({ name, body, hasScripts, hasAssets, hasRefs }) {
  const files = ["SKILL.md"];
  if (hasScripts) files.push("scripts/", "  run.py");
  if (hasRefs) files.push("references/", "  guide.md");
  if (hasAssets) files.push("assets/", "  template.html");

  return (
    <div style={{ fontFamily: "'Space Mono', monospace", fontSize: 12, color: "var(--text-muted)", padding: 16, background: "var(--surface-alt)", borderRadius: 8, border: "1px solid var(--border)" }}>
      <div style={{ color: "var(--accent)", fontWeight: 700, marginBottom: 8 }}>{name || "my-skill"}/</div>
      {files.map((f, i) => (
        <div key={i} style={{ paddingLeft: f.startsWith("  ") ? 24 : 12, color: f.endsWith("/") ? "var(--accent)" : "var(--text-muted)", opacity: f === "SKILL.md" ? 1 : 0.7 }}>
          {f.startsWith("  ") ? "├── " : "├── "}{f.replace(/^ +/, "")}
        </div>
      ))}
    </div>
  );
}

export default function SkillBuilder() {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [body, setBody] = useState("");
  const [license, setLicense] = useState("");
  const [compatibility, setCompatibility] = useState("");
  const [allowedTools, setAllowedTools] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [activeTab, setActiveTab] = useState("edit");
  const [errors, setErrors] = useState([]);
  const [toast, setToast] = useState(null);
  const [hasScripts, setHasScripts] = useState(false);
  const [hasAssets, setHasAssets] = useState(false);
  const [hasRefs, setHasRefs] = useState(false);
  const [showExamples, setShowExamples] = useState(false);
  const textareaRef = useRef(null);

  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(t);
    }
  }, [toast]);

  const handleValidate = useCallback(() => {
    const errs = validateSkill(name, description);
    setErrors(errs);
    if (errs.length === 0) setToast({ type: "success", msg: "Skill is valid!" });
    return errs.length === 0;
  }, [name, description]);

  const handleExport = useCallback(() => {
    if (!handleValidate()) return;
    const content = generateSkillMd(name, description, body, license, compatibility, allowedTools);
    const blob = new Blob([content], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "SKILL.md";
    a.click();
    URL.revokeObjectURL(url);
    setToast({ type: "success", msg: "SKILL.md downloaded!" });
  }, [name, description, body, license, compatibility, allowedTools, handleValidate]);

  const handleCopyRaw = useCallback(() => {
    const content = generateSkillMd(name, description, body, license, compatibility, allowedTools);
    navigator.clipboard.writeText(content);
    setToast({ type: "success", msg: "Copied to clipboard!" });
  }, [name, description, body, license, compatibility, allowedTools]);

  const loadExample = useCallback((ex) => {
    setName(ex.name);
    setDescription(ex.description);
    setBody(ex.body);
    setLicense(ex.license);
    setCompatibility(ex.compatibility);
    setAllowedTools(ex.allowedTools);
    setShowExamples(false);
    setErrors([]);
    setToast({ type: "success", msg: `Loaded "${ex.name}" template` });
  }, []);

  const descCharCount = description.length;
  const nameCharCount = name.length;
  const fullContent = generateSkillMd(name, description, body, license, compatibility, allowedTools);

  return (
    <div style={{
      minHeight: "100vh",
      background: "var(--bg)",
      color: "var(--text)",
      fontFamily: "'DM Sans', system-ui, sans-serif",
      position: "relative",
      overflow: "hidden",
      "--bg": "#0a0a0f",
      "--surface": "#12121a",
      "--surface-alt": "#1a1a26",
      "--surface-hover": "#222233",
      "--border": "#2a2a3d",
      "--border-focus": "#6366f1",
      "--text": "#e8e8f0",
      "--text-muted": "#8888a0",
      "--text-dim": "#555566",
      "--accent": "#818cf8",
      "--accent-glow": "rgba(129, 140, 248, 0.15)",
      "--success": "#34d399",
      "--error": "#f87171",
      "--warning": "#fbbf24",
    }}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,500;0,9..40,700;1,9..40,300&family=Space+Mono:wght@400;700&family=Source+Serif+4:opsz,wght@8..60,400;8..60,700&display=swap" rel="stylesheet" />

      <div style={{
        position: "fixed", top: 0, left: 0, right: 0, bottom: 0, pointerEvents: "none", zIndex: 0,
        background: "radial-gradient(ellipse 60% 40% at 50% 0%, rgba(99,102,241,0.08) 0%, transparent 70%), radial-gradient(ellipse 40% 30% at 80% 100%, rgba(129,140,248,0.04) 0%, transparent 60%)",
      }} />

      <div style={{ position: "relative", zIndex: 1, maxWidth: 1200, margin: "0 auto", padding: "24px 20px 60px" }}>

        <header style={{ textAlign: "center", marginBottom: 40, paddingTop: 16 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <div style={{
              width: 36, height: 36, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center",
              background: "linear-gradient(135deg, #6366f1, #818cf8)", fontSize: 18, fontWeight: 700, color: "#fff",
              boxShadow: "0 0 24px rgba(99,102,241,0.3)",
            }}>⚡</div>
            <h1 style={{ fontFamily: "'Space Mono', monospace", fontSize: 22, fontWeight: 700, margin: 0, letterSpacing: "-0.5px" }}>
              Skill Builder
            </h1>
          </div>
          <p style={{ color: "var(--text-muted)", fontSize: 14, margin: 0 }}>
            Visual editor for Claude Agent Skills — build, preview & export
          </p>
        </header>

        <div style={{ display: "flex", gap: 8, justifyContent: "center", marginBottom: 24, flexWrap: "wrap" }}>
          {[
            { id: "edit", label: "Build", icon: "✎" },
            { id: "preview", label: "Preview", icon: "◉" },
            { id: "raw", label: "Raw", icon: "{ }" },
          ].map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{
              padding: "8px 20px", borderRadius: 8, border: "1px solid",
              borderColor: activeTab === tab.id ? "var(--border-focus)" : "var(--border)",
              background: activeTab === tab.id ? "var(--accent-glow)" : "var(--surface)",
              color: activeTab === tab.id ? "var(--accent)" : "var(--text-muted)",
              cursor: "pointer", fontFamily: "'Space Mono', monospace", fontSize: 13, fontWeight: 500,
              transition: "all 0.2s", display: "flex", alignItems: "center", gap: 6,
            }}>
              <span style={{ fontSize: 14 }}>{tab.icon}</span> {tab.label}
            </button>
          ))}
        </div>

        {activeTab === "edit" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: 24, alignItems: "start" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

              <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, padding: 24 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                  <h2 style={{ fontFamily: "'Space Mono', monospace", fontSize: 14, fontWeight: 700, margin: 0, textTransform: "uppercase", letterSpacing: 1, color: "var(--accent)" }}>Metadata</h2>
                  <button onClick={() => setShowExamples(!showExamples)} style={{
                    padding: "4px 12px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--surface-alt)",
                    color: "var(--text-muted)", cursor: "pointer", fontSize: 12, fontFamily: "'Space Mono', monospace",
                  }}>
                    {showExamples ? "Hide" : "Load"} Examples
                  </button>
                </div>

                {showExamples && (
                  <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
                    {EXAMPLE_SKILLS.map(ex => (
                      <button key={ex.name} onClick={() => loadExample(ex)} style={{
                        padding: "8px 14px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface-alt)",
                        color: "var(--text)", cursor: "pointer", fontSize: 13, textAlign: "left", transition: "all 0.15s",
                      }}
                      onMouseEnter={e => { e.target.style.borderColor = "var(--border-focus)"; e.target.style.background = "var(--surface-hover)"; }}
                      onMouseLeave={e => { e.target.style.borderColor = "var(--border)"; e.target.style.background = "var(--surface-alt)"; }}
                      >
                        <div style={{ fontWeight: 600, fontFamily: "'Space Mono', monospace", fontSize: 12 }}>{ex.name}</div>
                        <div style={{ color: "var(--text-muted)", fontSize: 11, marginTop: 2, maxWidth: 240, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ex.description.slice(0, 60)}…</div>
                      </button>
                    ))}
                  </div>
                )}

                <div style={{ marginBottom: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: 0.5 }}>Name *</label>
                    <span style={{ fontSize: 11, color: nameCharCount > 64 ? "var(--error)" : "var(--text-dim)", fontFamily: "'Space Mono', monospace" }}>{nameCharCount}/64</span>
                  </div>
                  <input value={name} onChange={e => { setName(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "")); setErrors([]); }} placeholder="my-awesome-skill" style={{
                    width: "100%", padding: "10px 14px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface-alt)",
                    color: "var(--text)", fontSize: 14, fontFamily: "'Space Mono', monospace", outline: "none", boxSizing: "border-box",
                    transition: "border-color 0.2s",
                  }}
                  onFocus={e => e.target.style.borderColor = "var(--border-focus)"}
                  onBlur={e => e.target.style.borderColor = "var(--border)"}
                  />
                  <div style={{ fontSize: 11, color: "var(--text-dim)", marginTop: 4 }}>kebab-case only — this becomes your /slash-command</div>
                </div>

                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: 0.5 }}>Description *</label>
                    <span style={{ fontSize: 11, color: descCharCount > 1024 ? "var(--error)" : descCharCount > 900 ? "var(--warning)" : "var(--text-dim)", fontFamily: "'Space Mono', monospace" }}>{descCharCount}/1024</span>
                  </div>
                  <textarea value={description} onChange={e => { setDescription(e.target.value); setErrors([]); }} placeholder="What this skill does and when Claude should use it. Be specific — this is the primary triggering mechanism." rows={3} style={{
                    width: "100%", padding: "10px 14px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface-alt)",
                    color: "var(--text)", fontSize: 13, fontFamily: "'DM Sans', sans-serif", outline: "none", resize: "vertical", boxSizing: "border-box",
                    lineHeight: 1.5, transition: "border-color 0.2s",
                  }}
                  onFocus={e => e.target.style.borderColor = "var(--border-focus)"}
                  onBlur={e => e.target.style.borderColor = "var(--border)"}
                  />
                  <div style={{ fontSize: 11, color: "var(--text-dim)", marginTop: 4 }}>Tip: Be "pushy" — include trigger phrases like "Use when the user asks to…"</div>
                </div>
              </div>

              <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, padding: 24 }}>
                <h2 style={{ fontFamily: "'Space Mono', monospace", fontSize: 14, fontWeight: 700, margin: "0 0 16px", textTransform: "uppercase", letterSpacing: 1, color: "var(--accent)" }}>Instructions</h2>
                <textarea ref={textareaRef} value={body} onChange={e => setBody(e.target.value)} placeholder={`# My Skill Name\n\n## Instructions\n1. First step\n2. Second step\n\n## Examples\n- Example usage\n\n## Guidelines\n- Best practices here`} rows={16} style={{
                  width: "100%", padding: "14px 16px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface-alt)",
                  color: "var(--text)", fontSize: 13, fontFamily: "'Space Mono', monospace", outline: "none", resize: "vertical", boxSizing: "border-box",
                  lineHeight: 1.7, transition: "border-color 0.2s", tabSize: 2,
                }}
                onFocus={e => e.target.style.borderColor = "var(--border-focus)"}
                onBlur={e => e.target.style.borderColor = "var(--border)"}
                onKeyDown={e => {
                  if (e.key === "Tab") {
                    e.preventDefault();
                    const start = e.target.selectionStart;
                    const end = e.target.selectionEnd;
                    setBody(body.slice(0, start) + "  " + body.slice(end));
                    setTimeout(() => { e.target.selectionStart = e.target.selectionEnd = start + 2; }, 0);
                  }
                }}
                />
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
                  <span style={{ fontSize: 11, color: "var(--text-dim)" }}>Markdown supported — Tab inserts spaces</span>
                  <span style={{ fontSize: 11, color: body.split("\n").length > 500 ? "var(--warning)" : "var(--text-dim)", fontFamily: "'Space Mono', monospace" }}>{body.split("\n").length} lines</span>
                </div>
              </div>

              <button onClick={() => setShowAdvanced(!showAdvanced)} style={{
                padding: "10px 16px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface)",
                color: "var(--text-muted)", cursor: "pointer", fontSize: 13, fontFamily: "'Space Mono', monospace",
                display: "flex", alignItems: "center", gap: 8, width: "100%", justifyContent: "center",
              }}>
                <span style={{ transform: showAdvanced ? "rotate(90deg)" : "rotate(0)", transition: "transform 0.2s", display: "inline-block" }}>▸</span>
                Advanced Options
              </button>

              {showAdvanced && (
                <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
                  {[
                    { label: "License", value: license, set: setLicense, placeholder: "e.g. Apache-2.0, MIT, Complete terms in LICENSE.txt" },
                    { label: "Compatibility", value: compatibility, set: setCompatibility, placeholder: "Required tools or dependencies" },
                    { label: "Allowed Tools", value: allowedTools, set: setAllowedTools, placeholder: "e.g. bash, web_search" },
                  ].map(f => (
                    <div key={f.label}>
                      <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: 0.5, display: "block", marginBottom: 6 }}>{f.label}</label>
                      <input value={f.value} onChange={e => f.set(e.target.value)} placeholder={f.placeholder} style={{
                        width: "100%", padding: "10px 14px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface-alt)",
                        color: "var(--text)", fontSize: 13, outline: "none", boxSizing: "border-box",
                      }}
                      onFocus={e => e.target.style.borderColor = "var(--border-focus)"}
                      onBlur={e => e.target.style.borderColor = "var(--border)"}
                      />
                    </div>
                  ))}

                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: 0.5, display: "block", marginBottom: 10 }}>Bundled Resources</label>
                    <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                      {[
                        { label: "scripts/", val: hasScripts, set: setHasScripts, desc: "Executable code" },
                        { label: "references/", val: hasRefs, set: setHasRefs, desc: "Docs & guides" },
                        { label: "assets/", val: hasAssets, set: setHasAssets, desc: "Templates & files" },
                      ].map(r => (
                        <button key={r.label} onClick={() => r.set(!r.val)} style={{
                          padding: "8px 14px", borderRadius: 8, border: "1px solid",
                          borderColor: r.val ? "var(--border-focus)" : "var(--border)",
                          background: r.val ? "var(--accent-glow)" : "var(--surface-alt)",
                          color: r.val ? "var(--accent)" : "var(--text-muted)",
                          cursor: "pointer", fontSize: 12, fontFamily: "'Space Mono', monospace",
                        }}>
                          {r.val ? "✓ " : "+ "}{r.label}
                          <div style={{ fontSize: 10, opacity: 0.7, marginTop: 2 }}>{r.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 16, position: "sticky", top: 24 }}>

              <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, padding: 20 }}>
                <h3 style={{ fontFamily: "'Space Mono', monospace", fontSize: 12, fontWeight: 700, margin: "0 0 12px", textTransform: "uppercase", letterSpacing: 1, color: "var(--text-muted)" }}>Structure</h3>
                <FileTree name={name} body={body} hasScripts={hasScripts} hasAssets={hasAssets} hasRefs={hasRefs} />
              </div>

              {errors.length > 0 && (
                <div style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.3)", borderRadius: 12, padding: 16 }}>
                  <h3 style={{ fontFamily: "'Space Mono', monospace", fontSize: 12, fontWeight: 700, margin: "0 0 8px", color: "var(--error)" }}>Validation Errors</h3>
                  {errors.map((err, i) => (
                    <div key={i} style={{ fontSize: 12, color: "var(--error)", marginBottom: 4, paddingLeft: 12, position: "relative" }}>
                      <span style={{ position: "absolute", left: 0 }}>×</span>{err}
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <button onClick={handleValidate} style={{
                  padding: "12px 16px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface)",
                  color: "var(--text)", cursor: "pointer", fontSize: 13, fontWeight: 600, fontFamily: "'Space Mono', monospace",
                  transition: "all 0.15s", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                }}
                onMouseEnter={e => { e.target.style.borderColor = "var(--border-focus)"; }}
                onMouseLeave={e => { e.target.style.borderColor = "var(--border)"; }}
                >
                  ✓ Validate
                </button>

                <button onClick={handleExport} style={{
                  padding: "12px 16px", borderRadius: 10, border: "none",
                  background: "linear-gradient(135deg, #6366f1, #818cf8)", color: "#fff",
                  cursor: "pointer", fontSize: 13, fontWeight: 700, fontFamily: "'Space Mono', monospace",
                  transition: "all 0.15s", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                  boxShadow: "0 4px 16px rgba(99,102,241,0.3)",
                }}
                onMouseEnter={e => { e.target.style.transform = "translateY(-1px)"; e.target.style.boxShadow = "0 6px 24px rgba(99,102,241,0.4)"; }}
                onMouseLeave={e => { e.target.style.transform = "translateY(0)"; e.target.style.boxShadow = "0 4px 16px rgba(99,102,241,0.3)"; }}
                >
                  ↓ Export SKILL.md
                </button>

                <button onClick={handleCopyRaw} style={{
                  padding: "12px 16px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface)",
                  color: "var(--text-muted)", cursor: "pointer", fontSize: 13, fontFamily: "'Space Mono', monospace",
                  transition: "all 0.15s", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                }}
                onMouseEnter={e => { e.target.style.borderColor = "var(--border-focus)"; }}
                onMouseLeave={e => { e.target.style.borderColor = "var(--border)"; }}
                >
                  ⎘ Copy Raw
                </button>
              </div>

              <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, padding: 16 }}>
                <h3 style={{ fontFamily: "'Space Mono', monospace", fontSize: 12, fontWeight: 700, margin: "0 0 10px", textTransform: "uppercase", letterSpacing: 1, color: "var(--text-muted)" }}>Tips</h3>
                <div style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.6 }}>
                  <div style={{ marginBottom: 6 }}>
                    <span style={{ color: "var(--accent)" }}>›</span> Description is the <b>trigger</b> — make it specific
                  </div>
                  <div style={{ marginBottom: 6 }}>
                    <span style={{ color: "var(--accent)" }}>›</span> Keep SKILL.md under 500 lines
                  </div>
                  <div style={{ marginBottom: 6 }}>
                    <span style={{ color: "var(--accent)" }}>›</span> Include concrete examples in body
                  </div>
                  <div>
                    <span style={{ color: "var(--accent)" }}>›</span> Use imperative form: "Do X" not "You should X"
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "preview" && (
          <div style={{ maxWidth: 720, margin: "0 auto" }}>
            <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, padding: 32 }}>
              <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
                <span style={{ padding: "4px 10px", borderRadius: 6, background: "var(--accent-glow)", color: "var(--accent)", fontSize: 12, fontFamily: "'Space Mono', monospace", fontWeight: 700 }}>/{name || "skill-name"}</span>
                {license && <span style={{ padding: "4px 10px", borderRadius: 6, background: "var(--surface-alt)", color: "var(--text-dim)", fontSize: 11, fontFamily: "'Space Mono', monospace" }}>{license}</span>}
              </div>
              <div style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 24, lineHeight: 1.6, padding: 16, background: "var(--surface-alt)", borderRadius: 8, borderLeft: "3px solid var(--accent)" }}>
                {description || "No description yet…"}
              </div>
              <MarkdownPreview content={body || "*No instructions written yet*"} />
            </div>
          </div>
        )}

        {activeTab === "raw" && (
          <div style={{ maxWidth: 720, margin: "0 auto" }}>
            <div style={{ position: "relative" }}>
              <pre style={{
                background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, padding: 24,
                fontFamily: "'Space Mono', monospace", fontSize: 12, lineHeight: 1.7, color: "var(--text)",
                overflow: "auto", whiteSpace: "pre-wrap", wordBreak: "break-word",
              }}>
                {fullContent || "---\nname: \ndescription: \n---\n"}
              </pre>
              <button onClick={handleCopyRaw} style={{
                position: "absolute", top: 12, right: 12, padding: "6px 12px", borderRadius: 6,
                border: "1px solid var(--border)", background: "var(--surface-alt)", color: "var(--text-muted)",
                cursor: "pointer", fontSize: 11, fontFamily: "'Space Mono', monospace",
              }}>
                Copy
              </button>
            </div>
          </div>
        )}
      </div>

      {toast && (
        <div style={{
          position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)",
          padding: "12px 24px", borderRadius: 10,
          background: toast.type === "success" ? "rgba(52,211,153,0.15)" : "rgba(248,113,113,0.15)",
          border: `1px solid ${toast.type === "success" ? "rgba(52,211,153,0.4)" : "rgba(248,113,113,0.4)"}`,
          color: toast.type === "success" ? "var(--success)" : "var(--error)",
          fontSize: 13, fontFamily: "'Space Mono', monospace", fontWeight: 600, zIndex: 100,
          backdropFilter: "blur(12px)", boxShadow: "0 8px 32px rgba(0,0,0,0.3)",
          animation: "fadeIn 0.2s ease",
        }}>
          {toast.msg}
        </div>
      )}

      <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: translateX(-50%) translateY(8px); } to { opacity: 1; transform: translateX(-50%) translateY(0); } }
        input::placeholder, textarea::placeholder { color: var(--text-dim); }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: var(--border); border-radius: 3px; }
        @media (max-width: 768px) {
          [style*="grid-template-columns: 1fr 300px"] { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}
