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
    c.drawString(18*mm,11*mm,"11+ Tuition Portal  |  Progress report, day 7  |  ASC Development")
    c.drawRightString(A4[0]-18*mm,11*mm,"Page %d"%d.page); c.restoreState()

W=A4[0]-36*mm
doc=SimpleDocTemplate("/home/claude/out/11plus-portal-progress-day-7.pdf",pagesize=A4,leftMargin=18*mm,rightMargin=18*mm,topMargin=17*mm,bottomMargin=19*mm,
    title="11+ Tuition Portal: progress report, day 7",author="ASC Development")
s=[Spacer(1,20*mm),Paragraph("Progress report: day 7",H0),Paragraph("Your new 11+ Tuition Portal",H0B),Spacer(1,4),
   Paragraph("Prepared for Maithili, 11+ by Maithili. Prepared by Ayush Chavan, ASC Development. Monday 7 December 2026.",SUB),Spacer(1,8),
   Paragraph("This report covers the video library: uploading videos, giving them to students, the player inside the portal, and the record of who has watched what. It goes with today's progress email and gives the detail behind it.",P)]

s.append(Paragraph("In short",H1))
for b in ["Day 7 of 14 is complete. It was finished today, Monday, one day later than planned, so the remaining days each move by one day and the build now finishes on Monday 14 December.",
          "The video library is built. Each video is uploaded once, and you can add new ones whenever you like, many at a time.",
          "You give videos to students the same way as worksheets: everyone, a whole group, or any mix.",
          "Students and parents watch inside the portal. There is no download button.",
          "Under each student you can see which videos they have been given and whether they have been watched.",
          "A video plays only for the family it was given to, and stops the moment you take it back.",
          "Tomorrow, day 8, is the extra protection for videos."]:
    s.append(Paragraph(b,BL,bulletText="\u2022"))

s.append(Paragraph("What was built today",H1))
s.append(tbl(["Built today","What it means for you"],[
 ["Videos in the menu","Videos now opens on your video library, laid out exactly like the worksheet library so there is nothing new to learn."],
 ["Upload once, add any time","Drop videos onto the page or choose them from your computer, as many as you like in one go. Each shows its own progress bar. You can come back and add more whenever you record new ones. MP4, MOV and WebM videos are accepted."],
 ["Length shown automatically","The portal reads how long each video is and shows it next to the title, for you and for families."],
 ["Titles, folders, topics and years","The same as worksheets. Your folders are shared between worksheets and videos, so a Maths folder can hold both."],
 ["Play in the library","Press Play on any video to check it in a pop-up player before giving it out."],
 ["Give to students","Tick one video or several, press \"Give to students\", and tick who it is for: everyone, a whole group, or any mix. You can add a note, start it on a later date, or repeat it, exactly as with worksheets. The portal reminds you if a student already has that video."],
 ["Watching inside the portal","Each child's videos are listed on the family's home screen, marked New until watched. Pressing Watch opens the portal's own player. Families are not given a download button or a file to keep."],
 ["A record under each student","Each student's page lists every video they have been given, when, and whether it has been watched and by whom."],
 ["A record for each video","Each video has its own page listing every student who has had it. \"Given to students\" shows the same for everything you have given out."],
 ["Take a video back","One press and it stops playing for that family straight away. Your library copy is not affected."],
 ["Size of each video","While the portal is being built, each video can be up to 50 MB. This will be raised before your own videos are loaded."],
],[40*mm,W-40*mm]))

