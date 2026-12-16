#!/usr/bin/env python3
"""Build docs/index.html — a single-file study website from the repo's notes and code.

Run from the repo root:  python3 tools/build_site.py
"""
import html, json, os, posixpath, re
import markdown

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "docs", "index.html")

ABAP_KW = set("""
abap_true abap_false abstract add all alias aliases and append appending as ascending assign assigned assigning at
authority-check begin between binary by call case cast catch changing check class class-data class-methods
cleanup clear close collect commit comparing components concatenate cond condense constants constructor continue
conv corresponding create data default define definition delete descending describe do else elseif end endcase
endclass endchain endform endfunction endif endinterface endloop endmethod endmodule endselect endtry endwhile
enddo endat event events exceptions exit exporting final find first for form free from function group hashed
if implementation import importing in include index inheriting initial initialization inner insert instance
interface interfaces into is join key leave left like line lines loop message method methods modify module
move new non-unique not occurrences of on optional or order others outer output parameters perform private
protected public raise raising read receiving redefinition reduce ref refresh replace report return returning
rollback screen select select-options selection-screen set sort sorted split standard start-of-selection
end-of-selection structure submit sum switch table tables then to top-of-page translate try type types unique
up update using value values when where while with work write
""".split())

def esc(s):
    return html.escape(s, quote=False)

def hl_abap(code):
    """Very small ABAP highlighter → HTML."""
    out = []
    for line in code.split("\n"):
        if line.startswith("*"):
            out.append(f'<span class="c">{esc(line)}</span>')
            continue
        i, buf = 0, []
        while i < len(line):
            ch = line[i]
            if ch == '"':
                buf.append(f'<span class="c">{esc(line[i:])}</span>'); break
            if ch in "'`|":
                j = line.find(ch, i + 1)
                j = len(line) - 1 if j == -1 else j
                buf.append(f'<span class="s">{esc(line[i:j+1])}</span>'); i = j + 1; continue
            m = re.match(r"[A-Za-z_][\w\-]*", line[i:])
            if m and (i == 0 or not re.match(r"[\w~>=\-]", line[i-1])):
                w = m.group(0)
                buf.append(f'<span class="k">{esc(w)}</span>' if w.lower() in ABAP_KW else esc(w))
                i += len(w); continue
            m = re.match(r"\d+", line[i:])
            if m and (i == 0 or not re.match(r"\w", line[i-1])):
                buf.append(f'<span class="n">{m.group(0)}</span>'); i += len(m.group(0)); continue
            buf.append(esc(ch)); i += 1
        out.append("".join(buf))
    return "\n".join(out)

def slug(s):
    s = re.sub(r"<[^>]+>", "", s).lower()
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s or "sec"

# ---------- collect source files ----------
pages, path_to_id = [], {}

def add(pid, group, title, src_rel, kind):
    pages.append(dict(id=pid, group=group, title=title, src=src_rel, kind=kind))
    path_to_id[src_rel] = pid
    if src_rel.endswith("/README.md"):
        path_to_id[posixpath.dirname(src_rel)] = pid

def first_h1(path):
    for ln in open(path, encoding="utf-8"):
        if ln.startswith("# "):
            return ln[2:].strip()
    return os.path.basename(path)

tdir = os.path.join(ROOT, "01-topics")
for d in sorted(os.listdir(tdir)):
    f = os.path.join(tdir, d, "README.md")
    if os.path.isfile(f):
        t = first_h1(f)
        t = re.sub(r"\s+—\s+.*$", "", t)            # drop "— SE11" style suffix
        add("t" + d, "Topics", t.replace(" · ", " "), f"01-topics/{d}/README.md", "topic")

prep_order = ["study-plan", "conceptual-qa", "scenario-based", "tricky-questions", "senior-lead-questions",
              "coding-exercises", "project-based", "rapid-revision"]
pdir = os.path.join(ROOT, "04-interview-prep")
files = [f[:-3] for f in os.listdir(pdir) if f.endswith(".md")]
for name in sorted(files, key=lambda n: (prep_order.index(n) if n in prep_order else 99, n)):
    add("prep-" + name, "Interview prep", first_h1(os.path.join(pdir, name + ".md")),
        f"04-interview-prep/{name}.md", "md")

cdir = os.path.join(ROOT, "02-code", "demos")
for f in sorted(os.listdir(cdir)):
    if f.endswith((".abap", ".asddls")):
        add("code-" + slug(f.split(".")[0]), "Code demos", f, f"02-code/demos/{f}", "code")
pj = os.path.join(ROOT, "02-code", "projects")
for proj in sorted(os.listdir(pj)) if os.path.isdir(pj) else []:
    sub = os.path.join(pj, proj)
    if os.path.isdir(sub):
        for r, _, fs in os.walk(sub):
            for f in sorted(fs):
                if f.endswith((".abap", ".asddls")):
                    rel = os.path.relpath(os.path.join(r, f), ROOT).replace(os.sep, "/")
                    add("proj-" + slug(proj + "-" + f.split(".")[0]), "Project code", f"{proj}/{f}", rel, "code")

