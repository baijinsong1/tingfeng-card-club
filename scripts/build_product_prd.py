from __future__ import annotations

import re
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


WORKSPACE = Path("/Users/a1/AI/听风牌社")
SOURCE = WORKSPACE / "docs/听风牌社自助组队小程序产品需求文档.md"
OUTPUT = WORKSPACE / "docs/听风牌社自助组队小程序产品需求文档.docx"
LOGO = WORKSPACE / "assets/tingfeng-avatar-512.png"

INK = "111111"
FOREST = "17483F"
FOREST_LIGHT = "EAF1EE"
GOLD = "C39A52"
CREAM = "FBF6EA"
WHITE = "FFFFFF"
BORDER = "D9D9D9"
MUTED = "666666"
BODY_FONT = "Noto Sans CJK SC"
LATIN_FONT = "Aptos"


def set_cell_shading(cell, fill: str) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_cell_width(cell, width_twips: int) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_w = tc_pr.find(qn("w:tcW"))
    if tc_w is None:
        tc_w = OxmlElement("w:tcW")
        tc_pr.append(tc_w)
    tc_w.set(qn("w:w"), str(width_twips))
    tc_w.set(qn("w:type"), "dxa")


def set_cell_margins(cell, top=100, start=120, bottom=100, end=120) -> None:
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for margin_name, margin_value in (
        ("top", top),
        ("start", start),
        ("bottom", bottom),
        ("end", end),
    ):
        node = tc_mar.find(qn(f"w:{margin_name}"))
        if node is None:
            node = OxmlElement(f"w:{margin_name}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(margin_value))
        node.set(qn("w:type"), "dxa")


def set_table_borders(table, color=BORDER, size="6") -> None:
    tbl_pr = table._tbl.tblPr
    borders = tbl_pr.first_child_found_in("w:tblBorders")
    if borders is None:
        borders = OxmlElement("w:tblBorders")
        tbl_pr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        tag = f"w:{edge}"
        node = borders.find(qn(tag))
        if node is None:
            node = OxmlElement(tag)
            borders.append(node)
        node.set(qn("w:val"), "single")
        node.set(qn("w:sz"), size)
        node.set(qn("w:space"), "0")
        node.set(qn("w:color"), color)


def set_repeat_table_header(row) -> None:
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)


def prevent_row_split(row) -> None:
    tr_pr = row._tr.get_or_add_trPr()
    cant_split = OxmlElement("w:cantSplit")
    cant_split.set(qn("w:val"), "true")
    tr_pr.append(cant_split)


def set_repeat_as_heading(paragraph) -> None:
    p_pr = paragraph._p.get_or_add_pPr()
    keep_next = p_pr.find(qn("w:keepNext"))
    if keep_next is None:
        keep_next = OxmlElement("w:keepNext")
        p_pr.append(keep_next)
    keep_next.set(qn("w:val"), "true")


def set_font(run, name=BODY_FONT, size=None, bold=None, color=None) -> None:
    run.font.name = name
    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), name)
    run._element.get_or_add_rPr().rFonts.set(qn("w:ascii"), name)
    run._element.get_or_add_rPr().rFonts.set(qn("w:hAnsi"), name)
    run._element.get_or_add_rPr().rFonts.set(qn("w:cs"), name)
    if size is not None:
        run.font.size = Pt(size)
    if bold is not None:
        run.font.bold = bold
    if color is not None:
        run.font.color.rgb = RGBColor.from_string(color)


def clear_paragraph(paragraph) -> None:
    for child in list(paragraph._p):
        if child.tag != qn("w:pPr"):
            paragraph._p.remove(child)


def add_inline_runs(paragraph, text: str, size=10.5, color=INK, bold=False) -> None:
    text = text.replace("`", "")
    parts = re.split(r"(\*\*.*?\*\*)", text)
    for part in parts:
        if not part:
            continue
        is_bold = part.startswith("**") and part.endswith("**")
        content = part[2:-2] if is_bold else part
        run = paragraph.add_run(content)
        set_font(run, size=size, bold=(bold or is_bold), color=color)


