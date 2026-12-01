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
    c.drawString(18*mm,11*mm,"11+ Tuition Portal  |  Progress report, day 2  |  ASC Development")
    c.drawRightString(A4[0]-18*mm,11*mm,"Page %d"%d.page); c.restoreState()

W=A4[0]-36*mm
doc=SimpleDocTemplate("reports/out/11plus-portal-progress-day-2.pdf",pagesize=A4,leftMargin=18*mm,rightMargin=18*mm,topMargin=17*mm,bottomMargin=19*mm,
    title="11+ Tuition Portal: progress report, day 2",author="ASC Development")
s=[Spacer(1,20*mm),Paragraph("Progress report: day 2",H0),Paragraph("Your new 11+ Tuition Portal",H0B),Spacer(1,4),
   Paragraph("Prepared for Maithili, 11+ by Maithili. Prepared by Ayush Chavan, ASC Development. Tuesday 1 December 2026.",SUB),Spacer(1,8),
   Paragraph("This report covers today's work on your portal: student profiles, parents, logins and ex-students. It goes with today's progress email and gives the detail behind it.",P)]

s.append(Paragraph("In short",H1))
for b in ["Day 2 of 14 is complete, and the build is on schedule.",
          "You can now add a student, their parents and their logins in one go, and see everything about a student on one page.",
          "Ex-students have their own separate list. Marking a student as left switches off their family's access straight away.",
          "Thank you for the schedule, the invoice and the parents list. All three have been read and the plan updated to match them.",
          "Only made-up sample families are in the system. Your real list will be added once you have tested everything.",
          "Tomorrow, day 3, is the schedule, in the same layout as your Excel sheet."]:
    s.append(Paragraph(b,BL,bulletText="\u2022"))

s.append(Paragraph("What was built today",H1))
s.append(tbl(["Built today","What it means for you"],[
 ["Two student lists","Current students and Ex-students are kept apart, each with a count. A search box finds a student or parent by name."],
 ["Add a student","One screen for the student's name, school year and groups, up to two parents, and an optional username for the child. Everything is created together."],
 ["Parents","Each parent has their own login. You hold their name, a mobile number for lesson notices, and an email address that is used only for signing in."],
 ["Sign-in details to pass on","When a login is created the portal shows you the details once, with a button that copies a ready note to paste into WhatsApp or a text. Nothing is emailed."],
 ["New password","If a parent or child forgets their password, one press makes a new one for you to send."],
 ["Student page","Everything about one student in one place: status, year, groups, parents and logins. Lessons, work and videos sent to that student will be listed here as those parts are built."],
 ["Mark as left","The portal asks you to confirm, then moves the student to Ex-students and stops the family seeing anything. Their details are kept in case they return, and Bring back restores everything."],
 ["Brothers and sisters","A parent who already has a login is linked to the second child. They are not given a second login."],
 ["Groups","Put students in groups so that, later this week, you can send work or a message to a whole group at once."],
 ["Private notes","A notes box on each student that only you can see."],
],[40*mm,W-40*mm]))

s.append(Paragraph("Your requirements: where each one stands",H1))
rows=[
 ["Remove Overview, Progress, Updates and the red issue box","Done","Day 1"],
 ["Fast switching between screens","Done, and checked again today","Day 1"],
 ["Ex-students kept separate, access off","Done","Days 1 and 2"],
 ["Student profiles, parents and logins","Done","Day 2"],
 ["Schedule in your Excel layout: month across, time slots down, crossed out and \"?\" lessons","Next","Day 3, Wed 2 Dec"],
 ["Messages to the students you choose, and lesson notices by text or WhatsApp","Planned","Day 4, Thu 3 Dec"],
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
 ["Added a student with a parent and a child login","Both logins were created and the sign-in details shown once."],
 ["Signed in as the new parent, then as the new child","Each saw only that student and nobody else."],
 ["Made a new password for the parent","The new one worked and the old one stopped working."],
 ["Marked the student as left","Moved to Ex-students. The parent signed in and saw nothing."],
 ["Brought the student back","The family's access returned."],
 ["A parent trying to create or reset logins themselves","Refused every time. Only you can do this."],
 ["A parent trying to see groups or other parents' phone numbers","Nothing shown."],
 ["Every new screen on a computer and on a phone","No errors, nothing cut off, no sideways scrolling."],
],[70*mm,W-70*mm]))
s.append(Spacer(1,4)); s.append(Paragraph("All tests used made-up families, and yesterday's tests were run again to make sure nothing was broken.",SM))

s.append(PageBreak())
s.append(Paragraph("What it looks like",H1))
s.append(Paragraph("On a computer: the Students screen with its two lists, adding a student, the sign-in details to pass on, and a student's page.",P))
s.append(Spacer(1,6))
s.append(Image("reports/out/day2-computer-screens.jpg",width=W,height=W*990/1530))
s.append(Spacer(1,10))
s.append(KeepTogether([Paragraph("On a phone: current students, ex-students, adding a student, and a student's page.",P),
  Spacer(1,6), Image("reports/out/day2-phone-screens.jpg",width=W,height=W*944/1810)]))
s.append(Spacer(1,4)); s.append(Paragraph("All names and details shown are made up for testing.",SM))

blk=[Paragraph("What comes next",H1),
     Paragraph("Tomorrow, Wednesday 2 December: the schedule, laid out like your Excel sheet. The whole month across the top, time slots down the side, one student per slot. A lesson can be confirmed, marked with a \"?\" or crossed out, and whole dates can be marked as not teaching.",P),
     Paragraph("What I need from you",H1)]
for i,t2 in enumerate(["Whether lesson notices should start as text messages, with WhatsApp added once it is approved.",
                      "How you would like your invoices numbered.",
                      "Roughly how many different videos you have, and how much space they take up on your hard drive."]):
    blk.append(Paragraph("%d.  %s"%(i+1,t2),P))
s.append(KeepTogether(blk))
doc.build(s,onFirstPage=deco,onLaterPages=deco)
