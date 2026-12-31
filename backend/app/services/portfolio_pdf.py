"""Vector executive report. All charts, text and registers use one authorized snapshot."""
from __future__ import annotations

import io
from datetime import datetime
from decimal import Decimal

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen.canvas import Canvas

from .export_engine import _unicode_font
from .report_labels import LABELS
from .report_metrics import Snapshot
from .report_narrative import narrative

W, H = A4
M = 38
R = W - M
SPAN = R - M
INK, SOFT, BLUE, NAVY = "#112446", "#48607C", "#254FF0", "#10244C"
RED, GREEN, GOLD = "#BD3046", "#087867", "#AC5D08"
PALE, LIGHT, GRID, WHITE = "#F2F6FC", "#EAF0FF", "#D7E1EF", "#FFFFFF"
STATUS_COLORS = {"planning": "#96A6BE", "on-track": BLUE, "at-risk": "#DC435E",
                 "on-hold": "#F3A737", "completed": "#0A9983"}


def _font(text, bold=False):
    try:
        text.encode("cp1252")
    except UnicodeEncodeError:
        return _unicode_font()
    return "Helvetica-Bold" if bold else "Helvetica"


def _wrap(text, width, font, size):
    """Wrap even a 255-character, unbroken title. No markup parsing."""
    lines = []
    rest = " ".join(text.split())
    while rest:
        if stringWidth(rest, font, size) <= width:
            lines.append(rest)
            break
        lo, hi = 1, len(rest)
        while lo < hi:
            mid = (lo + hi + 1) // 2
            if stringWidth(rest[:mid], font, size) <= width:
                lo = mid
            else:
                hi = mid - 1
        space = rest.rfind(" ", 0, lo + 1)
        end = space if space > lo // 2 else lo
        lines.append(rest[:end])
        rest = rest[end:].lstrip()
    return lines


def _amount(amount: Decimal, locale: str, *, signed=False) -> str:
    value = f"{amount:,.2f}"
    if locale in ("fr", "ru", "de"):
        value = value.replace(",", " ").replace(".", ",")
        if locale == "de":
            value = value.replace(" ", ".")
    return ("+" if signed and amount > 0 else "") + value


def _rate(numerator, denominator):
    return f"{(200*numerator + denominator) // (2*denominator)} %"


def render_report(snapshot: Snapshot, organization: str, locale: str, as_of: datetime,
                  ai_comment: str | None = None) -> bytes:
    return _Report(snapshot, organization, locale, as_of).render(ai_comment)