adir = os.path.join(ROOT, "03-code-analysis")
for f in sorted(os.listdir(adir)):
    if f.endswith(".md") and not f.startswith("_"):
        add("an-" + slug(f[:-3]), "Code analysis", first_h1(os.path.join(adir, f)).replace("Analysis: ", ""),
            f"03-code-analysis/{f}", "md")

vdir = os.path.join(ROOT, "05-video-notes")
for f in sorted(os.listdir(vdir)) if os.path.isdir(vdir) else []:
    if f.endswith(".md") and not f.startswith("_"):
        add("vid-" + slug(f[:-3]), "Video notes", first_h1(os.path.join(vdir, f)).replace("Video notes: ", ""),
            f"05-video-notes/{f}", "md")

# ---------- render ----------
def resolve_link(src_rel, href):
    if re.match(r"^(https?:|mailto:|#)", href):
        return None
    target = posixpath.normpath(posixpath.join(posixpath.dirname(src_rel), href.split("#")[0])).rstrip("/")
    if target.endswith("/README.md"):
        target = target[:-10]
    return path_to_id.get(target)

def render_md(src_rel):
    text = open(os.path.join(ROOT, src_rel), encoding="utf-8").read()
    text = re.sub(r"^> Status:.*\n", "", text, flags=re.M)        # repo-only checkboxes
    text = re.sub(r"^# .*\n", "", text, count=1)                  # title shown by the page header
    body = markdown.markdown(text, extensions=["tables", "fenced_code", "sane_lists"])
    def code_sub(m):
        lang, code = m.group(1) or "", html.unescape(m.group(2))
        inner = hl_abap(code) if lang == "abap" else esc(code)
        return f'<pre data-lang="{lang or "text"}"><code>{inner}</code></pre>'
    body = re.sub(r'<pre><code(?: class="language-(\w+)")?>(.*?)</code></pre>', code_sub, body, flags=re.S)
    def link_sub(m):
        href = html.unescape(m.group(1))
        pid = resolve_link(src_rel, href)
        if pid:
            return f'<a href="#{pid}" data-nav="{pid}"'
        if href.startswith("http"):
            return f'<a href="{m.group(1)}" target="_blank" rel="noopener"'
        return f'<a href="https://github.com/vigneshdas2000/ABAP_Study/blob/main/{posixpath.normpath(posixpath.join(posixpath.dirname(src_rel), href))}" target="_blank" rel="noopener"'
    body = re.sub(r'<a href="([^"]*)"', link_sub, body)
    secs, seen = [], set()
    def h2_sub(m):
        title = m.group(1)
        sid = slug(title)
        while sid in seen:
            sid += "-x"
        seen.add(sid)
        secs.append([sid, re.sub(r"<[^>]+>", "", html.unescape(title))])
        return f'<h2 id="{sid}">{title}</h2>'
    body = re.sub(r"<h2>(.*?)</h2>", h2_sub, body)
    body = re.sub(r"<table>", '<div class="scroll"><table>', body).replace("</table>", "</table></div>")
    return body, secs

def render_code(src_rel):
    code = open(os.path.join(ROOT, src_rel), encoding="utf-8").read()
    lang = "abap" if src_rel.endswith(".abap") else "cds"
    inner = hl_abap(code) if lang == "abap" else esc(code)
    gh = f"https://github.com/vigneshdas2000/ABAP_Study/blob/main/{src_rel}"
    # link back to analysis if one exists
    base = os.path.basename(src_rel).split(".")[0]
    an = path_to_id.get(f"03-code-analysis/{base}.md")
    extra = f' · <a href="#{an}" data-nav="{an}">Read the analysis</a>' if an else ""
    head = f'<p class="meta">{len(code.splitlines())} lines · <a href="{gh}" target="_blank" rel="noopener">View on GitHub</a>{extra}</p>'
    return head + f'<pre data-lang="{lang}"><code>{inner}</code></pre>', []

def plain(h):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", h))).strip()

qcount = 0
for p in pages:
    body, secs = render_code(p["src"]) if p["kind"] == "code" else render_md(p["src"])
    p["html"], p["secs"], p["text"] = body, secs, plain(body)[:20000]
    qcount += len(re.findall(r"<strong>Q[\d:.]|<p><strong>\d+\.|<strong>S\d+\.", body))
    del p["src"]

groups = []
for p in pages:
    if p["group"] not in groups:
        groups.append(p["group"])

stats = dict(topics=sum(p["kind"] == "topic" for p in pages),
             questions=qcount,
             demos=sum(p["kind"] == "code" for p in pages),
             analyses=sum(p["group"] == "Code analysis" for p in pages))

data = json.dumps(dict(pages=pages, groups=groups, stats=stats), ensure_ascii=False)
data = data.replace("</", "<\\/")

tpl = open(os.path.join(ROOT, "tools", "site_template.html"), encoding="utf-8").read()
out = tpl.replace("/*__DATA__*/null", data)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
open(OUT, "w", encoding="utf-8").write(out)
# GitHub Pages may serve either the repo root or /docs — write both, and skip Jekyll
open(os.path.join(ROOT, "index.html"), "w", encoding="utf-8").write(out)
for d in (ROOT, os.path.dirname(OUT)):
    open(os.path.join(d, ".nojekyll"), "w").close()
print(f"Built {OUT}: {len(pages)} pages, {stats}")