def add_page_number(paragraph) -> None:
    paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    run = paragraph.add_run()
    set_font(run, size=8.5, color=MUTED)
    fld_char1 = OxmlElement("w:fldChar")
    fld_char1.set(qn("w:fldCharType"), "begin")
    instr_text = OxmlElement("w:instrText")
    instr_text.set(qn("xml:space"), "preserve")
    instr_text.text = " PAGE "
    fld_char2 = OxmlElement("w:fldChar")
    fld_char2.set(qn("w:fldCharType"), "end")
    run._r.append(fld_char1)
    run._r.append(instr_text)
    run._r.append(fld_char2)


def style_document(document: Document) -> None:
    section = document.sections[0]
    section.page_width = Inches(8.5)
    section.page_height = Inches(11)
    section.top_margin = Inches(0.72)
    section.bottom_margin = Inches(0.7)
    section.left_margin = Inches(0.82)
    section.right_margin = Inches(0.82)
    section.header_distance = Inches(0.35)
    section.footer_distance = Inches(0.36)
    section.different_first_page_header_footer = True

    normal = document.styles["Normal"]
    normal.font.name = BODY_FONT
    for font_key in ("w:eastAsia", "w:ascii", "w:hAnsi", "w:cs"):
        normal._element.rPr.rFonts.set(qn(font_key), BODY_FONT)
    normal.font.size = Pt(10.5)
    normal.font.color.rgb = RGBColor.from_string(INK)
    normal.paragraph_format.space_after = Pt(5)
    normal.paragraph_format.line_spacing = 1.35
    normal.paragraph_format.widow_control = True

    for style_name, size, before, after in (
        ("Title", 27, 0, 12),
        ("Heading 1", 17.5, 18, 7),
        ("Heading 2", 13, 13, 5),
        ("Heading 3", 11.2, 9, 3),
    ):
        style = document.styles[style_name]
        style.font.name = BODY_FONT
        for font_key in ("w:eastAsia", "w:ascii", "w:hAnsi", "w:cs"):
            style._element.rPr.rFonts.set(qn(font_key), BODY_FONT)
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = RGBColor.from_string(INK)
        style.paragraph_format.space_before = Pt(before)
        style.paragraph_format.space_after = Pt(after)
        style.paragraph_format.keep_with_next = True
        style.paragraph_format.line_spacing = 1.1

    title_style = document.styles["Title"]
    title_p_pr = title_style.element.get_or_add_pPr()
    for border in title_p_pr.findall(qn("w:pBdr")):
        title_p_pr.remove(border)

    header = section.header
    hp = header.paragraphs[0]
    hp.alignment = WD_ALIGN_PARAGRAPH.LEFT
    hr = hp.add_run("听风牌社自助组队小程序产品需求文档")
    set_font(hr, size=8.5, color=MUTED)

    footer = section.footer
    fp = footer.paragraphs[0]
    add_page_number(fp)


