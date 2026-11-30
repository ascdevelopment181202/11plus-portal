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
    c.drawString(18*mm,11*mm,"11+ Tuition Portal  |  Progress report, day 1  |  ASC Development")
    c.drawRightString(A4[0]-18*mm,11*mm,"Page %d"%d.page); c.restoreState()

W=A4[0]-36*mm
doc=SimpleDocTemplate("reports/out/11plus-portal-progress-day-1.pdf",pagesize=A4,leftMargin=18*mm,rightMargin=18*mm,topMargin=17*mm,bottomMargin=19*mm,
    title="11+ Tuition Portal: progress report, day 1",author="ASC Development")
s=[Spacer(1,20*mm),Paragraph("Progress report: day 1",H0),Paragraph("Your new 11+ Tuition Portal",H0B),Spacer(1,4),
   Paragraph("Prepared for Maithili, 11+ by Maithili. Prepared by Ayush Chavan, ASC Development. Monday 30 November 2026.",SUB),Spacer(1,8),
   Paragraph("This report covers everything done on your portal so far: the planning, the first day of building, how it was tested, and what the screens look like. It goes with today's progress email and gives the detail behind it.",P)]

s.append(Paragraph("In short",H1))
for b in ["Your requirements document has been read in full and answered point by point in writing, with a day-by-day build plan.",
          "Day 1 of 14 is complete: sign-in, the three kinds of user (you, parents, children), the privacy rules, your menu, and the look of the portal.",
          "Everything built today was tested as you, as a parent, as a second parent, as the parent of a student who has left, and as a child.",
          "Only made-up sample families are in the system. None of your real students' details have been entered.",
          "The build is on schedule. Day 2, tomorrow, is student profiles."]:
    s.append(Paragraph(b,BL,bulletText="•"))

s.append(Paragraph("What has been done so far",H1))
s.append(tbl(["Step","What was done"],[
 ["Requirements reviewed","Every point in your document was read, including the screenshots of your current portal and the parts you crossed out or circled."],
 ["Written response","A written reply to each requirement, including the two must-haves (videos and assignments), data protection, and documentation and handover."],
 ["Build plan","A 14-day plan, one area per day, followed by a week for your testing, moving real students across, and go-live."],
 ["Secure setup","A new, separate database created for your portal and stored in London. A private code store created for the programme."],
 ["Day 1 build","Sign-in, user types, privacy rules, menu and design, as described below."],
],[40*mm,W-40*mm]))

s.append(Paragraph("Day 1 in detail",H1))
s.append(tbl(["Built today","What it means for you"],[
 ["Sign-in screen","Parents sign in with their email address. Children sign in with a simple username, so no child needs an email address. If details are wrong, the message says so plainly and keeps what was typed."],
 ["Three kinds of user","You, parents and children each land on the right screen for them. A parent or child who tries to open one of your screens is sent back to their own."],
 ["Your menu","Students, Schedule, Assignments, Videos, Mock tests, Invoices and Settings. Overview, Progress and Updates are gone. There is no red issue box."],
 ["Speed","In today's tests, moving between sections took between 75 and 167 thousandths of a second."],
 ["Privacy rules","Built into the database itself, not just the screens. A family can see only its own child. When a student is marked as having left, that family's access switches off."],
 ["Students screen (first version)","Your current students as cards, each showing the parent and whether the child has their own login, with a box to find a student or parent by name. Full profiles come tomorrow."],
 ["Family home screen","A simple screen for parents and children showing next lesson, homework and videos, designed for a phone."],
 ["Design","A clean frosted-glass look with large, clear text and buttons. It also works for people who set their device to reduce transparency or increase contrast."],
],[40*mm,W-40*mm]))