s.append(Paragraph("Your requirements: where each one stands",H1))
rows=[
 ["Remove Overview, Progress, Updates and the red issue box","Done","Day 1"],
 ["Fast switching between screens","Done, and checked again today","Day 1"],
 ["Ex-students kept separate, access off","Done","Days 1 and 2"],
 ["Student profiles, parents and logins","Done","Day 2"],
 ["Schedule with no recurring appointments, in clock order","Done","Days 3 and 4"],
 ["Crossed-out lessons not charged, \"?\" for not confirmed","Done on the schedule; used by invoices on day 12","Day 3"],
 ["Message board where you pick and choose the students","Done","Day 4"],
 ["Lesson notices to parents by email, with a record","Done; automatic sending to be switched on","Day 4"],
 ["Library: upload each worksheet once, folders, search, reuse","Done","Day 5"],
 ["Assign to individual students or groups; download and print","Done","Day 5"],
 ["Repeated assignments from one upload, full delivery record","Done","Day 6"],
 ["Video library: upload once, add videos at any time","Done","Day 7"],
 ["Assign videos to students or groups, with a record under each student","Done","Day 7"],
 ["Videos watched inside the portal, not downloaded; leavers lose access","Done","Day 7"],
 ["Extra video protection: viewer's name on screen, tighter link limits, silence trimmed","Next","Day 8, Tue 8 Dec"],
 ["Mock tests and timed assessments","Planned","Days 9 and 10, Wed 9 and Thu 10 Dec"],
 ["Online assignments completed in the portal","Planned","Day 11, Fri 11 Dec"],
 ["Monthly invoices from the schedule, at 35 pounds a lesson, with price changes by date","Planned","Day 12, Sat 12 Dec"],
 ["Data protection pack","Privacy rules in place; pack to follow","Day 13, Sun 13 Dec"],
 ["Documentation, source code and handover","Being written as the build goes","Day 14, Mon 14 Dec"],
]
s.append(tbl(["Requirement","Status","When"],rows,[W-85*mm,50*mm,35*mm]))

s.append(Paragraph("How today's work was tested",H1))
s.append(tbl(["Test","Result"],[
 ["Added a video and, with it, a file that is not a video","The video was added. The other file was refused with a clear message."],
 ["Checked the length shown for the video","Correct, and read before the upload started."],
 ["Played the video in the library","It loaded and played in the pop-up player."],
 ["Gave the video to one student","It appeared on that family's home screen, marked New, with the note."],
 ["Watched it as that student's parent, on a phone-sized screen","It played inside the portal. No download button was shown."],
 ["Asked the portal to download the video instead","Ignored: a video is never handed over as a download."],
 ["Tried the video's address as a different family","Refused. Its page showed them nothing about it."],
 ["Tried as the parent of a student who has left, and without signing in","Refused both times."],
 ["A parent tried to add or delete a video","Not possible."],
 ["Looked at the record as the tutor","It showed who had watched it and when, in the list, on the student's page and on the video's own page."],
 ["Took the video back","It stopped playing for that family immediately."],
 ["Removed the video from the library","It was removed, and the stored video was deleted with it."],
 ["Checked the worksheet library afterwards","Unchanged: videos and worksheets are kept apart."],
 ["Every new screen on a computer and on a phone","No errors, and nothing runs off the side of the screen."],
],[70*mm,W-70*mm]))
s.append(Spacer(1,4)); s.append(Paragraph("All tests used made-up families and short sample clips, and the tests from days 1 to 6 were run again to make sure nothing was broken.",SM))

s.append(PageBreak())
s.append(Paragraph("What it looks like",H1))
s.append(Paragraph("On a computer: the video library, playing a video, the record of who has watched, and a student's page.",P))
s.append(Spacer(1,6))
s.append(Image("/home/claude/out/day7-computer-screens.jpg",width=W*0.94,height=W*0.94*1446/1596))
s.append(PageBreak())
s.append(KeepTogether([Paragraph("On a phone: a parent's home screen with their child's videos, the player inside the portal, and your video library.",P),
  Spacer(1,6), Image("/home/claude/out/day7-phone-screens.jpg",width=W*0.9,height=W*0.9*1050/1092)]))
s.append(Spacer(1,4)); s.append(Paragraph("All names, details, worksheets and videos shown are made up for testing.",SM))

blk=[Paragraph("What comes next",H1),
     Paragraph("Tomorrow, Tuesday 8 December: extra protection for videos. The viewer's name shown over the video while it plays, tighter limits on each video link, and trimming of silence at the end of a video.",P)]
s.append(KeepTogether(blk))
doc.build(s,onFirstPage=deco,onLaterPages=deco)