def add_cover(document: Document) -> None:
    p = document.add_paragraph()
    p.paragraph_format.space_before = Pt(16)
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run().add_picture(str(LOGO), width=Inches(1.25))

    brand = document.add_paragraph()
    brand.alignment = WD_ALIGN_PARAGRAPH.CENTER
    brand.paragraph_format.space_before = Pt(14)
    brand.paragraph_format.space_after = Pt(25)
    r = brand.add_run("听风牌社")
    set_font(r, size=15, bold=True, color=FOREST)

    title = document.add_paragraph(style="Title")
    title.alignment = WD_ALIGN_PARAGRAPH.LEFT
    title.paragraph_format.space_before = Pt(14)
    title.paragraph_format.space_after = Pt(12)
    r = title.add_run("听风牌社棋牌室\n自助组队小程序产品需求文档")
    set_font(r, size=27, bold=True, color=INK)

    subtitle = document.add_paragraph()
    subtitle.paragraph_format.space_after = Pt(30)
    r = subtitle.add_run("五间包厢状态、自助组队预约与到店开台的产品方案")
    set_font(r, size=13.5, bold=False, color=MUTED)

    intro = document.add_paragraph()
    intro.paragraph_format.space_after = Pt(16)
    add_inline_runs(
        intro,
        "本草案面向产品设计、研发和门店运营，明确首版范围、状态规则、页面流程、后台能力与验收条件。",
        size=11,
    )

    meta = document.add_table(rows=4, cols=2)
    meta.alignment = WD_TABLE_ALIGNMENT.LEFT
    meta.autofit = False
    meta_data = (
        ("文档版本", "V1.1 产品草案"),
        ("编制日期", "2026年11月29日"),
        ("产品形态", "微信小程序与后台管理端"),
        ("适用对象", "产品、设计、研发、测试及门店运营"),
    )
    for row, (label, value) in zip(meta.rows, meta_data):
        row.cells[0].text = label
        row.cells[1].text = value
        set_cell_width(row.cells[0], 1400)
        set_cell_width(row.cells[1], 4800)
        for idx, cell in enumerate(row.cells):
            set_cell_margins(cell, top=110, bottom=110, start=140, end=140)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            cell.paragraphs[0].paragraph_format.space_after = Pt(0)
            if idx == 0:
                set_cell_shading(cell, FOREST_LIGHT)
            for run in cell.paragraphs[0].runs:
                set_font(run, size=9.5, bold=(idx == 0), color=FOREST if idx == 0 else INK)
    set_table_borders(meta, color=BORDER)

    document.add_page_break()


def parse_table(lines: list[str], start: int):
    table_lines = []
    index = start
    while index < len(lines) and lines[index].strip().startswith("|"):
        table_lines.append(lines[index].strip())
        index += 1
    rows = []
    for line in table_lines:
        cells = [c.strip() for c in line.strip("|").split("|")]
        if all(re.fullmatch(r":?-{3,}:?", c) for c in cells):
            continue
        rows.append(cells)
    return rows, index


def add_data_table(document: Document, rows: list[list[str]]) -> None:
    if not rows:
        return
    cols = max(len(row) for row in rows)
    table = document.add_table(rows=len(rows), cols=cols)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    total_width = 6.86
    if cols == 2:
        widths = [2.1, total_width - 2.1]
    elif cols == 3:
        widths = [1.55, 3.55, total_width - 5.1]
    elif cols == 4:
        widths = [1.45, 1.8, 1.8, total_width - 5.05]
    else:
        widths = [total_width / cols] * cols

    set_table_borders(table)
    for row_index, row_values in enumerate(rows):
        row = table.rows[row_index]
        prevent_row_split(row)
        if row_index == 0:
            set_repeat_table_header(row)
        for col_index in range(cols):
            cell = row.cells[col_index]
            value = row_values[col_index] if col_index < len(row_values) else ""
            set_cell_width(cell, int(widths[col_index] * 1440))
            set_cell_margins(cell)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            if row_index == 0:
                set_cell_shading(cell, FOREST)
                color = WHITE
                bold = True
                size = 8.7
            else:
                set_cell_shading(cell, WHITE if row_index % 2 else CREAM)
                color = INK
                bold = False
                size = 8.8
            p = cell.paragraphs[0]
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.2
            if col_index == 0 and row_index > 0 and cols > 2 and len(value) <= 8:
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            else:
                p.alignment = WD_ALIGN_PARAGRAPH.LEFT
            add_inline_runs(p, value, size=size, color=color, bold=bold)
    after = document.add_paragraph()
    after.paragraph_format.space_after = Pt(3)


