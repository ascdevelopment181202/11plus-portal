from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import mm
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, Image, KeepTogether

INK=colors.HexColor("#111111"); MUTE=colors.HexColor("#5f5f5f"); SOFT=colors.HexColor("#f4f4f4"); LINE=colors.HexColor("#d9d9d9")
def S(n,**k):
    b=dict(fontName="Helvetica",fontSize=9.8,leading=14,textColor=INK); b.update(k); return ParagraphStyle(n,**b)
H0=S("h0",fontName="Helvetica-Bold",fontSize=22,leading=26); H0B=S("h0b",fontName="Helvetica-Bold",fontSize=13,leading=18)
SUB=S("sub",fontSize=10.5,leading=15,textColor=MUTE); H1=S("h1",fontName="Helvetica-Bold",fontSize=13.5,leading=18,spaceBefore=12,spaceAfter=6)
P=S("p"); SM=S("sm",fontSize=8.6,leading=12,textColor=MUTE); TH=S("th",fontName="Helvetica-Bold",fontSize=8.6,leading=11,textColor=colors.white)
C=S("c",fontSize=8.9,leading=12.4); CB=S("cb",fontName="Helvetica-Bold",fontSize=8.9,leading=12.4)
BL=S("bl",leftIndent=12,bulletIndent=2,spaceAfter=3)
def tbl(head,rows,widths):
    data=[[Paragraph(h,TH) for h in head]]+[[Paragraph(x,CB if i==0 else C) for i,x in enumerate(r)] for r in rows]
    t=Table(data,colWidths=widths,repeatRows=1)
    t.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),colors.black),("VALIGN",(0,0),(-1,-1),"TOP"),
        ("ROWBACKGROUNDS",(0,1),(-1,-1),[colors.white,SOFT]),("LINEBELOW",(0,0),(-1,-1),0.4,LINE),
        ("LEFTPADDING",(0,0),(-1,-1),6),("RIGHTPADDING",(0,0),(-1,-1),6),("TOPPADDING",(0,0),(-1,-1),5),("BOTTOMPADDING",(0,0),(-1,-1),5)]))
    return t
def deco(c,d):
    c.saveState()
    if d.page==1:
        c.setFillColor(colors.black); c.rect(0,A4[1]-30*mm,A4[0],30*mm,stroke=0,fill=1)
        c.setFillColor(colors.white); c.setFont("Helvetica-Bold",15); c.drawString(18*mm,A4[1]-17*mm,"ASC DEVELOPMENT")
        c.setFont("Helvetica",9); c.drawString(18*mm,A4[1]-23*mm,"Software for service businesses")
        c.drawRightString(A4[0]-18*mm,A4[1]-17*mm,"ascdev.tech"); c.drawRightString(A4[0]-18*mm,A4[1]-23*mm,"07784 071383")
    else:
        c.setStrokeColor(colors.black); c.setLineWidth(1.2); c.line(18*mm,A4[1]-12*mm,A4[0]-18*mm,A4[1]-12*mm)
    c.setFont("Helvetica",8); c.setFillColor(MUTE)
    c.drawString(18*mm,11*mm,"11+ Tuition Portal  |  Progress report, day 3  |  ASC Development")
    c.drawRightString(A4[0]-18*mm,11*mm,"Page %d"%d.page); c.restoreState()

W=A4[0]-36*mm
doc=SimpleDocTemplate("reports/out/11plus-portal-progress-day-3.pdf",pagesize=A4,leftMargin=18*mm,rightMargin=18*mm,topMargin=17*mm,bottomMargin=19*mm,
    title="11+ Tuition Portal: progress report, day 3",author="ASC Development")
s=[Spacer(1,20*mm),Paragraph("Progress report: day 3",H0),Paragraph("Your new 11+ Tuition Portal",H0B),Spacer(1,4),
   Paragraph("Prepared for Maithili, 11+ by Maithili. Prepared by Ayush Chavan, ASC Development. Wednesday 2 December 2026.",SUB),Spacer(1,8),
   Paragraph("This report covers today's work on your portal: the schedule. It goes with today's progress email and gives the detail behind it.",P)]

s.append(Paragraph("In short",H1))
for b in ["Day 3 of 14 is complete, and the build is on schedule.",
          "The schedule is built in the same layout as your Excel sheet: the whole month across the top, time slots down the side, one student per slot.",
          "A lesson can be going ahead, not confirmed (shown with a \"?\"), or not happening (crossed out and never charged), exactly as you described.",
          "You can mark whole dates as not teaching in one go, copy a week into the next one, and bring in a schedule straight from Excel.",
          "Nothing repeats by itself. Every lesson is there because you put it there.",
          "Parents and children now see their next lesson when they sign in.",
          "Tomorrow, day 4, is messages to the students you choose, and lesson notices."]:
    s.append(Paragraph(b,BL,bulletText="\u2022"))