class _Report:
    def __init__(self, data, organization, locale, as_of):
        self.data = data
        self.org = " ".join(organization.split())
        self.locale = locale
        self.t = LABELS[locale]
        self.time = as_of.strftime("%Y-%m-%d   %H:%M UTC")
        self.notes = narrative(data, locale, lambda amount: _amount(amount, locale) + " USD")
        if data.overrun:
            self.notes["finance"] += " " + self.t["net"]
        self.buffer = io.BytesIO()
        self.c = Canvas(self.buffer, pagesize=A4, pageCompression=1)
        self.c.setCreator("4CHGM")
        self.c.setTitle(self.org + " | " + self.t["title"])
        self.c.setAuthor("4CHGM")
        self.page = 0

    def rect(self, x, y, w, h, color, radius=0):
        self.c.setFillColor(HexColor(color))
        self.c.roundRect(x, H - y - h, w, h, radius, stroke=0, fill=1)

    def rule(self, y, left=M, right=R):
        self.rect(left, y, right - left, .65, GRID)

    def line(self, x, y, text, size=10, color=INK, bold=False, width=None, align="left"):
        text = " ".join(str(text).split())
        font = _font(text, bold)
        if width and stringWidth(text, font, size) > width:
            size = max(min(8.5, size), size * width / stringWidth(text, font, size))
            if stringWidth(text, font, size) > width + .01:
                text = _wrap(text, width - stringWidth("...", font, size), font, size)[0] + "..."
        self.c.setFont(font, size)
        self.c.setFillColor(HexColor(color))
        draw = {"left": self.c.drawString, "right": self.c.drawRightString, "center": self.c.drawCentredString}
        draw[align](x, H - y, text)

    def paragraph(self, x, y, text, width, height, size=11, color=INK):
        font = _font(text)
        while True:
            lines = _wrap(text, width, font, size)
            leading = size * 1.41
            if len(lines) * leading <= height or size <= 8:
                break
            size -= .25
        for i, line in enumerate(lines):
            self.line(x, y + size + leading * i, line, size, color, width=width)

    def page_header(self, section, kicker=None):
        if self.page:
            self.c.showPage()
        self.page += 1
        c, t = self.c, self.t
        key = f"page-{self.page}"
        c.bookmarkPage(key)
        c.addOutlineEntry(t[section], key)
        # Match the vector mark from the application's favicon.
        for color, points in [(BLUE, [(1,27),(16,3),(26,3),(11,27)]),
                              (BLUE, [(14,27),(29,3),(38,3),(23,27)]),
                              ("#1533AD", [(23,27),(32,13),(32,36),(23,36)]),
                              ("#537BFF", [(1,21),(38,21),(34,27),(5,27)])]:
            path = c.beginPath()
            for i, (x, y) in enumerate(points):
                (path.lineTo if i else path.moveTo)(M + x * .71, H - 24 - y * .71)
            path.close()
            c.setFillColor(HexColor(color))
            c.drawPath(path, stroke=0, fill=1)
        self.line(M+33, 42, "4CHGM", 15.5, INK, True)
        self.line(R, 41, self.org, 11, SOFT, True, 350, "right")
        self.rule(59)
        self.line(M, 83, (kicker or t["title"]).upper(), 9.5, BLUE, True, SPAN)
        self.line(M, 122, t[section], 29, INK, True, SPAN)
        self.rule(H-49)
        self.line(M, H-29, t["private"], 9, SOFT, True, 190)
        self.line(W/2, H-29, self.time, 9, SOFT, align="center")
        self.line(R, H-29, f"4CHGM    /    {self.page:02d}", 9, BLUE, True, align="right")

    def strip(self, top, values):
        width = SPAN / len(values)
        self.rect(M, top, SPAN, 72, PALE, 8)
        for i, (label, value, color) in enumerate(values):
            x = M + width * i
            if i:
                self.rect(x, top+14, .7, 44, GRID)
            self.line(x+14, top+23, self.t[label], 9.5, SOFT, True, width-24)
            self.line(x+14, top+54, value, 23, color, True, width-24)

    def note(self, y, key, height=103, title="local"):
        self.rect(M, y, SPAN, height, LIGHT, 8)
        self.rect(M, y+14, 3, height-28, BLUE)
        self.line(M+16, y+23, self.t[title].upper(), 9.5, BLUE, True, SPAN-32)
        self.paragraph(M+16, y+32, self.notes[key], SPAN-32, height-38, 11)

    def overview(self, ai):
        d, t = self.data, self.t
        self.page_header("title", t["summary"])
        if not d.total:
            self.rect(M, 156, SPAN, 126, LIGHT, 10)
            self.paragraph(M+22, 185, t["empty"], SPAN-44, 80, 16)
            return
        self.strip(149, [("total",d.total,BLUE), ("progress",f"{d.avg_progress} %",INK),
                         ("late",d.late,RED if d.late else INK)])
        self.line(M, 254, t["status"], 15, INK, True)
        x, y, r = M + 89, 350, 73
        start = 90
        for i, (state, color) in enumerate(STATUS_COLORS.items()):
            n = d.statuses[state]
            angle = 360 * n / d.total
            if n:
                self.c.setFillColor(HexColor(color))
                self.c.wedge(x-r, H-y-r, x+r, H-y+r, start, -angle, stroke=0, fill=1)
                start -= angle
            h = 289 + i*31
            self.rect(M+207,h-9,9,9,color,2)
            self.line(M+226,h,t[state],10.5,INK,False,174)
            self.line(R-73,h,n,11,INK,True,48,"right")
            self.line(R,h,f"{100*n/d.total:.0f} %",10.5,SOFT,False,60,"right")
            if i < 4:
                self.rule(h+10,M+207)
        self.c.setFillColor(HexColor(WHITE))
        self.c.circle(x,H-y,r-18,stroke=0,fill=1)
        self.line(x,y+3,d.total-d.completed,27,INK,True,87,"center")
        self.line(x,y+21,t["open"],9,SOFT,False,99,"center")
        self.rect(M,449,SPAN,110,NAVY,9)
        self.line(M+18,475,t["local"],11,"#A6CAFF",True,SPAN-36)
        self.paragraph(M+18,486,self.notes["summary"],SPAN-36,67,13,WHITE)
        self.note(573,"next",99,"next")
        if ai:
            self.line(M,698,t["ai"],11,GREEN,True,SPAN)
            self.paragraph(M,707,ai,SPAN,76,10.5)
        elif ai == "":
            self.line(M,709,t["fallback"],10,SOFT,width=SPAN)
        else:
            self.rule(705)
            for i, (label, value) in enumerate([("over_budget",d.over_budget),("high",d.risk_counts[2]),("overdue",d.overdue_actions)]):
                left = M+i*SPAN/3
                self.line(left,730,t[label],9.5,SOFT,True,SPAN/3-6)
                self.line(left,758,value,19,INK,True,SPAN/3-6)

    def finance(self):
        d,t = self.data,self.t
        self.page_header("finance")
        gap = d.projected - d.planned
        self.strip(149,[("gap",_amount(gap,self.locale,signed=True)+" USD",RED if gap>0 else INK),
                        ("overrun",_amount(d.overrun,self.locale)+" USD",RED if d.overrun else INK)])
        maximum = max(d.planned,d.spent,d.projected)
        for i, (key,amount,color) in enumerate([("planned",d.planned,"#8FA4C4"),("spent",d.spent,BLUE),
                                                ("projected",d.projected,RED if gap>0 else GREEN)]):
            y = 257 + i*35
            self.line(M,y,t[key],10.5,INK,True,110)
            self.rect(M+116,y-10,230,12,PALE,3)
            if maximum and amount:
                width = 230*float(amount/maximum)
                self.rect(M+116,y-10,width,12,color,min(3,width/2))
            self.line(R,y,_amount(amount,self.locale)+" USD",11,INK,True,165,"right")
        self.note(352,"finance",102)
        self.line(M,486,t["variances"]+"  ·  USD",14,INK,True,SPAN)
        rows = sorted(d.rows,key=lambda a:abs(a.projected-a.planned),reverse=True)[:5]
        limit = max(abs(a.projected-a.planned) for a in rows)
        zero = M+264
        self.rect(zero,506,.8,30*len(rows),SOFT)
        for i,a in enumerate(rows):
            y = 526 + 30*i
            delta = a.projected-a.planned
            self.line(M,y,a.title,10,INK,True,149)
            color = RED if delta>0 else GREEN if delta<0 else SOFT
            if delta:
                width = 101*float(abs(delta)/limit)
                self.rect(zero-width if delta<0 else zero,y-10,width,11,color,min(2,width/2))
            self.line(R,y,_amount(delta,self.locale,signed=True),11,color,True,145,"right")
        self.note(671,"method",106,"method")

    def risks(self):
        d,t = self.data,self.t
        self.page_header("risks")
        self.strip(149,[("high",d.risk_counts[2],RED if d.risk_counts[2] else INK),
                        ("dependencies",d.blocked,INK),("undated",d.undated,INK),("unassigned",d.unassigned,INK)])
        self.line(M,251,t["matrix"],13.5,INK,True,SPAN)
        opened = sorted((a for a in d.rows if a.status!="completed"),key=lambda a:(-a.risk,-a.impact))
        self.line(M,278,t["risk"]+" / "+t["impact"],9,SOFT,True,105)
        shades = [(LIGHT,BLUE),("#FFF0D7",GOLD),("#FCE2E7",RED)]
        for col,(lo,hi) in enumerate([(0,39),(40,69),(70,100)]):
            x = M+111+col*137
            self.line(x+66,278,f"{lo} - {hi}",10,SOFT,True,align="center")
            for row,(a,b) in enumerate([(70,100),(45,69),(0,44)]):
                count=sum(a<=p.risk<=b and lo<=p.impact<=hi for p in opened)
                y=289+row*40
                if col==0:
                    self.line(M,y+23,f"{a} - {b}",10,SOFT,True)
                bg,fg = shades[2-row] if count else (PALE,SOFT)
                self.rect(x,y,133,36,bg,4)
                self.line(x+66,y+24,count,15,fg,True,108,"center")
        self.note(427,"risk",101)
        self.line(M,562,t["toprisk"],14,INK,True,SPAN)
        for key,x,width in [("initiative",M,160),("owner",M+167,114),("due",M+287,91),("risk",M+382,61),("impact",M+451,68)]:
            self.line(x,589,t[key],9,SOFT,True,width)
        self.rule(598)
        for i,a in enumerate(opened[:5]):
            y=621+33*i
            self.line(M,y,a.title,10,INK,True,158)
            self.line(M+167,y,a.owner or t["none"],10,SOFT,False,112)
            self.line(M+287,y,a.due_date or "-",10,RED if a.late else INK,False,88)
            self.line(M+382,y,f"{a.risk}/100",10,RED if a.risk>=70 else INK,True,58)
            self.line(M+451,y,f"{a.impact}/100",10,INK,False,66)
            self.rule(y+10)

    def adoption(self):
        d,t = self.data,self.t
        rows = [a for a in d.rows if a.groups or a.open_actions or a.decision]
        rows.sort(key=lambda a: (-a.overdue_actions,-a.behind,-(a.groups-a.measured),-a.stale))
        for offset in range(0,len(rows),5):
            self.page_header("adoption")
            self.strip(149,[("measured",f"{d.measured}/{d.groups}" if d.groups else "-",BLUE),
                            ("behind",d.behind,RED if d.behind else INK),
                            ("actions",d.open_actions,INK),("overdue",d.overdue_actions,RED if d.overdue_actions else INK)])
            self.note(239,"adoption",103)
            self.line(M,370,t["usage"],14,INK,True,260)
            self.line(R,370,f"{offset+1} - {min(offset+5,len(rows))}   /   {len(rows)}",10,SOFT,align="right")
            for i,a in enumerate(rows[offset:offset+5]):
                y=399+i*61
                self.rule(y-16)
                self.line(M,y,a.title,10.5,INK,True,190)
                if a.measured:
                    color = GOLD if a.stale else RED if a.behind else GREEN
                    self.rect(M+197,y-9,127,11,PALE,3)
                    width=127*a.active/a.population
                    if width:
                        self.rect(M+197,y-9,width,11,color,min(3,width/2))
                    self.line(M+363,y,_rate(a.active, a.population),10.5,color,True,37,"right")
                    self.line(R,y,f"{a.active} / {a.population}",10,INK,False,145,"right")
                else:
                    self.line(M+197,y,t["missing"],10,SOFT,True,169)
                info = [t["measured"]+f" {a.measured}/{a.groups}"] if a.groups else []
                if a.latest_date:
                    info.append(t["last"]+" "+a.latest_date)
                if a.behind:
                    info.append(t["behind"]+" "+str(a.behind))
                if a.stale:
                    info.append(t["stale"]+" "+str(a.stale))
                self.line(M,y+16,"   ·   ".join(info),9.2,SOFT,width=SPAN)
                actions = [t["actions"]+" "+str(a.open_actions)]
                if a.overdue_actions:
                    actions.append(t["overdue"]+f" {a.overdue_actions} ({a.oldest_due})")
                if a.decision:
                    actions.append(t["decision"]+" · "+t[a.decision])
                self.line(M,y+31,"   ·   ".join(actions),9.2,RED if a.overdue_actions else SOFT,width=SPAN)
            self.rule(699)
            self.paragraph(M,715,t["adoption_note"],SPAN,66,10.5,SOFT)

    def surveys(self):
        t = self.t
        # A survey is per group. Pooling responses across initiatives would
        # count the same person twice and hide different usage objectives.
        surveys = [(a.title, s) for a in self.data.rows for s in a.surveys]
        dimensions = ("informed", "understand", "support", "participate")
        for offset in range(0, len(surveys), 3):
            self.page_header("survey", "ICAP   /   " + t["local"])
            self.paragraph(M, 139, t["survey_basis"], SPAN, 54, 10.5, SOFT)
            for i, (name, s) in enumerate(surveys[offset:offset+3]):
                top = 202 + 189*i
                self.rule(top)
                self.line(M, top+23, name, 12, INK, True, 243)
                self.line(M+250, top+23, s.group_name, 10.5, BLUE, True, 179)
                self.line(R, top+23, s.date, 10, GOLD if s.stale else SOFT, True, 84, "right")
                usage = t["missing"] if s.active is None else _rate(s.active, s.population)
                basis = (f"{t['respondents']}  {s.respondents}/{s.population}     ·     "
                         f"{t['usage']}  {usage}     ·     {t['target']}  {s.target} %")
                self.line(M, top+44, basis, 10, SOFT, width=SPAN)
                low = min(s.counts)
                for j, (key, n) in enumerate(zip(dimensions, s.counts)):
                    x = M + 133*j
                    color = GOLD if n == low and n < s.respondents else BLUE
                    self.line(x, top+69, t[key], 10, INK, True, 119)
                    self.rect(x, top+79, 119, 7, PALE, 3)
                    if n:
                        w = 119*n/s.respondents
                        self.rect(x, top+79, w, 7, color, min(3, w/2))
                    self.line(x, top+105, _rate(n, s.respondents), 11, color, True)
                    self.line(x+119, top+105, f"{n}/{s.respondents}", 9, SOFT, False, 76, "right")
                if s.stale:
                    advice = "stale"
                elif low < s.respondents:
                    advice = dimensions[s.counts.index(low)]
                elif s.active is not None and 100*s.active < s.target*s.population:
                    advice = "check"
                else:
                    advice = "track"
                self.rect(M, top+119, SPAN, 47, LIGHT, 6)
                self.line(M+12, top+146, t["local"], 9.5, BLUE, True, 136)
                text = t["advise_"+advice]
                if stringWidth(text, _font(text), 10.5) <= SPAN-168:
                    self.line(M+156, top+146, text, 10.5)
                else:
                    self.paragraph(M+156, top+129, text, SPAN-168, 32, 10.5)
            self.line(R, 780, f"{offset+1} - {min(offset+3,len(surveys))}   /   {len(surveys)}",
                      9.5, SOFT, align="right")

    def register(self):
        t = self.t
        def new_sheet():
            self.page_header("detail")
            self.rect(M,144,SPAN,32,NAVY,6)
            self.line(M+12,164,t["initiative"]+" / "+t["owner"],10,WHITE,True,170)
            for key, x in [("planned",M+293),("spent",M+401),("projected",R-10)]:
                self.line(x,164,t[key]+" · USD",9,WHITE,True,103,"right")
            return 179

        y = new_sheet()
        for a in self.data.rows:
            title = _wrap(a.title,SPAN-120,_font(a.title,True),11)
            owner = a.owner or t["none"]
            lines = _wrap(owner,163,_font(owner),9.5)
            height = 50 + len(title)*15 + max(0,len(lines)-1)*13
            if y+height > H-59:
                y = new_sheet()
            for i,text in enumerate(title):
                self.line(M+10,y+17+15*i,text,11,INK,True,SPAN-120)
            self.line(R-10,y+17,t[a.status],10,RED if a.status=="at-risk" else BLUE,True,101,"right")
            mid = y+19+len(title)*15
            for i,text in enumerate(lines):
                self.line(M+10,mid+13*i,text,9.5,SOFT,width=163)
            for amount,x,color in [(a.planned,M+293,INK),(a.spent,M+401,RED if a.spent>a.planned else INK),
                                   (a.projected,R-10,RED if a.projected>a.planned else INK)]:
                self.line(x,mid,_amount(amount,self.locale),10,color,False,103,"right")
            low = y+height-13
            self.rect(M+10,low-6,68,6,PALE,2)
            if a.progress:
                self.rect(M+10,low-6,.68*a.progress,6,BLUE,1)
            self.line(M+84,low,f"{a.progress} %",9,BLUE,True)
            self.line(M+128,low,t["risk"]+f" {a.risk}/100",9,SOFT,width=96)
            self.line(M+226,low,t["impact"]+f" {a.impact}/100",9,SOFT,width=104)
            self.line(R-10,low,t["due"]+"  "+(a.due_date or "-"),9,RED if a.late else SOFT,False,168,"right")
            y += height
            self.rule(y)

    def render(self, ai):
        self.overview(ai)
        if self.data.total:
            self.finance()
            if self.data.completed < self.data.total:
                self.risks()
            self.adoption()
            self.surveys()
            self.register()
        self.c.save()
        return self.buffer.getvalue()