s.append(Paragraph("Your requirements: where each one stands",H1))
rows=[
 ["Remove Overview, Progress, Updates","Done","Day 1"],
 ["Remove the red issue box","Done","Day 1"],
 ["Fast switching between screens","Done, and checked again every day","Day 1"],
 ["Data protection for young children","Privacy rules in place; full data protection pack to follow","Day 1, then day 13"],
 ["Ex-students kept separate, access off","Access switch-off done; separate list to follow","Day 1, then day 2"],
 ["Student profiles","Planned","Day 2, Tue 1 Dec"],
 ["Schedule in your Excel format, no recurring appointments","Planned. Your sheet arrives tomorrow","Day 3, Wed 2 Dec"],
 ["A notification to each parent for every lesson, by text or WhatsApp","Planned","Day 4, Thu 3 Dec"],
 ["Assignments: several files at once, to one student or a group; download and print","Planned","Day 5, Fri 4 Dec"],
 ["Repeated assignments from one upload","Planned","Day 6, Sat 5 Dec"],
 ["Videos: a record under each student of every video sent","Planned","Day 7, Sun 6 Dec"],
 ["Videos: portal only, no download or forwarding, leavers lose access, silence trimmed","Planned","Day 8, Mon 7 Dec"],
 ["Mock tests and timed assessments","Planned","Days 9 and 10, 8 and 9 Dec"],
 ["Online assignments completed in the portal","Planned","Day 11, Thu 10 Dec"],
 ["Monthly invoices from the schedule","Planned. Needs your rates and a sample invoice","Day 12, Fri 11 Dec"],
 ["Documentation, source code and handover","Being written as the build goes; pack completed at the end","Day 14, Sun 13 Dec"],
]
s.append(tbl(["Requirement","Status","When"],rows,[W-85*mm,50*mm,35*mm]))

s.append(Paragraph("How today's work was tested",H1))
s.append(tbl(["Test","Result"],[
 ["Signed in as a parent with one child","Saw only that child. Could not open any tutor screen."],
 ["Signed in as a second parent, with two children","Saw both of their children and nobody from the first family."],
 ["Signed in as the parent of a student who has left","Saw no student information at all, with a clear message."],
 ["Signed in as a child, using a username","Saw only their own screen."],
 ["A parent trying to change data or give themselves tutor access","Refused by the database every time."],
 ["A visitor who is not signed in","Sent to the sign-in screen from every address. No data visible."],
 ["Every screen on a computer and on a phone","No errors, nothing cut off, no sideways scrolling."],
],[70*mm,W-70*mm]))
s.append(Spacer(1,4)); s.append(Paragraph("All tests used made-up families. They are repeated automatically every day as new parts are added.",SM))

s.append(PageBreak())
s.append(Paragraph("What it looks like",H1))
s.append(Paragraph("On a computer: the sign-in screen, your Students screen, and two sections waiting for their features (Schedule and Assignments). The faint sketches show what each section will hold.",P))
s.append(Spacer(1,6))
im=Image("reports/out/day1-computer-screens.jpg",width=W,height=W*990/1530); s.append(im)
s.append(Spacer(1,10))
s.append(KeepTogether([Paragraph("On a phone: sign-in, your Students screen, Videos, a parent with two children, and a child's own screen.",P),
  Spacer(1,6), Image("reports/out/day1-phone-screens.jpg",width=W,height=W*944/2250)]))
s.append(Spacer(1,4)); s.append(Paragraph("All names shown are made up for testing.",SM))

blk=[Paragraph("What comes next",H1),
     Paragraph("Tomorrow, Tuesday 1 December: student profiles. Each student with their parents and groups, adding new students and their logins, and ex-students in their own separate list.",P),
     Paragraph("What I need from you",H1)]
blk.append(Paragraph("Thank you for your replies this morning. BCC is confirmed, and lesson notifications will go by text message or WhatsApp, not email. Still to come:",P))
for i,t in enumerate(["Your Excel schedule, which you are sending tomorrow morning. It is needed by Wednesday for the schedule.",
                      "Your lesson rates and an example invoice, also tomorrow morning.",
                      "Your choice between text message and WhatsApp for lesson notifications, and a mobile number for each parent.",
                      "In week 3: a list of your students and parents, so they can be moved across."]):
    blk.append(Paragraph("%d.  %s"%(i+1,t),P))
blk+=[Spacer(1,6),Paragraph("A link for you to try the portal yourself, with the sample families, will follow once the preview site is set up.",SM)]
s.append(KeepTogether(blk))
doc.build(s,onFirstPage=deco,onLaterPages=deco)