s.append(Paragraph("What was built today",H1))
s.append(tbl(["Built today","What it means for you"],[
 ["Month view like your sheet","Every date of the month runs across the top with the weekday underneath. One-hour slots run down the side: evenings from 16:00 to 21:00 first, then the daytime block from 09:00 to 17:00 with the lunch break. The times and dates stay in view as you scroll, and it opens at today."],
 ["One student per slot","Press an empty slot and choose the student. Press a filled slot to change or remove it. First names are shown, as on your sheet."],
 ["Three kinds of lesson","Going ahead. Not confirmed, shown with a \"?\" and highlighted. Not happening, shown crossed out and never charged. Changing between them is two presses."],
 ["Dates you are not teaching","Choose the first and last date, and every lesson on those dates is crossed out in one go, as you did from 17 December this month. \"Teaching again\" removes the mark and puts the lessons back as they were."],
 ["Copy a week","One button copies a week's lessons into the following week, to save typing the same students again. It copies once, when you press it. Slots that are already filled are left alone."],
 ["Bring in your Excel schedule","Choose a monthly schedule saved from Excel in your usual layout and the portal adds the lessons for you. It understands the \"?\" and crossed-out names, never overwrites a slot that is already filled, and tells you about any name it could not match to a student."],
 ["Your usual hours","Evenings on weekdays and daytime at weekends are lightly tinted, so the month is easy to read. Any slot can still be used, for example in the school holidays."],
 ["Changing month","Arrows move to the previous or next month, and one button returns to this month."],
 ["What families see","When a parent or child signs in, they see the date and time of their next lesson, with a note if it is still to be confirmed. They see only their own."],
 ["On the student's page","Each student's page now shows their next lesson and how many are coming up."],
],[40*mm,W-40*mm]))

s.append(Paragraph("Your requirements: where each one stands",H1))
rows=[
 ["Remove Overview, Progress, Updates and the red issue box","Done","Day 1"],
 ["Fast switching between screens","Done, and checked again today","Day 1"],
 ["Ex-students kept separate, access off","Done","Days 1 and 2"],
 ["Student profiles, parents and logins","Done","Day 2"],
 ["Schedule in your Excel layout, no recurring appointments","Done","Day 3"],
 ["Crossed-out lessons not charged, \"?\" for not confirmed","Done on the schedule; used by invoices on day 12","Day 3"],
 ["Messages to the students you choose, and lesson notices by text or WhatsApp","Next","Day 4, Thu 3 Dec"],
 ["Library for worksheets: upload once, assign to students or groups; download and print","Planned","Day 5, Fri 4 Dec"],
 ["Repeated assignments from one upload","Planned","Day 6, Sat 5 Dec"],
 ["Video library: upload once, assign to students or groups, a record under each student","Planned","Day 7, Sun 6 Dec"],
 ["Videos: portal only, no download or forwarding, leavers lose access, silence trimmed","Planned","Day 8, Mon 7 Dec"],
 ["Mock tests and timed assessments","Planned","Days 9 and 10"],
 ["Online assignments completed in the portal","Planned","Day 11, Thu 10 Dec"],
 ["Monthly invoices from the schedule, at 35 pounds a lesson, with price changes by date","Planned","Day 12, Fri 11 Dec"],
 ["Data protection pack","Privacy rules in place; pack to follow","Day 13"],
 ["Documentation, source code and handover","Being written as the build goes","Day 14, Sun 13 Dec"],
]
s.append(tbl(["Requirement","Status","When"],rows,[W-85*mm,50*mm,35*mm]))

s.append(Paragraph("How today's work was tested",H1))
s.append(tbl(["Test","Result"],[
 ["Added a lesson without choosing a student","Refused, with a clear message."],
 ["Added a lesson, then set it to not confirmed, not happening and going ahead again","Each change showed correctly: the \"?\", the crossing out, and back to normal."],
 ["Copied a week into the next, then pressed copy a second time","Lessons copied once. The second press added nothing, so there are no duplicates."],
 ["Marked two dates as not teaching, then chose teaching again","Both lessons were crossed out, then put back exactly as they were."],
 ["Brought in an Excel sheet with a \"?\" name, a crossed-out name, an unknown name and a slot already taken","Three lessons added correctly, the taken slot left alone, the unknown name reported."],
 ["Tried to put two students in the same slot","Not possible."],
 ["Signed in as a parent","Saw their own child's next lesson and nobody else's. Could not change the schedule."],
 ["Signed in as the parent of a student who has left","Saw no lessons."],
 ["The schedule on a computer and on a phone","No errors. The grid scrolls sideways with the times fixed in place."],
],[70*mm,W-70*mm]))
s.append(Spacer(1,4)); s.append(Paragraph("All tests used made-up families, and the tests from days 1 and 2 were run again to make sure nothing was broken. On speed: the Schedule title appears in under a fifth of a second and the month fills in within about half a second on the test machine. This should be quicker still once the portal is on its permanent hosting.",SM))

s.append(PageBreak())
s.append(Paragraph("What it looks like",H1))
s.append(Paragraph("On a computer: the month, choosing a student for a slot, dates marked as not teaching, and bringing in an Excel schedule.",P))
s.append(Spacer(1,6))
s.append(Image("reports/out/day3-computer-screens.jpg",width=W*0.74,height=W*0.74*990/1530))
s.append(Spacer(1,8))
s.append(KeepTogether([Paragraph("On a phone: the schedule, and what a parent sees, including the next lesson.",P),
  Spacer(1,6), Image("reports/out/day3-phone-screens.jpg",width=W*0.52,height=W*0.52*944/1370)]))
s.append(Spacer(1,4)); s.append(Paragraph("All names and details shown are made up for testing.",SM))

blk=[Paragraph("What comes next",H1),
     Paragraph("Tomorrow, Thursday 3 December: messages and lesson notices. You will be able to write a message and choose exactly which students receive it, and see who has opened it. The portal will also prepare a notice to each parent for every lesson, to go by text message or WhatsApp.",P),
     Paragraph("What I need from you",H1)]
for i,t2 in enumerate(["Whether lesson notices should start as text messages, with WhatsApp added once it is approved.",
                      "How you would like your invoices numbered.",
                      "Roughly how many different videos you have, and how much space they take up on your hard drive."]):
    blk.append(Paragraph("%d.  %s"%(i+1,t2),P))
s.append(KeepTogether(blk))
doc.build(s,onFirstPage=deco,onLaterPages=deco)