def add_flow(document: Document, text: str) -> None:
    steps = [step.strip() for step in text.split("→") if step.strip()]
    table = document.add_table(rows=1, cols=len(steps))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    set_table_borders(table, color=GOLD, size="7")
    for index, (cell, step) in enumerate(zip(table.rows[0].cells, steps)):
        set_cell_width(cell, int((6.8 / len(steps)) * 1440))
        set_cell_margins(cell, top=150, start=80, bottom=150, end=80)
        cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
        set_cell_shading(cell, FOREST_LIGHT if index % 2 == 0 else WHITE)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_after = Pt(0)
        r = p.add_run(step)
        set_font(r, size=9.2, bold=True, color=FOREST)
    after = document.add_paragraph()
    after.paragraph_format.space_after = Pt(3)


def add_bullet(document: Document, text: str, ordered: bool, number: str | None = None) -> None:
    p = document.add_paragraph()
    p.paragraph_format.left_indent = Inches(0.28)
    p.paragraph_format.first_line_indent = Inches(-0.2)
    p.paragraph_format.space_after = Pt(2.5)
    marker = f"{number}." if ordered and number else "•"
    r = p.add_run(marker + " ")
    set_font(r, size=10.2, bold=ordered, color=FOREST)
    add_inline_runs(p, text, size=10.2)


def add_markdown(document: Document, markdown: str) -> None:
    lines = markdown.splitlines()
    index = 0
    while index < len(lines):
        raw = lines[index]
        line = raw.strip()
        if not line:
            index += 1
            continue
        if line.startswith("| "):
            rows, next_index = parse_table(lines, index)
            add_data_table(document, rows)
            index = next_index
            continue
        if "→" in line and line.count("→") >= 3 and not line.startswith("`"):
            add_flow(document, line)
            index += 1
            continue
        if line.startswith("# "):
            index += 1
            continue
        if line.startswith("## "):
            p = document.add_paragraph(style="Heading 1")
            add_inline_runs(p, line[3:], size=17.5, color=INK, bold=True)
            set_repeat_as_heading(p)
            index += 1
            continue
        if line.startswith("### "):
            p = document.add_paragraph(style="Heading 2")
            add_inline_runs(p, line[4:], size=13, color=INK, bold=True)
            set_repeat_as_heading(p)
            index += 1
            continue
        if line.startswith("#### "):
            p = document.add_paragraph(style="Heading 3")
            add_inline_runs(p, line[5:], size=11.2, color=INK, bold=True)
            set_repeat_as_heading(p)
            index += 1
            continue
        if line.startswith("> "):
            p = document.add_paragraph()
            p.paragraph_format.left_indent = Inches(0.35)
            p.paragraph_format.right_indent = Inches(0.25)
            p.paragraph_format.space_before = Pt(3)
            p.paragraph_format.space_after = Pt(6)
            add_inline_runs(p, line[2:], size=10.3, color=FOREST, bold=True)
            index += 1
            continue
        ordered_match = re.match(r"^(\d+)\.\s+(.*)$", line)
        if ordered_match:
            add_bullet(document, ordered_match.group(2), True, ordered_match.group(1))
            index += 1
            continue
        if line.startswith("- "):
            add_bullet(document, line[2:], False)
            index += 1
            continue
        p = document.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
        add_inline_runs(p, line, size=10.5)
        index += 1


def main() -> None:
    document = Document()
    style_document(document)
    add_cover(document)
    add_markdown(document, SOURCE.read_text(encoding="utf-8"))

    props = document.core_properties
    props.title = "听风牌社棋牌室自助组队小程序产品需求文档"
    props.subject = "小程序产品需求说明"
    props.author = "听风牌社"
    props.keywords = "小程序, 棋牌室, 自助组队, 包厢, 产品需求文档"
    props.comments = "V1.1 产品草案"

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    document.save(OUTPUT)
    print(OUTPUT)


if __name__ == "__main__":
    main()
